//! Windows 全局光标轮询：约 30Hz 读取物理像素坐标并推送给前端。
//!
//! 后端不参与命中判定，只提供坐标；命中检测与穿透状态翻转在前端
//! `PointerController` 内完成（见 docs/workflow.md 模块 1）。
//! 本模块仅在 Windows target 下编译（由 lib.rs 的 `#[cfg(windows)] mod pointer;` 控制）。

use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter};
use windows_sys::Win32::Foundation::POINT;
use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;

/// 轮询间隔：33ms ≈ 30Hz。静息 CPU 目标 < 1.5%。
pub const POLL_INTERVAL_MS: u64 = 33;

/// 静止心跳：坐标不变时，每满 6 个轮询周期（≈200ms）补发一次相同坐标。
/// 用于「鼠标静止但强制交互已释放」时让前端仍能周期重算并回落穿透。
const IDLE_HEARTBEAT_TICKS: u32 = 6;

/// 启动后台光标轮询线程。坐标变化立即 emit；静止时低频心跳。
pub fn spawn_cursor_poller(app: AppHandle) {
    thread::spawn(move || {
        let mut last_x = i32::MIN;
        let mut last_y = i32::MIN;
        let mut idle_ticks = 0u32;
        loop {
            let mut point = POINT { x: 0, y: 0 };
            // 安全：GetCursorPos 仅把坐标写入手边的栈上 POINT。
            let ok = unsafe { GetCursorPos(&mut point) };
            if ok != 0 {
                let moved = point.x != last_x || point.y != last_y;
                if moved || idle_ticks >= IDLE_HEARTBEAT_TICKS {
                    last_x = point.x;
                    last_y = point.y;
                    idle_ticks = 0;
                    let _ = app.emit("cursor-pos", (point.x, point.y));
                } else {
                    idle_ticks += 1;
                }
            }
            thread::sleep(Duration::from_millis(POLL_INTERVAL_MS));
        }
    });
}