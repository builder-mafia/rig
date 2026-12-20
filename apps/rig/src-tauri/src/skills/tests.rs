use super::*;
use catalog::File;
use std::time::SystemTime;
use tempfile::tempdir;

fn put(dir: &Path, name: &str, content: &str) -> PathBuf {
    let p = dir.join(name);
    fs::create_dir_all(&p).unwrap();
    let file = p.join("SKILL.md");
    fs::write(&file, content).unwrap();
    file
}
fn fixture() -> (tempfile::TempDir, Library) {
    let home = tempdir().unwrap();
    let lib = Library::in_home(home.path());
    put(&lib.root, "sample", "original");
    (home, lib)
}

#[test]
fn trash_only_moves_the_confirmed_local_skill_with_its_support_files() {
    let (home, lib) = fixture();
    let doc = lib.read("sample").unwrap();
    fs::write(lib.root.join("sample/helper.txt"), "data").unwrap();
    put(&lib.root, "other", "unrelated");
    let target = home.path().join("trash");
    let move_dir = |dir: &Path| -> Result<()> { Ok(fs::rename(dir, &target)?) };
    assert!(lib
        .trash("../other", &doc.receipt.revision, move_dir)
        .is_err());
    let failed = lib.trash("sample", &doc.receipt.revision, |_| {
        Err(error("io", "denied"))
    });
    assert!(failed.is_err());
    fs::write(lib.file("sample").unwrap(), "outside edit").unwrap();
    assert_eq!(
        lib.trash("sample", &doc.receipt.revision, move_dir)
            .unwrap_err()
            .code,
        "conflict"
    );
    assert!(!target.exists());
    let current = lib.read("sample").unwrap();
    lib.trash("sample", &current.receipt.revision, move_dir)
        .unwrap();
    assert_eq!(
        fs::read_to_string(target.join("SKILL.md")).unwrap(),
        "outside edit"
    );
    assert_eq!(
        fs::read_to_string(target.join("helper.txt")).unwrap(),
        "data"
    );
    assert_eq!(lib.list().unwrap().len(), 1);
    assert_eq!(lib.read("other").unwrap().content, "unrelated");
}

#[test]
fn only_direct_local_files_and_no_body_io() {
    let home = tempdir().unwrap();
    let lib = Library::in_home(home.path());
    assert!(lib.list().unwrap().is_empty());
    put(home.path(), ".claude/skills/other", "provider");
    put(home.path(), "project/.agents/skills/nested", "project");
    put(&lib.root, "group/nested", "nested");
    put(&lib.root, ".hidden", "hidden");
    put(&lib.root, "sample", "content");
    let file = put(&lib.root, "bad-utf8", "");
    fs::write(file, [0xff, 0xff]).unwrap();
    let entries = lib.list().unwrap();
    assert_eq!(
        entries.iter().map(|e| &*e.name).collect::<Vec<_>>(),
        ["bad-utf8", "sample"]
    );
    assert!(lib.read("bad-utf8").is_err());
    assert_eq!(lib.read("sample").unwrap().receipt.stamp, entries[1].stamp);
    assert!(!lib.history.exists());
    for name in [
        "",
        ".",
        "..",
        "../sample",
        "group/nested",
        "/tmp",
        "a\\b",
        ".hidden",
    ] {
        assert!(lib.file(name).is_err());
    }
}

#[cfg(unix)]
#[test]
fn linked_skills_and_linked_documents_are_excluded() {
    use std::os::unix::fs::symlink;
    let (_home, lib) = fixture();
    symlink(lib.root.join("sample"), lib.root.join("alias")).unwrap();
    fs::create_dir(lib.root.join("linked")).unwrap();
    symlink(
        lib.file("sample").unwrap(),
        lib.root.join("linked/SKILL.md"),
    )
    .unwrap();
    assert_eq!(lib.list().unwrap().len(), 1);
    for name in ["alias", "linked"] {
        assert_eq!(lib.read(name).unwrap_err().code, "invalidPath")
    }
}

