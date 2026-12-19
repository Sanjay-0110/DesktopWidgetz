// This is the Rust "engine" of Widgetzz. It does three jobs:
//   1. Puts a Widgetzz icon in the system tray (next to the Windows clock).
//   2. Hides the main window instead of quitting when you close it, so your widgets keep running.
//   3. Lets Widgetzz start with Windows (the autostart plugin).
// Everything you see (the dashboard and the widgets) lives in the `src` folder, written in TypeScript.

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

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
        // When Windows starts Widgetzz at login it passes "--hidden", so only the widgets appear.
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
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

            if std::env::args().any(|arg| arg == "--hidden") {
                if let Some(window) = app.get_webview_window("main") {
                    window.hide()?;
                }
            }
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
