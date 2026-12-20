use super::{error, hash, scanner::stamp, Library, Result};
use serde::Serialize;
use std::{fs, io::Write, path::PathBuf, time::SystemTime};
use tempfile::NamedTempFile;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Receipt {
    pub revision: String,
    pub stamp: String,
    pub history_error: bool,
    pub history_changed: bool,
}
#[derive(Debug, Serialize)]
pub struct Document {
    pub content: String,
    #[serde(flatten)]
    pub receipt: Receipt,
    pub(super) path: PathBuf,
}
pub struct Batch {
    key: String,
    last_revision: String,
}

pub(super) fn conflict() -> super::Error {
    error("conflict", "The file has changed. Reload it before saving.")
}
impl Library {
    // Serialize with saves and restores. Resolve the folder from a verified
    // local document, never a path supplied by the webview.
    pub fn trash(
        &self,
        name: &str,
        expected: &str,
        move_to_trash: impl FnOnce(&std::path::Path) -> Result<()>,
    ) -> Result<()> {
        let mut edits = self.writes.lock().map_err(|_| error("io", "Write lock"))?;
        let doc = self.read(name)?;
        if doc.receipt.revision != expected || self.file(name)? != doc.path {
            return Err(conflict());
        }
        move_to_trash(doc.path.parent().ok_or_else(conflict)?)?;
        edits.remove(name);
        Ok(())
    }

    pub fn read(&self, name: &str) -> Result<Document> {
        Self::read_path(self.file(name)?)
    }
    pub(super) fn read_path(path: PathBuf) -> Result<Document> {
        let mut f = fs::File::open(&path)?;
        let mut content = String::new();
        std::io::Read::read_to_string(&mut f, &mut content)?;
        let receipt = Receipt {
            revision: hash(&content),
            stamp: stamp(&f.metadata()?),
            history_error: false,
            history_changed: false,
        };
        Ok(Document {
            content,
            receipt,
            path,
        })
    }
    fn replace(&self, name: &str, doc: &Document, content: &str) -> Result<Receipt> {
        Self::replace_checked(doc, content, || self.file(name))
    }
    pub(super) fn replace_checked(
        doc: &Document,
        content: &str,
        resolve: impl FnOnce() -> Result<PathBuf>,
    ) -> Result<Receipt> {
        let meta = doc.path.metadata()?;
        if meta.permissions().readonly() {
            return Err(error("io", "Read-only document"));
        }
        let mut tmp = NamedTempFile::new_in(doc.path.parent().ok_or_else(conflict)?)?;
        tmp.write_all(content.as_bytes())?;
        tmp.as_file().set_permissions(meta.permissions())?;
        tmp.as_file().sync_all()?;
        if resolve()? != doc.path
            || stamp(&doc.path.metadata()?) != doc.receipt.stamp
            || fs::read(&doc.path)? != doc.content.as_bytes()
        {
            return Err(conflict());
        }
        let file = tmp.persist(&doc.path).map_err(|e| e.error)?;
        Ok(Receipt {
            revision: hash(content),
            stamp: stamp(&file.metadata()?),
            history_changed: false,
            history_error: false,
        })
    }
    pub fn save(&self, name: &str, content: &str, expected: &str, batch: &str) -> Result<Receipt> {
        let mut edits = self.writes.lock().map_err(|_| error("io", "Write lock"))?;
        let previous = self.read(name)?;
        if previous.receipt.revision != expected {
            return Err(conflict());
        }
        if previous.content == content {
            return Ok(previous.receipt);
        }
        let checkpoint = !edits
            .get(name)
            .is_some_and(|b| b.key == batch && b.last_revision == expected);
        let mut failed = false;
        if checkpoint {
            let when = previous
                .path
                .metadata()?
                .modified()
                .unwrap_or_else(|_| SystemTime::now());
            failed = self
                .history(name)
                .and_then(|h| h.remember(&previous.content, when))
                .is_err();
        }
        let mut receipt = self.replace(name, &previous, content)?;
        receipt.history_error = failed;
        receipt.history_changed = checkpoint && !failed;
        if !failed {
            edits.insert(
                name.into(),
                Batch {
                    key: batch.into(),
                    last_revision: receipt.revision.clone(),
                },
            );
        }
        Ok(receipt)
    }
    pub fn restore(&self, name: &str, id: &str, expected: &str) -> Result<Document> {
        let mut edits = self.writes.lock().map_err(|_| error("io", "Write lock"))?;
        let previous = self.read(name)?;
        if previous.receipt.revision != expected {
            return Err(conflict());
        }
        let history = self.history(name)?;
        let content = history.read(id)?;
        // Restoration is deliberately stricter than autosave: no backup, no replacement.
        history.remember(&previous.content, SystemTime::now())?;
        let mut receipt = self.replace(name, &previous, &content)?;
        receipt.history_changed = true;
        edits.remove(name);
        Ok(Document {
            path: previous.path,
            content,
            receipt,
        })
    }
}

