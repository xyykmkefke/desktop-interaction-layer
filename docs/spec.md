# P2 技术规格 · 桌面空间交互层

## 1. 技术栈与参考基座
- **核心**：Rust（Tauri 2）+ 平台原生窗口/事件 API（Windows Win32 `SetWinEventHook` + UIAutomation / macOS Accessibility / Linux Hyprland / Wayland IPC）+ WebGPU / Canvas 2D 前端
- **参考思路**：`duxlabs-dev/dux-shell`、`karinushka/paneru` / `OmniNull/OmniWM`（窗口几何矩阵）；`LGUG2Z/komorebi`（DWM 事件管道）；`kando-menu/kando`（径向菜单标杆）

## 2. 核心模块与技术难点
### 模块 1：低开销精确鼠标穿透（Hit-Testing）与合成防闪烁
- 已知坑：Tauri 在 Windows 上随鼠标高频调用 `set_ignore_cursor_events()` 会触发透明合成竞争，导致偶发黑屏。
- 方案：前端维护碰撞盒（AABB / 圆形），Rust 侧做**状态变化去抖（State-Diff Debounce）**——仅当光标跨越碰撞盒边界且状态改变时才切换穿透，配合 30Hz 低频坐标校验；其余 95% 区域零延迟穿透底层应用。

### 模块 2：事件驱动的窗口几何感知矩阵
- 放弃全量轮询，订阅原生窗口事件（Win32 `EVENT_OBJECT_LOCATIONCHANGE` / 前台焦点切换回调），实时输出活跃窗口标题栏、四边坐标与层级遮挡矩形，为悬浮组件提供「顶栏吸附 / 边缘碰撞」坐标系。

### 模块 3：开发者状态触发器与空间快捷菜单
- 本地工作流联动：监听剪贴板（识别十六进制色值 / JSON / 报错堆栈）、系统音频状态（迷你频谱条吸附窗口顶栏）、本地构建/终端退出码（Socket/CLI 钩子，编译失败边缘轻提示）。
- 径向空间菜单：全局快捷键呼出围绕指针的半透明工具环，一键触发脚本、窗口分屏或切换 P3 伴侣状态。

## 3. 里程碑（4 周）
- **M1（1 周）**：Tauri 2 全屏透明置顶、无边框、状态去抖穿透验证，连续运行无黑屏闪烁。
- **M2（2–3 周）**：接入原生窗口事件钩子，活动窗口顶栏/边缘调试框与悬浮组件跟随、边缘碰撞反弹。
- **M3（4 周）**：剪贴板感知、音频频谱条、构建状态通知钩子、径向菜单，打包为常驻托盘应用。

## 4. 验收标准
后台静息 CPU **< 1.5%**、内存 **< 80MB**；窗口拖拽跟随延迟 **< 16ms**；穿透零误触、长时间使用无合成黑屏。

## 5. 关键参考链接
- LGUG2Z/komorebi、dimusic/active-win-pos-rs、sbrants/wavetrace
- kando-menu/kando、HuseynDeveloper/Mintu、AkshitIreddy/convai-desktop-pet
- **必看踩坑**：tauri-apps/tauri#15947（Win10 透明黑屏合成竞争）、#13070（大 WebView 透明穿透）

> 完整链接见根目录 `interest_projects_handbook.md` 第二章。