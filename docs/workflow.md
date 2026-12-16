# P2 开发流程手册 · desktop-interaction-layer

> 面向 AI 与人类协作者的工程流程手册：**参考矩阵 → 模块边界 → 里程碑流程 → 验收 → 风险**。
> `docs/spec.md` 回答「做什么」，本文回答「按什么顺序做、怎么验证、什么算完成」。

---

## 0. 一页速览

| 项 | 内容 |
|---|---|
| 定位 | 不替换原生桌面、面向开发者工作流的透明空间交互与状态感知层 |
| 验收线 | 静息 CPU < 1.5%、内存 < 80MB、拖拽跟随 < 16ms、穿透零误触且无合成黑屏 |
| 技术栈 | Rust + Tauri 2（≥2.12）+ Vite 5 + TypeScript 5；Windows Win32 优先 |
| 三段里程碑 | M1 穿透防黑屏 → M2 窗口几何感知 → M3 工作流联动 + 径向菜单 |

阶段放行（Gate）——上一段未过闸，不进入下一段：

| Gate | 必须产出 | 通过判据 |
|---|---|---|
| G0 工程健全 | 版本锁定、三 job CI、`npm test`/`typecheck`/`build` 绿 | 本地四件套全绿且 Windows CI 编译通过 |
| G1（M1） | 穿透状态机 + soak 数据 | ≥2h 连续运行无黑屏，toggle 计数可复现 |
| G2（M2） | 窗口事件流 + 跟随 | 拖拽跟随 < 16ms，事件自过滤无递归 |
| G3（M3） | 联动 + 径向菜单 + 托盘 | CPU/内存达标，可打包常驻 |

---

## 1. 参考矩阵（详细理解所有参考）

> 本表是「读参考 → 落到哪个模块 → 采纳到什么程度」的映射，避免重复翻查。

| 参考 | 类型 | 关键结论 / 借鉴点 | 落点 | 采纳度 |
|---|---|---|---|---|
| tauri#15947 | issue(open) | 黑屏根因：tao 的 BlurBehind 空 region hack + `set_ignore_cursor_events` 切 `WS_EX_LAYERED` 触发 DWM 合成树重建竞争 | M1 | 风险依据（不提供代码） |
| tauri#15410 | PR(merged 2.12) | 新增 `no_redirection_bitmap`，绕开 BlurBehind 路径；确认修「启动白边」，对黑屏属**原理缓解、未实测** | M1 配置 | 采纳（叠加去抖，非替代） |
| tauri#13070 | issue(dup) | 单大 WebView 穿透 workaround 范式：全局光标 → 前端 hitbox → 仅在状态变化时切穿透 | M1 | 采纳为骨架 |
| Xinyu-Li-123/tauri-clickthrough-demo | repo | `rdev` 取物理坐标、按 `devicePixelRatio` 缩放、拖拽期间冻结穿透 | M1 | 参考实现（改用 30Hz 轮询，不绑 rdev） |
| Mintu | repo | 30Hz 光标轮询、单 WebView、idle CPU < 1% | M1 参数 | 参数与架构借鉴 |
| komorebi | repo | `subscribe-pipe` 事件 JSON：`{type,hwnd,title,exe,class,rect}`、订阅式推送 | M2 schema | 借 schema（不引依赖/许可证禁商用） |
| active-win-pos-rs | crate | 仅 `get_active_window()` 单次查询，无事件流 | M2 降级 | 有限采纳（非 Windows 1Hz 轮询） |
| kando | repo | pie / marking 菜单、以指针为圆心、子菜单悬浮展开 | M3 | 借交互模型（Electron 栈不借） |
| convai-desktop-pet | repo | Tauri v2 单全屏窗口 + 径向轮盘同构架构 | M1/M3 | 架构参考（未逐行审代码） |
| dux-shell | repo | 模块化桌面 shell 分层思路 | M2 | 低优先，远景参考 |
| karinushka/paneru、OmniNull/OmniWM | repo | 窗口几何矩阵管理 | M2 | 思路参考 |
| piny4man/tablero | repo | Rust + Wayland layer-shell | M2(Linux) | 未来平台预留 |
| RobbyV2/dxgi-capture-rs | repo | DXGI 屏幕捕获 | — | 不采纳（无直接需求） |
| sbrants/wavetrace | repo | Tauri2 + xcap + Windows OCR | — | 不采纳（目标不符） |

