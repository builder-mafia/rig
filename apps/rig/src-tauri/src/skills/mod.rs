pub mod catalog;
pub mod commands;
pub mod editor;
pub mod files;
mod history;
mod rename;
mod scanner;

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    fs, io,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};

#[derive(Debug, Serialize)]
pub struct Error {
    code: &'static str,
    message: String,
}
impl From<io::Error> for Error {
    fn from(cause: io::Error) -> Self {
        error("io", cause)
    }
}
fn error(code: &'static str, message: impl ToString) -> Error {
    Error {
        code,
        message: message.to_string(),
    }
}
type Result<T> = std::result::Result<T, Error>;
fn hash(bytes: impl AsRef<[u8]>) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

#[derive(Clone)]
pub struct Library {
    root: PathBuf,
    history: PathBuf,
    writes: Arc<Mutex<HashMap<String, editor::Batch>>>,
}
impl Library {
    pub fn global() -> io::Result<Self> {
        let home = dirs::home_dir().ok_or_else(|| io::Error::other("Missing home directory"))?;
        Ok(Self::in_home(&home))
    }
    fn in_home(home: &Path) -> Self {
        Self {
            root: home.join(".agents/skills"),
            history: home.join(".rig/history"),
            writes: Default::default(),
        }
    }
    fn file(&self, name: &str) -> Result<PathBuf> {
        validate_name(name)?;
        let dir = self.root.join(name);
        let file = dir.join("SKILL.md");
        if !fs::symlink_metadata(&dir)?.is_dir() || !fs::symlink_metadata(&file)?.is_file() {
            return Err(error("invalidPath", "Expected a local SKILL.md file"));
        }
        Ok(file)
    }
    async fn run<T: Send + 'static>(
        &self,
        work: impl FnOnce(Self) -> Result<T> + Send + 'static,
    ) -> Result<T> {
        let lib = self.clone();
        tauri::async_runtime::spawn_blocking(move || work(lib))
            .await
            .map_err(|e| error("io", e))?
    }
}

fn validate_name(name: &str) -> Result<()> {
    if name.is_empty()
        || name.starts_with('.')
        || name.contains(['/', '\\', ':'])
        || name.chars().any(char::is_control)
    {
        return Err(error("invalidPath", "Invalid skill name"));
    }
    Ok(())
}
#[cfg(test)]
mod tests;