#[derive(Clone, Copy, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SkillEditor {
    Cursor,
    Finder,
    Vscode,
    Webstorm,
    Zed,
}
impl SkillEditor {
    #[cfg(target_os = "macos")]
    fn bundle_ids(self) -> &'static [&'static str] {
        match self {
            Self::Cursor => &["com.todesktop.230313mzl4w4u92"],
            Self::Finder => &["com.apple.finder"],
            Self::Vscode => &["com.microsoft.VSCode", "com.microsoft.VSCodeInsiders"],
            Self::Webstorm => &["com.jetbrains.WebStorm", "com.jetbrains.WebStorm-EAP"],
            Self::Zed => &["dev.zed.Zed", "dev.zed.Zed-Preview"],
        }
    }
    fn from_id(id: &str) -> Option<Self> {
        match id {
            "cursor" => Some(Self::Cursor),
            "finder" => Some(Self::Finder),
            "vscode" => Some(Self::Vscode),
            "webstorm" => Some(Self::Webstorm),
            "zed" => Some(Self::Zed),
            _ => None,
        }
    }
}

#[cfg(target_os = "macos")]
fn application_path(editor: SkillEditor) -> Option<PathBuf> {
    use objc2_app_kit::NSWorkspace;
    use objc2_foundation::NSString;
    let workspace = NSWorkspace::sharedWorkspace();
    editor.bundle_ids().iter().find_map(|id| {
        let url = workspace.URLForApplicationWithBundleIdentifier(&NSString::from_str(id))?;
        let path = PathBuf::from(url.path()?.to_string());
        path.is_dir().then_some(path)
    })
}
#[tauri::command]
pub async fn list_skill_editors() -> Result<Vec<SkillEditor>> {
    tauri::async_runtime::spawn_blocking(|| {
        #[cfg(target_os = "macos")]
        {
            [
                SkillEditor::Cursor,
                SkillEditor::Finder,
                SkillEditor::Vscode,
                SkillEditor::Webstorm,
                SkillEditor::Zed,
            ]
            .into_iter()
            .filter(|editor| application_path(*editor).is_some())
            .collect()
        }
        #[cfg(not(target_os = "macos"))]
        {
            Vec::new()
        }
    })
    .await
    .map_err(|e| error("io", e))
}
#[tauri::command]
pub async fn open_skill_in_editor(
    lib: tauri::State<'_, Library>,
    name: String,
    editor: String,
) -> Result<()> {
    lib.run(move |l| {
        let editor = SkillEditor::from_id(&editor)
            .ok_or_else(|| error("unavailable", "Unsupported editor."))?;
        let file = l.file(&name)?;
        #[cfg(target_os = "macos")]
        {
            let app = application_path(editor)
                .ok_or_else(|| error("unavailable", "This application is no longer installed."))?;
            let mut command = std::process::Command::new("/usr/bin/open");
            if matches!(editor, SkillEditor::Finder) {
                command.arg("-R").arg(&file);
            } else {
                command.arg("-a").arg(app).arg(&file);
            }
            let output = command.output()?;
            if !output.status.success() {
                return Err(error("openFailed", String::from_utf8_lossy(&output.stderr)));
            }
            Ok(())
        }
        #[cfg(not(target_os = "macos"))]
        {
            if matches!(editor, SkillEditor::Finder) {
                return open::that(file.parent().unwrap()).map_err(Into::into);
            }
            let _ = file;
            Err(error(
                "unavailable",
                "This application is unavailable on this platform.",
            ))
        }
    })
    .await
}