**已内化的三条铁律**
1. 全工程唯一允许调用 `setIgnoreCursorEvents` 的地方是 `src/pointer/controller.ts` 的翻转分支。
2. 后端只提供坐标，不参与命中判定——命中与状态机在前端（便于单测与逻辑复用给 P3）。
3. Windows 专属代码一律 `#[cfg(windows)]` 隔离，保证 Linux CI 的 `cargo check` 不被 Win32 打挂。

---

## 2. 架构与模块边界

```
前端 (TypeScript / Vite)
├─ src/pointer/hit-test.ts   纯函数：AABB 命中、物理→CSS 换算
├─ src/pointer/controller.ts 状态机：滞回 + 强制交互 + 翻转计数（唯一穿透调用点）
├─ src/main.ts               装配：碰撞盒、拖拽、Tauri 事件桥 / 浏览器降级
└─ tests/pointer.test.ts     16 例单测

Rust (Tauri 2)
├─ src-tauri/src/lib.rs      仅 setup 装配
├─ src-tauri/src/pointer.rs  #[cfg(windows)] 30Hz 全局光标轮询 → emit("cursor-pos")
└─ (M2) window_events.rs     #[cfg(windows)] SetWinEventHook 事件线程
```

依赖方向单向：`main → controller → hit-test`；Rust 不 import 前端，前端不 import Rust 源码（仅通过 `@tauri-apps/api` 事件与命令）。

---

## 3. 通用开发流程（每次改动都走）

1. **环境**：Node 18+；Rust stable + 平台 Tauri 依赖。本机若缺 Rust，一律以 CI `cargo check` 兜底并在 PR 标注「Rust 未本地验证」。
2. **版本锁定**：`tauri` 最低 2.12；首次能在有 Rust 的机器构建后，将 `src-tauri/Cargo.lock` 一并提交，保证可复现。
3. **本地四件套**：`npm run typecheck` → `npm test` → `npm run build` →（有 Rust 时）`cargo check --manifest-path src-tauri/Cargo.toml`。
4. **CI 三道门**：frontend（typecheck/test/build）、rust-linux（cfg 隔离正确性）、rust-windows（真实 Win32 编译）。
5. **设备验证**：触及穿透/窗口事件的改动，必须在 Windows 实机跑 soak（见 §4.4）。
6. **提交**：Conventional Commits；一 PR 一主题；`CHANGELOG.md` 同步。

---

## 4. M1 流程 · 穿透与防黑屏

### 4.1 状态机

```
            ┌───────── 光标进入碰撞盒 ─────────┐
 [passthrough 穿透/ignore=true]        [interactive 交互/ignore=false]
            └───────── 光标离开滞回带 ─────────┘
                        ↑ 拖拽 / 径向菜单展开 → 强制 interactive，锁定不翻转
```

### 4.2 参数

| 参数 | 值 | 依据 |
|---|---|---|
| 轮询频率 | 30Hz（33ms） | Mintu 实证 <1% CPU |
| 边界滞回 | 2px | 防边界抖动反复翻转 |
| 坐标口径 | 物理像素 ÷ devicePixelRatio | clickthrough-demo |
| 初次状态 | passthrough（先 `setIgnoreCursorEvents(true)`） | 避免启动即挡住桌面 |

### 4.3 实现步骤
1. `hit-test.ts` 命中与换算（已完成，纯函数）。
2. `controller.ts` 状态机，仅在 `nextIgnore !== lastIgnore` 时调用 apply（已完成）。
3. Rust `pointer.rs` 30Hz 轮询 emit 坐标（已完成，待 Windows 编译验证）。
4. `main.ts` 装配 + 初始穿透（已完成）。
5. `noRedirectionBitmap: true` + `core:window:allow-set-ignore-cursor-events`（已完成）。

### 4.4 Soak 验收（必须）
- 运行 ≥ 2h；脚本/人肉反复穿越碰撞盒边界 ≥ 1000 次。
- 观察 `toggleCount` 与黑屏次数；任一黑屏即判 fail，回退方向：先确认 `noRedirectionBitmap` 生效，再排查是否仍有高频翻转。
- 记录静息 CPU（任务管理器 5 分钟均值）与内存峰值。

