# P2 参考 · 竞品评估与工程避坑

> 来源：工作区 `_local/interest_projects_handbook.md` 第二章「项目 2」，按项目切分。本仓库内独立维护；完整三项目版见工作区 `_local/`（仅本地、不入库）。

## 二、项目 2：面向开发者工作流的轻量桌面空间交互层

### 1. 项目定位与目标
由于 `Mintu`、`convai-desktop-pet` 等开源桌宠已非常成熟，本项目剥离泛娱乐宠物品类，定位为**面向开发者与高频办公的透明悬浮空间交互层**：在不替换原生桌面的前提下，通过系统事件钩子感知前台窗口几何布局与开发状态，提供窗口边缘吸附、状态反馈与快捷键径向菜单。

### 2. 技术栈与核心模块
- **核心技术栈**：Rust（Tauri 2）+ 平台原生 API（Win32 `SetWinEventHook` / macOS Accessibility API / Linux Hyprland IPC）+ WebGPU / Canvas 前端
- **模块 1：状态去抖型精确鼠标穿透（Hit-Testing）**
  - **关键避坑**：Tauri 在 Windows 上随鼠标高频切换 `set_ignore_cursor_events()` 会引发透明合成黑屏 Bug。采用前端碰撞盒检测 + Rust 侧**状态变化去抖（State-Diff Debounce）**，仅在光标跨越碰撞盒边界时切换穿透，其余 95% 区域无缝透传。
- **模块 2：事件驱动窗口几何感知矩阵**
  - 订阅系统前台切换与移动缩放事件，低开销输出活跃窗口标题栏与四边坐标矩阵，实现悬浮控件与窗口顶栏的实时吸附及边缘碰撞。
- **模块 3：开发者工作流联动与径向空间菜单**
  - 监听剪贴板（识别色值/JSON/报错堆栈）、系统音频频谱与本地构建退出码（CLI/Socket 钩子提示编译成败）；全局快捷键呼出围绕指针的径向工具环。

### 3. 里程碑与验收标准（4 周）
- **M1（第 1 周）**：完成 Tauri 2 透明置顶、无边框与去抖穿透验证，确保长时间运行无黑屏闪烁。
- **M2（第 2–3 周）**：接入原生窗口事件钩子，实现活动窗口顶栏/边缘调试框与物理吸附跟随。
- **M3（第 4 周）**：整合剪贴板/音频/构建通知联动与径向菜单，打包为常驻托盘工具。
- **验收标准**：后台静息 CPU **< 1.5%**、内存 **< 80MB**；窗口拖拽跟随延迟 **< 16ms**；穿透零误触且无合成黑屏。

### 4. 精选参考资料库
- **Rust 窗口跟踪与桌面底盘**：[LGUG2Z/komorebi](https://github.com/lgug2z/komorebi)（Windows Rust DWM 窗口管理顶流，重点借鉴 `komorebic subscribe-pipe` 管道事件推送）；[dimusic/active-win-pos-rs](https://github.com/dimusic/active-win-pos-rs)（跨 Win/macOS/Linux 活动窗口坐标库，支持 Hyprland IPC）；[piny4man/tablero](https://github.com/piny4man/tablero)（Rust + Wayland layer-shell）；[RobbyV2/dxgi-capture-rs](https://github.com/RobbyV2/dxgi-capture-rs)。
- **Tauri 桌面伴侣与径向菜单**：[kando-menu/kando](https://github.com/kando-menu/kando)（跨平台桌面 Marking/Pie Menu 标杆）；[HuseynDeveloper/Mintu](https://github.com/HuseynDeveloper/Mintu)（Tauri v2 物理穿透参考）；[AkshitIreddy/convai-desktop-pet](https://github.com/AkshitIreddy/convai-desktop-pet)（Electron 重写为 Tauri v2 单全屏窗口架构 + 径向轮盘）；[sbrants/wavetrace](https://github.com/sbrants/wavetrace)（Tauri 2 + `xcap` + Windows OCR）。
- **必看踩坑 Issue**：[tauri-apps/tauri#15947](https://github.com/tauri-apps/tauri/issues/15947)（Windows 10 透明黑屏合成竞争）；[tauri-apps/tauri#13070](https://github.com/tauri-apps/tauri/issues/13070)（单一大 WebView 透明穿透讨论）。