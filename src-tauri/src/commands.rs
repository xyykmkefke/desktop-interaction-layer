//! 跨平台命令：构建结果上报。
//!
//! 由外部构建钩子（脚本/CI 本地回调）经 Tauri IPC 调用 `report_build_result`，
//! Rust 侧转发为 `build-result` 事件给前端；前端用 shouldProactivelyPrompt
//! 判定是否主动弹出径向菜单（骨架阶段：先打通管道，真实钩子后续接）。

use tauri::Emitter;

/// 上报一次构建的退出码；0 = 成功，非 0 = 失败。
#[tauri::command]
pub fn report_build_result(app: tauri::AppHandle, exit_code: i32) {
    let _ = app.emit("build-result", exit_code);
}