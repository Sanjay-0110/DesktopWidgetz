// This is the Rust "engine" of Widgetzz. Its jobs:
//   1. Puts a Widgetzz icon in the system tray (next to the Windows clock).
//   2. Hides the main window instead of quitting when you close it, so your widgets keep running.
//   3. Lets Widgetzz start with Windows (the autostart plugin).
//   4. Lists the pictures in a folder for the Photos widget (`list_photos`).
//   5. Opens apps and gets their icons for the App shortcut widget (in apps.rs).
//   6. Lists folders and moves files for the Folders widget (in folders.rs).
//   7. Reads what Spotify is playing for the Spotify widget (in media.rs).
//   8. Checks GitHub for new versions and installs them (the updater plugin).
// Everything you see (the dashboard and the widgets) lives in the `src` folder, written in TypeScript.

mod apps; // the code in apps.rs
mod folders; // the code in folders.rs
mod media; // the code in media.rs

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

/// One picture found by `list_photos`. It is sent to the widget as JSON.
#[derive(serde::Serialize)]
struct Photo {
    path: String,  // full path on disk, e.g. C:\Users\sanja\Pictures\tokyo.jpg
    name: String,  // file name without the extension, e.g. "tokyo"
    modified: u64, // when the file was last changed, in seconds since 1970
}

/// Lists the pictures in `folder`, or in your Pictures folder if none is given.
/// The TypeScript side calls this with `invoke("list_photos", { folder })`.
#[tauri::command]
fn list_photos(app: AppHandle, folder: Option<String>) -> Result<Vec<Photo>, String> {
    let dir = match folder.filter(|f| !f.trim().is_empty()) {
        Some(f) => std::path::PathBuf::from(f),
        None => app.path().picture_dir().map_err(|e| e.to_string())?,
    };
    let entries =
        std::fs::read_dir(&dir).map_err(|e| format!("Can't open {}: {e}", dir.display()))?;

    let mut photos = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        let extension = path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_lowercase())
            .unwrap_or_default();
        if !["jpg", "jpeg", "png", "webp", "gif", "bmp"].contains(&extension.as_str()) {
            continue; // not a picture
        }
        let modified = entry
            .metadata()
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let name = path.file_stem().and_then(|s| s.to_str()).unwrap_or("").to_string();
        photos.push(Photo { path: path.to_string_lossy().into_owned(), name, modified });
    }
    photos.sort_by_key(|p| p.name.to_lowercase());
    Ok(photos)
}

/// True when Windows started Widgetzz at login (it passes "--hidden").
/// The main window asks this after it has put your widgets back, then hides itself.
/// (If Rust hid the window straight away, Windows could pause the hidden page before
/// it got the chance to restore the widgets.)
#[tauri::command]
fn started_hidden() -> bool {
    std::env::args().any(|arg| arg == "--hidden")
}

/// Brings the main Widgetzz window back on screen.
fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Must come first. If Widgetzz is already running (for example it started at login)
        // and you open it again, the new copy quits and the running one shows its window.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app);
        }))
        // When Windows starts Widgetzz at login it passes "--hidden", so only the widgets appear.
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .plugin(tauri_plugin_dialog::init())
        // Updates: looks for a newer version on GitHub Releases, downloads and installs it.
        .plugin(tauri_plugin_updater::Builder::new().build())
        // Lets the app restart itself after an update.
        .plugin(tauri_plugin_process::init())
        // Windows pop-up notifications ("A new version of Widgetzz is ready").
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![list_photos, started_hidden, apps::open_app, apps::app_icon, folders::list_folder, folders::folder_counts, folders::move_into, media::now_playing, media::media_play_pause])
        .setup(|app| {
            // Tray icon menu: "Open Widgetzz" and "Quit".
            let open = MenuItem::with_id(app, "open", "Open Widgetzz", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Widgetzz", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &quit])?;

            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Widgetzz")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_main_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    // A left click on the tray icon opens the main window.
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing the main window only hides it. Use "Quit Widgetzz" in the tray to exit.
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Widgetzz");
}
