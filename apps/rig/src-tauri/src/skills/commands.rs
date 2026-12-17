use super::{
    editor::{Document, Receipt},
    history::Version,
    scanner::Entry,
    Library, Result,
};
use tauri::State;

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
