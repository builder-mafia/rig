use super::{error, hash, Library, Result};
use chrono::{DateTime, Utc};
use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashSet,
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    time::SystemTime,
};
use tempfile::NamedTempFile;
use uuid::Uuid;

const MAX_BYTES: u64 = 20 * 1024 * 1024;
const MAX_ENTRIES: usize = 100;

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Version {
    pub id: String,
    pub created_at: String,
    #[serde(rename = "contentHash")]
    pub digest: String,
    #[serde(default)]
    bytes: u64,
}
pub struct History {
    pub(super) bucket: PathBuf,
}

impl Library {
    pub fn history(&self, name: &str) -> Result<History> {
        let file = self.file(name)?.canonicalize()?;
        Ok(History {
            bucket: self.history.join(hash(file.to_string_lossy().as_bytes())),
        })
    }
}
fn valid_hash(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|c| c.is_ascii_hexdigit())
}
fn missing() -> super::Error {
    error("notFound", "Version not found")
}

impl History {
    fn dir(&self) -> PathBuf {
        self.bucket.join("edits")
    }
    fn index(&self) -> Result<Vec<Version>> {
        let path = self.dir().join("index.json");
        if !path.try_exists()? {
            return Ok(Vec::new());
        }
        let entries: Vec<Version> =
            serde_json::from_slice(&fs::read(path)?).map_err(|e| error("history", e))?;
        if entries.iter().any(|v| !valid_hash(&v.digest)) {
            return Err(error("history", "Invalid content hash"));
        }
        Ok(entries)
    }
    fn blob(&self, digest: &str) -> PathBuf {
        self.dir().join(format!("{digest}.gz"))
    }
    fn commit(&self, entries: &[Version], removed: &[Version]) -> Result<()> {
        let mut tmp = NamedTempFile::new_in(self.dir())?;
        serde_json::to_writer(&mut tmp, entries).map_err(|e| error("history", e))?;
        tmp.as_file().sync_all()?;
        tmp.persist(self.dir().join("index.json"))
            .map_err(|e| e.error)?;
        for v in removed {
            if !entries.iter().any(|other| other.digest == v.digest) {
                let _ = fs::remove_file(self.blob(&v.digest));
            }
        }
        Ok(())
    }
    // Only pre-edit contents are versioned. The live file is always the most recent version.
    pub fn remember(&self, content: &str, when: SystemTime) -> Result<String> {
        let mut entries = self.index()?;
        let digest = hash(content);
        if let Some(first) = entries.first().filter(|v| v.digest == digest) {
            if self.read_blob(&digest).is_ok() {
                return Ok(first.id.clone());
            }
        }
        fs::create_dir_all(self.dir())?;
        let path = self.blob(&digest);
        if !path.try_exists()? || self.read_blob(&digest).is_err() {
            let tmp = NamedTempFile::new_in(self.dir())?;
            let mut encoder = GzEncoder::new(tmp, Compression::fast());
            encoder.write_all(content.as_bytes())?;
            let tmp = encoder.finish()?;
            if tmp.as_file().metadata()?.len() > MAX_BYTES {
                return Err(error("history", "Snapshot exceeds history limit"));
            }
            tmp.as_file().sync_all()?;
            tmp.persist(&path).map_err(|e| e.error)?;
        }
        let id = Uuid::new_v4().to_string();
        entries.insert(
            0,
            Version {
                id: id.clone(),
                created_at: DateTime::<Utc>::from(when).to_rfc3339(),
                digest,
                bytes: path.metadata()?.len(),
            },
        );
        let mut unique = HashSet::new();
        let mut total = 0u64;
        let count = entries
            .iter()
            .take(MAX_ENTRIES)
            .take_while(|v| {
                if unique.insert(&v.digest) {
                    total = total.saturating_add(v.bytes)
                }
                total <= MAX_BYTES
            })
            .count();
        let expired = entries.split_off(count);
        self.commit(&entries, &expired)?;
        Ok(id)
    }
    fn read_blob(&self, digest: &str) -> Result<String> {
        let mut out = String::new();
        GzDecoder::new(fs::File::open(self.blob(digest))?).read_to_string(&mut out)?;
        if hash(&out) != digest {
            return Err(error("history", "Invalid snapshot"));
        }
        Ok(out)
    }
    // Older Rig versions saved whole directories. Keep these readable without
    // ever replacing references, scripts or other files during a restore.
    fn legacy(&self, id: &str) -> Option<(Version, PathBuf)> {
        if Uuid::parse_str(id).is_err() {
            return None;
        }
        let dir = self.bucket.join(id);
        if !fs::symlink_metadata(&dir).ok()?.is_dir() {
            return None;
        }
        let v: Version = serde_json::from_slice(&fs::read(dir.join("metadata.json")).ok()?).ok()?;
        (v.id == id && valid_hash(&v.digest)).then_some((v, dir))
    }
    pub fn list(&self) -> Result<Vec<Version>> {
        let mut entries = self.index()?;
        if self.bucket.try_exists()? {
            let mut legacy = Vec::new();
            for dir in fs::read_dir(&self.bucket)? {
                if let Some((v, _)) = self.legacy(&dir?.file_name().to_string_lossy()) {
                    legacy.push(v)
                }
            }
            legacy.sort_by(|a, b| b.created_at.cmp(&a.created_at));
            entries.extend(legacy);
        }
        Ok(entries)
    }
    pub fn read(&self, id: &str) -> Result<String> {
        if let Some(v) = self.index()?.into_iter().find(|v| v.id == id) {
            return self.read_blob(&v.digest);
        }
        let (v, dir) = self.legacy(id).ok_or_else(missing)?;
        let file = dir.join(Path::new("files/SKILL.md"));
        if !file.canonicalize()?.starts_with(dir.canonicalize()?) {
            return Err(missing());
        }
        let content = fs::read_to_string(file)?;
        if hash(&content) != v.digest {
            return Err(missing());
        }
        Ok(content)
    }
    pub fn delete(&self, id: &str) -> Result<()> {
        let mut entries = self.index()?;
        if let Some(i) = entries.iter().position(|v| v.id == id) {
            let removed = entries.remove(i);
            return self.commit(&entries, &[removed]);
        }
        let (_, dir) = self.legacy(id).ok_or_else(missing)?;
        fs::remove_dir_all(dir)?;
        Ok(())
    }
}