#[test]
fn same_batch_coalesces_and_restore_does_not_touch_other_files() {
    let (_home, lib) = fixture();
    let extra = lib.root.join("sample/readme.txt");
    fs::write(&extra, "keep").unwrap();
    let h = lib.history("sample").unwrap();
    let one = lib.save("sample", "draft", &hash("original"), "a").unwrap();
    assert!(one.history_changed);
    let two = lib.save("sample", "final", &one.revision, "a").unwrap();
    assert!(!two.history_changed);
    assert!(
        !lib.save("sample", "final", &two.revision, "b")
            .unwrap()
            .history_changed
    );
    assert_eq!(h.list().unwrap().len(), 1);
    let three = lib.save("sample", "third", &two.revision, "b").unwrap();
    let versions = h.list().unwrap();
    assert_eq!(versions.len(), 2);
    assert_eq!(h.read(&versions[0].id).unwrap(), "final");
    let restore = lib
        .restore("sample", &versions[1].id, &three.revision)
        .unwrap();
    assert_eq!(restore.content, "original");
    assert_eq!(h.read(&h.list().unwrap()[0].id).unwrap(), "third");
    assert_eq!(fs::read_to_string(extra).unwrap(), "keep");
    h.delete(&versions[0].id).unwrap();
    assert!(h.read(&versions[0].id).is_err());
    assert!(h.delete("../../outside").is_err());
}

#[test]
fn external_edits_conflict_with_save_and_restore() {
    let (_home, lib) = fixture();
    let receipt = lib.save("sample", "one", &hash("original"), "1").unwrap();
    let id = &lib.history("sample").unwrap().list().unwrap()[0].id;
    fs::write(lib.file("sample").unwrap(), "external").unwrap();
    assert_eq!(
        lib.save("sample", "two", &receipt.revision, "1")
            .unwrap_err()
            .code,
        "conflict"
    );
    assert_eq!(
        lib.restore("sample", id, &receipt.revision)
            .unwrap_err()
            .code,
        "conflict"
    );
    assert_eq!(lib.read("sample").unwrap().content, "external");
}

#[test]
fn broken_history_does_not_silently_discard_edits() {
    let (_home, lib) = fixture();
    fs::create_dir_all(lib.history.parent().unwrap()).unwrap();
    fs::write(&lib.history, "blocked").unwrap();
    let receipt = lib.save("sample", "new", &hash("original"), "a").unwrap();
    assert!(receipt.history_error);
    assert!(!receipt.history_changed);
    assert_eq!(lib.read("sample").unwrap().content, "new");
}

#[test]
fn legacy_history_is_readable_and_restore_requires_a_backup() {
    let (_home, lib) = fixture();
    let bucket = lib.history.join(hash(
        lib.file("sample")
            .unwrap()
            .canonicalize()
            .unwrap()
            .to_string_lossy()
            .as_bytes(),
    ));
    let id = uuid::Uuid::new_v4().to_string();
    let dir = bucket.join(&id);
    put(&dir, "files", "legacy");
    fs::write(
        dir.join("metadata.json"),
        serde_json::json!({
            "id":id,"skillName":"sample","createdAt":"2024-11-04T12:05:00Z",
            "action":"save","label":"legacy","contentHash":hash("legacy")
        })
        .to_string(),
    )
    .unwrap();
    let history = lib.history("sample").unwrap();
    assert_eq!(history.list().unwrap().len(), 1);
    assert_eq!(history.read(&id).unwrap(), "legacy");
    fs::write(bucket.join("edits"), "blocked").unwrap();
    assert!(lib.restore("sample", &id, &hash("original")).is_err());
    assert_eq!(lib.read("sample").unwrap().content, "original");
}

#[test]
fn retention_and_blob_sharing() {
    let (_home, lib) = fixture();
    let h = lib.history("sample").unwrap();
    let first = h.remember("a", SystemTime::now()).unwrap();
    assert_eq!(h.remember("a", SystemTime::now()).unwrap(), first);
    h.remember("b", SystemTime::now()).unwrap();
    let again = h.remember("a", SystemTime::now()).unwrap();
    h.delete(&first).unwrap();
    assert_eq!(h.read(&again).unwrap(), "a");
    for i in 0..101 {
        h.remember(&i.to_string(), SystemTime::now()).unwrap();
    }
    assert_eq!(h.list().unwrap().len(), 100);
    assert!(h.read(&again).is_err());
}

