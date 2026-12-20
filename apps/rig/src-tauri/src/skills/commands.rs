use super::{
    catalog::{File, Installed},
    editor::{Document, Receipt},
    history::Version,
    scanner::Entry,
    Library, Result,
};
use tauri::State;

#[tauri::command]
pub async fn create_skill(
    lib: State<'_, Library>,
    name: String,
    content: String,
) -> Result<Installed> {
    lib.run(move |l| {
        l.install(
            &name,
            &[File {
                path: "SKILL.md".into(),
                contents: content,
            }],
        )
    })
    .await
}

#[tauri::command]
pub async fn trash_skill(
    lib: State<'_, Library>,
    name: String,
    expected_revision: String,
) -> Result<()> {
    lib.run(move |l| l.trash(&name, &expected_revision, move_to_trash))
        .await
}

#[cfg(target_os = "macos")]
pub(super) fn move_to_trash(dir: &std::path::Path) -> Result<()> {
    use objc2_foundation::{NSFileManager, NSURL};
    let url = if dir.is_dir() {
        NSURL::from_directory_path(dir)
    } else {
        NSURL::from_file_path(dir)
    }
    .ok_or_else(|| super::error("invalidPath", "Invalid skill folder"))?;
    NSFileManager::defaultManager()
        .trashItemAtURL_resultingItemURL_error(&url, None)
        .map_err(|cause| super::error("io", cause))
}

#[cfg(not(target_os = "macos"))]
pub(super) fn move_to_trash(_dir: &std::path::Path) -> Result<()> {
    Err(super::error("unavailable", "System Trash unavailable"))
}

#[tauri::command]
pub async fn list_skills(lib: State<'_, Library>) -> Result<Vec<Entry>> {
    lib.run(|l| l.list()).await
}
#[tauri::command]
pub async fn read_skill_document(lib: State<'_, Library>, name: String) -> Result<Document> {
    lib.run(move |l| l.read(&name)).await
}
#[tauri::command]
pub async fn save_skill_document(
    lib: State<'_, Library>,
    name: String,
    content: String,
    expected_revision: String,
    batch: String,
) -> Result<Receipt> {
    lib.run(move |l| l.save(&name, &content, &expected_revision, &batch))
        .await
}
#[tauri::command]
pub async fn list_skill_versions(lib: State<'_, Library>, name: String) -> Result<Vec<Version>> {
    lib.run(move |l| l.history(&name)?.list()).await
}
#[tauri::command]
pub async fn read_skill_version(
    lib: State<'_, Library>,
    name: String,
    version_id: String,
) -> Result<String> {
    lib.run(move |l| l.history(&name)?.read(&version_id)).await
}
#[tauri::command]
pub async fn restore_skill_version(
    lib: State<'_, Library>,
    name: String,
    version_id: String,
    expected_revision: String,
) -> Result<Document> {
    lib.run(move |l| l.restore(&name, &version_id, &expected_revision))
        .await
}
#[tauri::command]
pub async fn delete_skill_version(
    lib: State<'_, Library>,
    name: String,
    version_id: String,
) -> Result<()> {
    lib.run(move |l| {
        let _guard = l
            .writes
            .lock()
            .map_err(|_| super::error("io", "History lock"))?;
        l.history(&name)?.delete(&version_id)
    })
    .await
}
