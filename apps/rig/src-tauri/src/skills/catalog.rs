use super::{error, hash, scanner::stamp, validate_name, Library, Result};
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashSet, VecDeque},
    fs,
    io::Write,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::Duration,
};
use url::Url;

const LIMIT: usize = 12 * 1024 * 1024;
const SEARCH_LIMIT: usize = 75;
const HOST: &str = "https://skills.sh";
#[derive(Deserialize, Serialize, Debug)]
pub struct Listing {
    source: String,
    #[serde(alias = "skillId")]
    slug: String,
    installs: u64,
}
#[derive(Deserialize)]
struct Results {
    skills: Vec<Listing>,
}
#[derive(Deserialize, Debug)]
pub struct File {
    pub path: String,
    pub contents: String,
}
#[derive(Deserialize)]
struct Download {
    files: Vec<File>,
}
#[derive(Deserialize, Serialize)]
struct Audit {
    provider: String,
    slug: String,
    status: String,
    summary: Option<String>,
}
#[derive(Deserialize)]
struct Report {
    audits: Vec<Audit>,
}
#[derive(Serialize)]
pub struct Preview {
    pub token: String,
    markdown: String,
    files: Vec<String>,
    audits: Vec<Audit>,
}
struct Package {
    token: String,
    slug: String,
    files: Vec<File>,
}

pub struct Catalog {
    client: reqwest::Client,
    // Keep the exact snapshot that the user reviewed. Never send supporting files over IPC.
    reviewed: Mutex<VecDeque<Arc<Package>>>,
}

fn part(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 120
        && !s.starts_with('.')
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
}
fn source_valid(source: &str, slug: &str) -> bool {
    source
        .split_once('/')
        .is_some_and(|(a, b)| part(a) && part(b))
        && part(slug)
}
fn unavailable() -> super::Error {
    error("catalog", "The skill directory is unavailable")
}
async fn get(client: &reqwest::Client, url: Url) -> Result<Vec<u8>> {
    let mut res = client
        .get(url)
        .send()
        .await
        .map_err(|_| unavailable())?
        .error_for_status()
        .map_err(|_| unavailable())?;
    let mut data = vec![];
    while let Some(chunk) = res.chunk().await.map_err(|_| unavailable())? {
        if data.len() + chunk.len() > LIMIT {
            return Err(error("size", "Skill exceeds the download limit"));
        }
        data.extend_from_slice(&chunk)
    }
    Ok(data)
}
impl Catalog {
    pub fn new() -> reqwest::Result<Self> {
        Ok(Self {
            client: reqwest::Client::builder()
                .timeout(Duration::from_secs(18))
                .user_agent(concat!("Rig/", env!("CARGO_PKG_VERSION")))
                .build()?,
            reviewed: Mutex::default(),
        })
    }
    async fn search(&self, q: &str) -> Result<Vec<Listing>> {
        if !(2..=120).contains(&q.chars().count()) {
            return Ok(vec![]);
        }
        // Use the same public GitHub catalog endpoints as the skills CLI.
        let url = Url::parse_with_params(
            "https://skills.sh/api/search",
            &[("q", q), ("limit", &SEARCH_LIMIT.to_string())],
        )
        .map_err(|_| unavailable())?;
        let data: Results =
            serde_json::from_slice(&get(&self.client, url).await?).map_err(|_| unavailable())?;
        let mut seen = HashSet::new();
        Ok(data
            .skills
            .into_iter()
            .filter(|s| {
                source_valid(&s.source, &s.slug) && seen.insert((s.source.clone(), s.slug.clone()))
            })
            .take(SEARCH_LIMIT)
            .collect())
    }
    async fn preview(&self, source: &str, slug: &str) -> Result<Preview> {
        if !source_valid(source, slug) {
            return Err(unavailable());
        }
        let client = self.client.clone();
        let url = Url::parse(&format!("{HOST}/api/v1/skills/audit/{source}/{slug}"))
            .map_err(|_| unavailable())?;
        let report = tauri::async_runtime::spawn(async move {
            let bytes = get(&client, url).await.ok()?;
            serde_json::from_slice::<Report>(&bytes).ok()
        });
        let bytes = get(
            &self.client,
            Url::parse(&format!("{HOST}/api/download/{source}/{slug}"))
                .map_err(|_| unavailable())?,
        )
        .await?;
        let token = hash(&bytes);
        let download: Download = serde_json::from_slice(&bytes).map_err(|_| unavailable())?;
        let markdown = validate_files(&download.files)?.to_owned();
        let files = download.files.iter().map(|f| f.path.clone()).collect();
        let audits = report
            .await
            .ok()
            .flatten()
            .map(|r| r.audits.into_iter().filter(|a| part(&a.slug)).collect())
            .unwrap_or_default();
        let mut cache = self.reviewed.lock().map_err(|_| unavailable())?;
        cache.retain(|p| p.token != token || p.slug != slug);
        cache.push_front(Arc::new(Package {
            token: token.clone(),
            slug: slug.into(),
            files: download.files,
        }));
        cache.truncate(8);
        Ok(Preview {
            token,
            markdown,
            files,
            audits,
        })
    }
}

