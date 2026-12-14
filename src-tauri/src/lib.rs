use tauri::image::Image;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::Emitter;
use tauri::Manager;

#[cfg(windows)]
mod pointer;
#[cfg(windows)]
mod window_events;
mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![commands::report_build_result])
        .setup(|app| {
            #[cfg(windows)]
            pointer::spawn_cursor_poller(app.handle().clone());
            #[cfg(windows)]
            window_events::spawn_window_tracker(app.handle().clone());

            // 托盘：显示窗口 / 呼出径向菜单 / 退出；图标用内嵌 icon.png（自定义，非默认窗口图标）。
            let show_item = MenuItem::with_id(app, "show", "显示窗口", true, None::<&str>)?;
            let open_menu_item = MenuItem::with_id(app, "open-menu", "呼出径向菜单", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &open_menu_item, &quit_item])?;
            let icon_bytes = include_bytes!("../icons/tray.png");
            let icon = Image::from_bytes(icon_bytes)?;
            let _tray = TrayIconBuilder::new()
                .icon(icon)
                .menu(&tray_menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => app.exit(0),
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "open-menu" => {
                        let _ = app.emit("tray-open-menu", ());
                    }
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}