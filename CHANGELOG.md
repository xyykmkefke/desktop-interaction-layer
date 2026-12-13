# Changelog

本项目所有值得注意的变更都会记录在此文件中。

## [0.4.0] - 2026-12-13

### Added
- M3 径向菜单逻辑层（纯逻辑，累计 76 单测）：`src/radial/layout.ts`（扇区布局/命中）、`menu-state.ts`（开合/选中/子菜单）、`svg.ts`（扇区 SVG 几何）、`src/workflow/triggers.ts`（信号→建议动作+主动提示）、`src/interaction/arbiter.ts`（多来源强制交互）。
- M3 × M1 咬合：菜单展开经 arbiter 强制 interactive；端到端逻辑闭环测试。
- 径向菜单可视化 demo（`?menu=1`），已用 Edge 无头渲染核验（未占用内置浏览器）。
- Rust 侧插件接入：`tauri-plugin-global-shortcut`、`tauri-plugin-clipboard-manager`（Builder 注册 + capabilities 权限）。
- M3 信号源接入：`classifyClipboard` 剪贴板分类 + `buildMenuItems` 建议置顶合并；前端 2s 剪贴板轮询与 `report_build_result`→`build-result` 事件、`shouldProactivelyPrompt` 主动弹菜单。
- M3 托盘增强：内嵌 `icon.png` 自定义图标、托盘菜单加「呼出径向菜单」（`tray-open-menu` 事件）。

### Changed
- 版本提升至 0.4.0。
- CI 三 job（Frontend / Rust-Linux / Rust-Windows）全绿；据 CI 修复 `window_events.rs` 的 WINEVENT 常量导入与 `HWINEVENTHOOK` 判空。

## [0.3.0] - 2026-12-13

### Added
- M2 窗口事件骨架：`src-tauri/src/window_events.rs`（`#[cfg(windows)]`）——`SetWinEventHook` 前台/位置事件、120ms 去抖合并、`WINEVENT_SKIPOWNPROCESS` 自过滤、DWM 扩展边框、komorebi 式 `active-window` 事件 schema。
- 前端几何模块 `src/geometry/attach.ts`：物理→CSS 换算、有效性判定、顶栏吸附锚点，附 8 例单元测试。
- `main.ts` 消费 `active-window` 事件展示当前活动窗口。

### Changed
- windows-sys 依赖扩展 Accessibility / GDI / Dwm / Threading features。
- 版本提升至 0.3.0。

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