fn validate_files(files: &[File]) -> Result<&str> {
    let mut paths = HashSet::new();
    if files.len() > 1000 {
        return Err(unavailable());
    }
    for file in files {
        if file.path.len() > 1024
            || file.path.split('/').any(|s| validate_name(s).is_err())
            || !paths.insert(file.path.to_lowercase())
        {
            return Err(error("invalidPath", "Unsupported skill file path"));
        }
    }
    files
        .iter()
        .find(|f| f.path == "SKILL.md" && !f.contents.trim().is_empty())
        .map(|f| f.contents.as_str())
        .ok_or_else(unavailable)
}

#[derive(Debug, Serialize)]
pub struct Installed {
    pub name: String,
    pub stamp: String,
    pub revision: String,
    pub path: PathBuf,
}

impl Library {
    pub fn install(&self, slug: &str, files: &[File]) -> Result<Installed> {
        validate_name(slug)?;
        let markdown = validate_files(files)?;
        fs::create_dir_all(&self.root)?;
        let dir = self.root.join(slug);
        // Reserve, never replace. Publish SKILL.md last, so the scanner cannot
        // observe a partially installed skill. Never run package scripts.
        fs::create_dir(&dir).map_err(|e| {
            if e.kind() == std::io::ErrorKind::AlreadyExists {
                error("exists", e)
            } else {
                e.into()
            }
        })?;
        let result = (|| -> Result<Installed> {
            for file in files.iter().filter(|f| f.path != "SKILL.md") {
                let target = dir.join(&file.path);
                fs::create_dir_all(target.parent().ok_or_else(unavailable)?)?;
                fs::File::create_new(target)?.write_all(file.contents.as_bytes())?;
            }
            let mut temp = tempfile::NamedTempFile::new_in(&dir)?;
            temp.write_all(markdown.as_bytes())?;
            temp.as_file().sync_all()?;
            let f = temp
                .persist_noclobber(dir.join("SKILL.md"))
                .map_err(|e| e.error)?;
            Ok(Installed {
                revision: hash(markdown),
                path: dir.join("SKILL.md"),
                name: slug.into(),
                stamp: stamp(&f.metadata()?),
            })
        })();
        if result.is_err() {
            let _ = fs::remove_dir_all(dir);
        }
        result
    }
}

#[tauri::command]
pub async fn search_store(
    catalog: tauri::State<'_, Catalog>,
    query: String,
) -> Result<Vec<Listing>> {
    catalog.search(query.trim()).await
}
#[tauri::command]
pub async fn preview_store_skill(
    catalog: tauri::State<'_, Catalog>,
    source: String,
    slug: String,
) -> Result<Preview> {
    catalog.preview(&source, &slug).await
}
#[tauri::command]
pub async fn install_store_skill(
    catalog: tauri::State<'_, Catalog>,
    lib: tauri::State<'_, Library>,
    slug: String,
    token: String,
) -> Result<Installed> {
    let pkg = catalog
        .reviewed
        .lock()
        .map_err(|_| unavailable())?
        .iter()
        .find(|p| p.slug == slug && p.token == token)
        .cloned()
        .ok_or_else(|| error("expired", "Reopen the skill to review it before installing"))?;
    lib.run(move |l| l.install(&slug, &pkg.files)).await
}
#[tauri::command]
pub async fn open_external_link(url: String) -> Result<()> {
    let url = Url::parse(&url).map_err(|_| unavailable())?;
    if url.scheme() != "https"
        || !url.username().is_empty()
        || url.password().is_some()
        || url.host_str().is_none()
    {
        return Err(unavailable());
    }
    open::that(url.as_str()).map_err(Into::into)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "requires access to the live catalog"]
    fn public_catalog() {
        tauri::async_runtime::block_on(async {
            let c = Catalog::new().unwrap();
            let listings = c.search("design").await.unwrap();
            assert!(!listings.is_empty());
            let first = &listings[0];
            let p = c.preview(&first.source, &first.slug).await.unwrap();
            assert!(p.files.contains(&"SKILL.md".to_string()));
            assert!(!p.markdown.is_empty());
            println!(
                "{} results, {}: {} files, {} audits",
                listings.len(),
                first.slug,
                p.files.len(),
                p.audits.len()
            );
        });
    }
}
