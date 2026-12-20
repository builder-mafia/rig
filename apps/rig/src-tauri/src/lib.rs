use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};

use tauri::{Emitter, Manager, RunEvent, WindowEvent};
mod skills;
mod update;
#[cfg(target_os = "macos")]
mod window_controls;

#[derive(Default)]
struct EditorReady(AtomicBool);

const OPEN_APP_UPDATE_EVENT: &str = "open-app-update";
const CHECK_FOR_UPDATES_MENU_ID: &str = "check-for-updates";

#[cfg(target_os = "macos")]
fn setup_macos_menu(app: &tauri::AppHandle, korean: bool) -> tauri::Result<()> {
    use tauri::menu::{AboutMetadata, MenuBuilder, SubmenuBuilder};

    let text = |en, ko| if korean { ko } else { en };
    let app_menu = SubmenuBuilder::new(app, "Rig")
        .about_with_text(
            text("About Rig", "Rig 정보"),
            Some(AboutMetadata::default()),
        )
        .separator()
        .text(
            CHECK_FOR_UPDATES_MENU_ID,
            text("Check for Updates...", "업데이트 확인…"),
        )
        .separator()
        .services_with_text(text("Services", "서비스"))
        .separator()
        .hide_with_text(text("Hide Rig", "Rig 가리기"))
        .hide_others_with_text(text("Hide Others", "다른 항목 가리기"))
        .show_all_with_text(text("Show All", "모두 보기"))
        .separator()
        .quit_with_text(text("Quit Rig", "Rig 종료"))
        .build()?;

    let edit_menu = SubmenuBuilder::new(app, text("Edit", "편집"))
        .undo_with_text(text("Undo", "실행 취소"))
        .redo_with_text(text("Redo", "실행 복귀"))
        .separator()
        .cut_with_text(text("Cut", "잘라내기"))
        .copy_with_text(text("Copy", "복사"))
        .paste_with_text(text("Paste", "붙여넣기"))
        .select_all_with_text(text("Select All", "모두 선택"))
        .build()?;

    let window_menu = SubmenuBuilder::new(app, text("Window", "윈도우"))
        .minimize_with_text(text("Minimize", "최소화"))
        .maximize_with_text(text("Zoom", "확대/축소"))
        .fullscreen_with_text(text("Enter Full Screen", "전체 화면 시작"))
        .separator()
        .close_window_with_text(text("Close Window", "윈도우 닫기"))
        .build()?;

    let menu = MenuBuilder::new(app)
        .item(&app_menu)
        .item(&edit_menu)
        .item(&window_menu)
        .build()?;

    app.set_menu(menu)?;

    Ok(())
}

#[tauri::command]
async fn editor_ready(app: tauri::AppHandle, locale: String) -> Result<(), String> {
    if locale != "en" && locale != "ko" {
        return Err("Unsupported language".into());
    }
    #[cfg(target_os = "macos")]
    setup_macos_menu(&app, locale == "ko").map_err(|error| error.to_string())?;
    app.state::<EditorReady>().0.store(true, Ordering::Release);
    Ok(())
}

#[tauri::command]
fn set_compact_header(app: tauri::AppHandle, compact: bool) {
    #[cfg(target_os = "macos")]
    window_controls::set_compact(&app, compact);
    #[cfg(not(target_os = "macos"))]
    let _ = (app, compact);
}

#[tauri::command]
fn finish_quit(app: tauri::AppHandle, quit: bool) {
    if quit {
        app.exit(0);
    } else if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .manage(EditorReady::default())
        .manage(skills::files::NativeDrop::default())
        .on_window_event(|w, event| {
            if let tauri::WindowEvent::DragDrop(event) = event {
                w.state::<skills::files::NativeDrop>().record(event);
            }
        })
        .on_webview_event(|w, event| {
            if let tauri::WebviewEvent::DragDrop(event) = event {
                w.state::<skills::files::NativeDrop>().record(event);
            }
        })
        .on_menu_event(|app, event| {
            if event.id() == CHECK_FOR_UPDATES_MENU_ID {
                let _ = app.emit(OPEN_APP_UPDATE_EVENT, ());
            }
        })
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .max_file_size(1_000_000)
                .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepSome(3))
                .build(),
        );

    #[cfg(debug_assertions)]
    let builder = builder.plugin(tauri_plugin_mcp_bridge::init());

    let app = builder
        .setup(|app| {
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())
                .map_err(|e| e.to_string())?;
            app.manage(skills::Library::global()?);
            app.manage(skills::catalog::Catalog::new()?);
            app.manage(update::state::PendingUpdate(Mutex::new(None)));

            #[cfg(target_os = "macos")]
            app.manage(window_controls::Layout::default());
            #[cfg(target_os = "macos")]
            setup_macos_menu(app.handle(), false)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            editor_ready,
            set_compact_header,
            finish_quit,
            update::commands::fetch_update,
            update::commands::install_update,
            skills::commands::list_skills,
            skills::files::list_skill_files,
            skills::files::read_skill_file,
            skills::files::save_skill_file,
            skills::files::trash_skill_file,
            skills::files::preview_skill_media,
            skills::files::import_skill_files,
            skills::files::rename_skill,
            skills::commands::create_skill,
            skills::commands::trash_skill,
            skills::commands::read_skill_document,
            skills::commands::save_skill_document,
            skills::commands::list_skill_versions,
            skills::commands::read_skill_version,
            skills::commands::restore_skill_version,
            skills::commands::delete_skill_version,
            skills::editor::list_skill_editors,
            skills::editor::open_skill_in_editor,
            skills::catalog::search_store,
            skills::catalog::preview_store_skill,
            skills::catalog::install_store_skill,
            skills::catalog::open_external_link,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    #[cfg(target_os = "macos")]
    let mut controls = None;
    app.run(move |app_handle, event| match event {
        #[cfg(target_os = "macos")]
        RunEvent::Ready => controls = window_controls::watch(app_handle),
        #[cfg(target_os = "macos")]
        RunEvent::Exit => drop(controls.take()),
        // A user-initiated quit has no exit code. The editor replies with
        // finish_quit only after every pending write has been acknowledged.
        RunEvent::ExitRequested {
            code: None, api, ..
        } if app_handle.state::<EditorReady>().0.load(Ordering::Acquire) => {
            api.prevent_exit();
            let _ = app_handle.emit("prepare-quit", ());
        }
        RunEvent::WindowEvent {
            label,
            event: WindowEvent::CloseRequested { api, .. },
            ..
        } if label == "main" => {
            api.prevent_close();

            if let Some(window) = app_handle.get_webview_window(&label) {
                let _ = window.hide();
            }
        }
        #[cfg(target_os = "macos")]
        RunEvent::Reopen {
            has_visible_windows: false,
            ..
        } => {
            if let Some(window) = app_handle.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }
        _ => {}
    });
}
