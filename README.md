# P2 · 面向开发者工作流的轻量桌面空间交互层

> **已封存（2026-12-18）**：本仓库不再维护、不接受功能改动；内容保留供查阅与复用。封存原因与复用提示见 [STATUS.md](STATUS.md)；解封须先在工作区 TODO.md 封存登记表登记原因。

## 定位
砍掉泛娱乐桌宠，做「不替换原生桌面、聚焦开发者与高频办公工作流」的透明空间交互与状态感知层——实时感知前台窗口布局与本地开发状态，把系统反馈、径向菜单与轻量互动融入窗口边缘。

## 归属边界
- **负责**：透明穿透（防黑屏）、事件驱动窗口几何感知、开发者状态联动（剪贴板 / 音频 / 构建退出码）、径向空间菜单、常驻托盘打包。
- **不负责**：泛娱乐宠物动作 / 换装系统。
- **下游**：其 Tauri 透明穿透外壳被 **P3** 复用为运行底座。
- **独立**：不依赖 P1、P3。

## 技术栈
- **Rust**（stable）+ **Tauri 2**：原生外壳、透明穿透窗口、事件与系统状态感知。
- **Vite 5** + **TypeScript 5**：前端构建与页面逻辑。
- **Vitest**：前端单元测试。

## 前置依赖
在本机开工前，请确保已具备：

- **Rust stable**（通过 [rustup](https://rustup.rs/) 安装，`rustc --version` 可验证）。
- **Node.js 18+** 与随附的 npm（`node --version` 可验证）。
- **各平台 Tauri 系统依赖**（详见 [Tauri 2 prerequisites](https://tauri.app/start/prerequisites/)）：
  - **Windows**：Microsoft C++ 生成工具（MSVC）+ WebView2（Win11 自带）。
  - **macOS**：Xcode Command Line Tools（`xcode-select --install`）。
  - **Linux**：`libwebkit2gtk-4.1-dev`、`build-essential`、`libssl-dev`、`libayatana-appindicator3-dev`、`librsvg2-dev` 等（完整列表见 CI 配置）。

## 快速开始
```bash
npm install
npm run tauri:dev
```
第一条命令安装前端依赖，第二条命令启动 Vite 开发服务器并拉起 Tauri 透明窗口（`npm run dev` 可单独只跑前端）。

## 脚本表
| 脚本 | 说明 |
|---|---|
| `npm run dev` | 启动 Vite 开发服务器（端口 1420） |
| `npm run build` | 构建前端到 `dist/` |
| `npm run preview` | 预览前端构建产物 |
| `npm run typecheck` | TypeScript 类型检查（`tsc --noEmit`） |
| `npm test` | 运行 Vitest 单元测试 |
| `npm run tauri` | 透传 Tauri CLI |
| `npm run tauri:dev` | 开发模式启动 Tauri 应用 |
| `npm run tauri:build` | 构建可分发安装包 |

## 目录结构
| 路径 | 用途 |
|---|---|
| `docs/spec.md` | 完整技术规格、模块难点、里程碑、验收标准、参考基座 |
| `src/` | 前端源码（`main.ts` 入口） |
| `src-tauri/` | Rust / Tauri 2 工程（`Cargo.toml`、`src/lib.rs`、`src/main.rs`、`tauri.conf.json`、`capabilities/`） |
| `tests/` | 前端单元测试（Vitest） |
| `assets/` | 图标 / 托盘资源等 |
| `.github/workflows/ci.yml` | GitHub Actions 持续集成流水线 |

技术细节见 [`docs/spec.md`](docs/spec.md)。

## 许可
本项目基于 [MIT License](LICENSE) 开源，Copyright (c) 2026 xyykmkefke。