#[test]
fn installation_rejects_unsafe_paths_collisions_and_partial_packages() {
    let (_home, lib) = fixture();
    let file = |path: &str| File {
        path: path.into(),
        contents: "download".into(),
    };
    for path in [
        "../bad",
        "/outside",
        "foo/../../outside",
        "foo\\..",
        "scripts/.bad",
        "skill.md",
        "SKILL.md",
    ] {
        assert!(lib.install("new", &[file("SKILL.md"), file(path)]).is_err());
        assert!(!lib.root.join("new").exists());
    }
    assert!(lib.install("new", &[file("reference.md")]).is_err());
    assert!(lib
        .install("new", &[file("SKILL.md"), file("a"), file("a/b")])
        .is_err());
    let receipt = lib
        .install("new", &[file("SKILL.md"), file("docs/ref.md")])
        .unwrap();
    assert_eq!(receipt.stamp, lib.read("new").unwrap().receipt.stamp);
    assert_eq!(
        fs::read_to_string(lib.root.join("new/docs/ref.md")).unwrap(),
        "download"
    );
    assert_eq!(
        lib.install("sample", &[file("SKILL.md")]).unwrap_err().code,
        "exists"
    );
    assert_eq!(lib.read("sample").unwrap().content, "original");
}

#[test]
#[ignore = "local performance measurement"]
fn measure_local_load() {
    let (_home, lib) = fixture();
    let body = "sample text\n".repeat(5000);
    for i in 0..1000 {
        put(&lib.root, &format!("test-{i}"), &body);
    }
    let start = std::time::Instant::now();
    let entries = lib.list().unwrap();
    let list = start.elapsed();
    let start = std::time::Instant::now();
    let doc = lib.read("test-99").unwrap();
    println!(
        "{} skills: list {:?}, {} bytes: read {:?}",
        entries.len(),
        list,
        doc.content.len(),
        start.elapsed()
    );
}

#[test]
fn reference_files_are_scoped_and_saved_without_history() {
    let (_home, lib) = fixture();
    let root = lib.root.join("sample");
    fs::create_dir(root.join("scripts")).unwrap();
    fs::write(root.join("scripts/helper.ts"), "let n = 1;").unwrap();
    fs::write(root.join(".env"), "secret").unwrap();
    let entries = lib.entries("sample", "").unwrap();
    assert_eq!(entries.len(), 1);
    assert_eq!(entries[0].path, "scripts");
    let path = "scripts/helper.ts";
    let doc = lib.read_file("sample", path).unwrap();
    let saved = lib
        .save_file("sample", path, &doc.receipt.revision, "let n = 2;")
        .unwrap();
    assert!(!saved.history_changed);
    assert!(!lib.history.exists());
    assert_eq!(lib.read_file("sample", path).unwrap().content, "let n = 2;");
    assert_eq!(
        lib.save_file("sample", path, &doc.receipt.revision, "oops")
            .unwrap_err()
            .code,
        "conflict"
    );
    for bad in [
        "SKILL.md",
        "skill.MD",
        "/SKILL.md",
        "../sample/SKILL.md",
        "scripts/../SKILL.md",
        "scripts//helper.ts",
        ".env",
        "scripts",
    ] {
        assert!(lib.read_file("sample", bad).is_err(), "{bad}");
        assert!(lib
            .trash_file("sample", bad, &saved.stamp, |_| panic!())
            .is_err());
    }
    assert!(lib
        .trash_file("sample", path, &doc.receipt.stamp, |_| panic!())
        .is_err());
    lib.trash_file("sample", path, &saved.stamp, |p| {
        Ok(fs::rename(p, root.join("recycled"))?)
    })
    .unwrap();
    assert!(!root.join(path).exists());
    assert_eq!(lib.read("sample").unwrap().content, "original");
}

