use super::{
    commands::move_to_trash,
    editor::{conflict, Document, Receipt},
    error,
    scanner::stamp,
    validate_name, Library, Result,
};
use serde::Serialize;
use std::{
    fs, io,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{Manager, State};
use tempfile::NamedTempFile;

const MAX_TEXT: u64 = 4 * 1024 * 1024;

#[derive(Serialize, Debug)]
pub struct Entry {
    pub path: String,
    kind: &'static str,
    size: u64,
    stamp: String,
}

fn kind(path: &Path) -> &'static str {
    let ext = path
        .extension()
        .and_then(|x| x.to_str())
        .unwrap_or_default();
    match ext.to_ascii_lowercase().as_str() {
        "png" | "jpg" | "jpeg" | "webp" | "gif" | "avif" | "bmp" | "svg" | "ico" | "heic"
        | "tiff" => "image",
        "mp4" | "mov" | "m4v" | "webm" | "ogv" | "avi" | "mkv" => "video",
        _ => "text",
    }
}
fn invalid() -> super::Error {
    error("invalidPath", "Expected a local skill file")
}
fn exists() -> super::Error {
    error("exists", "This name is already in use")
}
pub(super) fn vacant(p: &Path) -> Result<()> {
    match p.symlink_metadata() {
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e.into()),
        Ok(_) => Err(exists()),
    }
}

impl Library {
    // Validate every component, including intermediate directories. Never follow
    // a symlink installed inside a skill or treat SKILL.md as an attachment.
    fn folder(&self, name: &str, dir: &str) -> Result<PathBuf> {
        let mut folder = self.file(name)?.parent().ok_or_else(invalid)?.to_owned();
        if !dir.is_empty() {
            for part in dir.split('/') {
                validate_name(part)?;
                folder.push(part);
                if !folder.symlink_metadata()?.is_dir() {
                    return Err(invalid());
                }
            }
        }
        Ok(folder)
    }
    fn reference(&self, name: &str, path: &str) -> Result<PathBuf> {
        let (parent, file) = path.rsplit_once('/').unwrap_or(("", path));
        validate_name(file)?;
        if path.starts_with('/') || path.eq_ignore_ascii_case("SKILL.md") {
            return Err(invalid());
        }
        let p = self.folder(name, parent)?.join(file);
        if !p.symlink_metadata()?.is_file() {
            return Err(invalid());
        }
        Ok(p)
    }
    pub(super) fn entries(&self, name: &str, dir: &str) -> Result<Vec<Entry>> {
        let mut list = Vec::new();
        for item in fs::read_dir(self.folder(name, dir)?)? {
            let item = item?;
            let Ok(file) = item.file_name().into_string() else {
                continue;
            };
            if validate_name(&file).is_err()
                || (dir.is_empty() && file.eq_ignore_ascii_case("SKILL.md"))
            {
                continue;
            }
            let Ok(meta) = item.metadata() else { continue };
            let ty = if meta.is_dir() {
                "folder"
            } else if meta.is_file() {
                kind(&item.path())
            } else {
                continue;
            };
            list.push(Entry {
                path: if dir.is_empty() {
                    file
                } else {
                    format!("{dir}/{file}")
                },
                kind: ty,
                size: meta.len(),
                stamp: stamp(&meta),
            });
        }
        list.sort_by_cached_key(|v| (v.kind != "folder", v.path.to_lowercase()));
        Ok(list)
    }
    pub(super) fn read_file(&self, name: &str, path: &str) -> Result<Document> {
        let p = self.reference(name, path)?;
        if kind(&p) != "text" || p.metadata()?.len() > MAX_TEXT {
            return Err(error("unsupported", "Not a text file or too large"));
        }
        let doc = Self::read_path(p)?;
        if doc.content.contains('\0') {
            return Err(error("unsupported", "Not a text file"));
        }
        Ok(doc)
    }
    pub(super) fn save_file(
        &self,
        name: &str,
        path: &str,
        expected: &str,
        content: &str,
    ) -> Result<Receipt> {
        let _guard = self.writes.lock().map_err(|_| error("io", "Write lock"))?;
        let doc = self.read_file(name, path)?;
        if doc.receipt.revision != expected {
            return Err(conflict());
        }
        if content.len() as u64 > MAX_TEXT {
            return Err(error("unsupported", "Text too large"));
        }
        Self::replace_checked(&doc, content, || self.reference(name, path))
    }
    pub(super) fn trash_file(
        &self,
        name: &str,
        path: &str,
        expected: &str,
        trash: impl FnOnce(&Path) -> Result<()>,
    ) -> Result<()> {
        let _guard = self.writes.lock().map_err(|_| error("io", "Write lock"))?;
        let p = self.reference(name, path)?;
        if stamp(&p.metadata()?) != expected {
            return Err(conflict());
        }
        trash(&p)
    }
    pub(super) fn import_files(
        &self,
        name: &str,
        dir: &str,
        sources: &[PathBuf],
    ) -> Result<Vec<String>> {
        let directory = self.folder(name, dir)?;
        let mut staged = Vec::new();
        let mut files = Vec::new();
        // Copy on a blocking worker without stalling autosaves during a large video import.
        for src in sources {
            let file = src
                .file_name()
                .and_then(|x| x.to_str())
                .ok_or_else(invalid)?;
            validate_name(file)?;
            if !src.is_absolute()
                || !src.symlink_metadata()?.is_file()
                || (dir.is_empty() && file.eq_ignore_ascii_case("SKILL.md"))
            {
                return Err(invalid());
            }
            let dest = directory.join(file);
            if staged
                .iter()
                .any(|(p, _): &(PathBuf, NamedTempFile)| p == &dest)
            {
                return Err(exists());
            }
            vacant(&dest)?;
            let mut tmp = NamedTempFile::new_in(&directory)?;
            io::copy(&mut fs::File::open(src)?, &mut tmp)?;
            tmp.as_file().sync_all()?;
            staged.push((dest, tmp));
            files.push(file.to_owned());
        }
        let _guard = self.writes.lock().map_err(|_| error("io", "Write lock"))?;
        if self.folder(name, dir)? != directory {
            return Err(conflict());
        }
        for (dest, _) in &staged {
            vacant(dest)?
        }
        for (dest, tmp) in staged {
            tmp.persist_noclobber(dest).map_err(|e| {
                if e.error.kind() == io::ErrorKind::AlreadyExists {
                    exists()
                } else {
                    e.error.into()
                }
            })?;
        }
        Ok(files)
    }
}

