# Changelog

本项目所有值得注意的变更都会记录在此文件中。

## [0.2.0] - 2026-12-13

### Added
- M1 穿透核心：`src/pointer/` 命中检测 + 状态去抖状态机（滞回、强制交互、翻转计数），附 16 例单元测试。
- Rust 侧 30Hz 全局光标轮询骨架（`src-tauri/src/pointer.rs`，`#[cfg(windows)]` 隔离）。
- `noRedirectionBitmap` 窗口配置与 `core:window:allow-set-ignore-cursor-events` 权限。
- 流程手册 `docs/workflow.md`：参考矩阵、里程碑流程、验收与风险。

### Changed
- tauri 依赖最低版本提升至 2.12（需要 `no_redirection_bitmap`）。
- CI 拆分为前端 / Rust-Linux / Rust-Windows 三道门，Windows job 真实编译 Win32 路径。

## [0.1.0] - 2026-12-13

### Added
- 建立 Tauri 2 + Rust + Vite 5 + TypeScript 5 的「clone 即可开工」工程骨架。
- 前端极简半透明卡片页面与 Rust 事件监听预留。
- 透明 / 无边框 / 置顶 / 固定尺寸的主窗口配置。
- 单元测试（Vitest）与 GitHub Actions CI 流水线。
- MIT 许可、EditorConfig、GitAttributes、环境变量示例与贡献文档基础。