#[test]
fn drops_use_confirmed_paths_and_never_overwrite_a_file() {
    let (home, lib) = fixture();
    let dir = lib.root.join("sample/assets");
    fs::create_dir(&dir).unwrap();
    let source = home.path().join("cover.png");
    fs::write(&source, [0, 1, 2]).unwrap();
    let files = vec![source.clone()];
    let dropped = files::NativeDrop::default();
    assert!(dropped.consume(&files).is_err());
    dropped.record(&tauri::DragDropEvent::Drop {
        paths: files.clone(),
        position: Default::default(),
    });
    dropped.consume(&files).unwrap();
    assert!(dropped.consume(&files).is_err());
    lib.import_files("sample", "assets", &files).unwrap();
    assert!(source.exists());
    assert_eq!(fs::read(dir.join("cover.png")).unwrap(), [0, 1, 2]);
    assert!(!lib.root.join("sample/cover.png").exists());
    fs::write(&source, "changed").unwrap();
    assert_eq!(
        lib.import_files("sample", "assets", &files)
            .unwrap_err()
            .code,
        "exists"
    );
    assert_eq!(fs::read(dir.join("cover.png")).unwrap(), [0, 1, 2]);
    assert!(lib.read_file("sample", "assets/cover.png").is_err());
    assert!(lib.import_files("sample", "../sample", &files).is_err());
    let script = home.path().join("helper.py");
    fs::write(&script, "print('ok')").unwrap();
    lib.import_files("sample", "", &[script]).unwrap();
    assert!(lib.root.join("sample/helper.py").exists());
    assert!(lib
        .import_files("sample", "", &[lib.file("sample").unwrap()])
        .is_err());
    assert!(!lib.history.exists());
}

#[cfg(unix)]
#[test]
fn references_cannot_follow_links_outside_the_skill() {
    use std::os::unix::fs::symlink;
    let (home, lib) = fixture();
    let root = lib.root.join("sample");
    let src = home.path().join("outside.txt");
    fs::write(&src, "outside").unwrap();
    symlink(home.path(), root.join("assets")).unwrap();
    symlink(&src, root.join("helper.ts")).unwrap();
    assert!(lib.entries("sample", "").unwrap().is_empty());
    assert!(lib.read_file("sample", "helper.ts").is_err());
    assert!(lib.read_file("sample", "assets/outside.txt").is_err());
    assert!(lib.import_files("sample", "assets", &[src]).is_err());
    assert!(lib
        .import_files("sample", "", &[root.join("helper.ts")])
        .is_err());
}

#[test]
fn rename_moves_history_and_preserves_references_body_and_line_endings() {
    let (_home, lib) = fixture();
    let path = lib.file("sample").unwrap();
    let content = "\u{feff}---\r\nname: sample\r\ndescription: demo\r\n---\r\nname: body\r\n";
    let receipt = lib.save("sample", content, &hash("original"), "a").unwrap();
    let media = path.with_file_name("clip.mp4");
    fs::write(&media, [1, 2, 3]).unwrap();
    put(&lib.root, "other", "unrelated");
    assert_eq!(
        lib.rename("sample", "other", &receipt.revision)
            .unwrap_err()
            .code,
        "exists"
    );
    assert!(lib
        .rename("sample", "../escape", &receipt.revision)
        .is_err());
    assert!(lib.rename("sample", "fresh", "stale").is_err());
    assert_eq!(lib.read("sample").unwrap().content, content);
    let renamed = lib.rename("sample", "fresh", &receipt.revision).unwrap();
    assert_eq!(renamed.content, content.replacen("sample", "fresh", 1));
    assert_eq!(lib.read("fresh").unwrap().content, renamed.content);
    assert_eq!(lib.history("fresh").unwrap().list().unwrap().len(), 1);
    assert_eq!(lib.entries("fresh", "").unwrap()[0].path, "clip.mp4");
    assert!(!path.exists());
    assert_eq!(lib.read("other").unwrap().content, "unrelated");
}