---

## 5. M2 流程 · 窗口几何感知

> 实现状态（v0.3.0 骨架）：`window_events.rs` 已落地 `SetWinEventHook` 前台/位置事件 + 120ms 去抖 + `WINEVENT_SKIPOWNPROCESS` 自过滤 + komorebi 式 schema；前端 `src/geometry/attach.ts` 提供 CSS 换算与顶栏吸附。exe/class/monitor 采集与事件类型细分标注为「待 Windows 实机验证」。

1. `#[cfg(windows)] window_events.rs`：独立线程 + `SetWinEventHook(EVENT_OBJECT_LOCATIONCHANGE | EVENT_SYSTEM_FOREGROUND)`，必须带消息循环（Win32 hook 不能挂 async runtime）。
2. 事件去抖合并（拖窗期 LOCATIONCHANGE 高频，合并至 ~60–100Hz 上限）。
3. 输出对齐 komorebi schema：`{type, hwnd, title, exe, class, rect}`，附 `monitor_id`。
4. **自过滤**：排除本进程 HWND，避免自身移动触发递归。
5. 高 DPI：rect 用物理像素，前端除以 `devicePixelRatio`。
6. 降级：非 Windows 用 `active-win-pos-rs` 1Hz 轮询。
7. 验收：拖拽跟随 < 16ms、无递归、多屏正确。

---

## 6. M3 流程 · 工作流联动 + 径向菜单

> 实现状态（v0.4.0）：径向菜单逻辑层 + 可视化 demo + 联动触发器 + 交互仲裁（咬合 M1）已完成并单测（全量 86 例）；Rust 插件（global-shortcut / clipboard-manager）已在 Builder 注册、CI 编译通过。待：主窗口集成菜单 UI、前端接快捷键、托盘（tray-icon + 图标）。

1. 径向菜单渲染进同一 WebView；呼出=强制 interactive，关闭回落——**复用 M1 状态机，禁止新开窗口**。
2. 全局快捷键 `tauri-plugin-global-shortcut`；剪贴板 `tauri-plugin-clipboard-manager`。
3. 构建退出码钩子：命名管道优先于 socket（Windows 原生、komorebi 同类验证）。
4. 音频频谱：Windows WASAPI loopback。
5. 托盘常驻；关闭主窗即隐藏而非最小化（规避 #15947 的 minimize 触发路径）。

---

## 7. 验收与度量（DoD）

| 指标 | 目标 | 测量方式 |
|---|---|---|
| 静息 CPU | < 1.5% | 任务管理器 5 分钟均值 |
| 内存 | < 80MB | 峰值 RSS |
| 跟随延迟 | < 16ms | M2 后埋点时间戳差 |
| 穿透误触 | 0 | 碰撞盒外点击不拦截 |
| 合成黑屏 | 0（soak ≥2h） | 人工观察 + toggle 计数关联 |

---

## 8. 风险登记册

| 风险 | 等级 | 缓解 |
|---|---|---|
| 黑屏未真正消除（仅原理缓解） | 高 | soak 强验证 + `noRedirectionBitmap` + 去抖 + hide-to-tray |
| 本机无 Rust，Rust 侧盲写 | 高 | CI Windows job 真编；本地改动标注「待验证」 |
| Windows-only 代码打挂 Linux CI | 中 | 全部 `#[cfg(windows)]` 隔离 |
| 大 WebView 内存超 80MB | 中 | 单 WebView、按需渲染、避免冗余 DOM |
| 跨平台事件能力差异 | 中 | 首版 Windows 优先，其余降级声明 |

---

## 9. 待验证点（无 cargo 盲区清单）

- [ ] `windows-sys 0.59` 的 `GetCursorPos` / `POINT` 路径与 feature 名是否与真实 crate 一致（待 Windows `cargo check`）。
- [ ] `tauri 2.12+` 的 `noRedirectionBitmap` 配置键与 schema 是否被当前版本接受。
- [ ] `core:window:allow-set-ignore-cursor-events` 权限标识在所用 Tauri 版本的确切名称。
- [ ] `#[cfg(windows)]` 的 `pointer::spawn_cursor_poller(app.handle().clone())` 在 setup 闭包中的所有权与泛型是否编译通过。