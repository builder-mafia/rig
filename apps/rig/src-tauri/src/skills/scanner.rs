use super::{validate_name, Library, Result};
use serde::Serialize;
use std::{fs, time::UNIX_EPOCH};

#[derive(Serialize, Debug)]
pub struct Entry {
    pub name: String,
    pub stamp: String,
}
pub fn stamp(meta: &fs::Metadata) -> String {
    let nanos = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_nanos());
    format!("{}:{nanos}", meta.len())
}

impl Library {
    // No recursive walk or Markdown reads. Even a skill with a large references/
    // directory costs a single lookup of its top-level SKILL.md.
    pub fn list(&self) -> Result<Vec<Entry>> {
        let folders = match fs::read_dir(&self.root) {
            Ok(entries) => entries,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(vec![]),
            Err(e) => return Err(e.into()),
        };
        let mut entries = Vec::new();
        for folder in folders {
            let folder = folder?;
            let Ok(name) = folder.file_name().into_string() else {
                continue;
            };
            if validate_name(&name).is_err() || !folder.file_type()?.is_dir() {
                continue;
            }
            let Ok(meta) = fs::symlink_metadata(folder.path().join("SKILL.md")) else {
                continue;
            };
            if meta.is_file() {
                entries.push(Entry {
                    name,
                    stamp: stamp(&meta),
                })
            }
        }
        entries.sort_unstable_by(|a, b| a.name.cmp(&b.name));
        Ok(entries)
    }
}