// The webview can consume a recent native drop once. A path from IPC alone
// never authorizes copying an arbitrary file from outside the library.
#[derive(Default)]
pub struct NativeDrop(Mutex<Option<(Instant, Vec<PathBuf>)>>);
impl NativeDrop {
    pub fn record(&self, event: &tauri::DragDropEvent) {
        if let tauri::DragDropEvent::Drop { paths, .. } = event {
            if let Ok(mut last) = self.0.lock() {
                *last = Some((Instant::now(), paths.clone()))
            }
        }
    }
    pub(super) fn consume(&self, paths: &[PathBuf]) -> Result<()> {
        let last = self.0.lock().map_err(|_| invalid())?.take();
        match last {
            Some((when, seen))
                if when.elapsed() < Duration::from_secs(10)
                    && paths == seen
                    && !seen.is_empty() =>
            {
                Ok(())
            }
            _ => Err(invalid()),
        }
    }
}

#[tauri::command]
pub async fn list_skill_files(
    lib: State<'_, Library>,
    name: String,
    dir: String,
) -> Result<Vec<Entry>> {
    lib.run(move |l| l.entries(&name, &dir)).await
}
#[tauri::command]
pub async fn read_skill_file(
    lib: State<'_, Library>,
    name: String,
    path: String,
) -> Result<Document> {
    lib.run(move |l| l.read_file(&name, &path)).await
}
#[tauri::command]
pub async fn save_skill_file(
    lib: State<'_, Library>,
    name: String,
    path: String,
    expected_revision: String,
    content: String,
) -> Result<Receipt> {
    lib.run(move |l| l.save_file(&name, &path, &expected_revision, &content))
        .await
}
#[tauri::command]
pub async fn trash_skill_file(
    lib: State<'_, Library>,
    name: String,
    path: String,
    expected_stamp: String,
) -> Result<()> {
    lib.run(move |l| l.trash_file(&name, &path, &expected_stamp, move_to_trash))
        .await
}
#[tauri::command]
pub async fn preview_skill_media(
    app: tauri::AppHandle,
    lib: State<'_, Library>,
    name: String,
    path: String,
) -> Result<PathBuf> {
    lib.run(move |l| {
        let p = l.reference(&name, &path)?;
        if kind(&p) == "text" {
            return Err(invalid());
        }
        // Grant just the selected media file. WebKit can use range requests for seeking.
        app.asset_protocol_scope()
            .allow_file(&p)
            .map_err(|e| error("io", e))?;
        Ok(p)
    })
    .await
}
#[tauri::command]
pub async fn import_skill_files(
    lib: State<'_, Library>,
    dropped: State<'_, NativeDrop>,
    name: String,
    dir: String,
    paths: Vec<PathBuf>,
) -> Result<Vec<String>> {
    dropped.consume(&paths)?;
    lib.run(move |l| l.import_files(&name, &dir, &paths)).await
}
#[tauri::command]
pub async fn rename_skill(
    lib: State<'_, Library>,
    name: String,
    new_name: String,
    expected_revision: String,
) -> Result<Document> {
    lib.run(move |l| l.rename(&name, &new_name, &expected_revision))
        .await
}
