#[cfg(windows)]
mod pointer;
#[cfg(windows)]
mod window_events;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app| {
            #[cfg(windows)]
            pointer::spawn_cursor_poller(app.handle().clone());
            #[cfg(windows)]
            window_events::spawn_window_tracker(app.handle().clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}