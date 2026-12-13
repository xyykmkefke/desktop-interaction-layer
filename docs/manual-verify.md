# P2 手动验证 Runbook（真机 GUI）

> 在**有 Rust + VS C++ Build Tools + WebView2 的 Windows 真机**上执行。
> 本机无 Rust，编译由 GitHub Actions 保证；但下列用例的「实际运行行为」必须在真机 `tauri dev` 下人工核验。
> 前置：`npm install` → `npm run tauri:dev`（首次 cargo build 约 10+ 分钟）。

## 前置（一次性）

```powershell
git fetch origin && git checkout main && git pull
npm install
# 净化（可选，跑黑屏 soak 时必做）：scripts/prepare-soak.ps1 -Apply
npm run tauri:dev
```

## 用例清单

| # | 功能 | 操作 | 通过判据 |
|---|---|---|---|
| V1 | 穿透 | 鼠标在方块外点击桌面/其他应用；再点方块内 | 方块外点击落到下层应用；方块内点击被本窗口接收；右下 badge「翻转」计数随之变化 |
| V2 | 拖拽+穿透保持 | 按住方块拖动到新位置，移动中指针短暂离开方块 | 方块平滑跟随；拖拽期间不丢指针（arbiter 锁定 interactive） |
| V3 | 全局快捷键 | 任意应用中按 `Ctrl+Shift+Space`，再按一次 / Esc | 首次呼出径向菜单；再按或 Esc 关闭 |
| V4 | 托盘 | 看系统托盘图标；右键菜单；点「显示窗口」「呼出径向菜单」「退出」 | 显示自定义图标；三项菜单可用；「呼出」弹出菜单；「退出」退出进程 |
| V5 | 剪贴板信号 | 复制一个 URL（如 `https://example.com`），等 ~2s | 径向菜单自动弹出，「打开链接 / 加入待读」置顶于基础项之前 |
| V6 | 构建事件 | 应用内 devtools 执行 `await window.__TAURI__.core.invoke('report_build_result',{exitCode:1})` | 菜单自动弹出，「重试构建 / 查看构建错误」置顶 |
| V7 | 窗口跟随（M2） | 切换/移动其他前台窗口 | 左下「活动窗口：」随前台窗口标题更新；拖动目标窗口时无递归抖动 |
| V8 | 黑屏 soak | 见 `docs/spike-black-screen.md`（G0/G2/G3 + `scripts/soak.ps1`） | 判定级：≥8h 无黑屏；详见 spike 文档 |

## 失败记录

- 截图（`scripts/soak.ps1` 会自动存 `soak-out/`）；记录 badge 翻转数、活动窗口名、复现步骤。
- Rust 崩溃：`%LOCALAPPDATA%` 崩溃转储 + `Microsoft-Windows-Dwm-Core` 事件日志。

## 已知限制（当前骨架）

- 剪贴板为 **2s 轮询**（非系统级监听）；复制后最多 2s 才触发。
- 音频信号未接（`audioPlaying` 恒 false，不产生音频类建议）。
- 托盘图标为**程序化占位**（`scripts/gen-tray-icon.ps1` 生成 `icons/tray.png`），非最终设计稿。
- 构建事件需手动/脚本触发 `report_build_result`，暂无自动构建钩子调用方。