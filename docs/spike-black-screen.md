# P2 黑屏 Spike · 时间盒 1–3 天

> **一句话**：在 P1 阶段并行，用 3 天时间盒证伪「Tauri 2 透明置顶窗口在真实 Windows 上会合成黑屏」这一全项目最硬风险，产出 Go / No-Go 与回退栈，避免 P2/P3 沉没成本。

> **目标机（已定）**：单台净化后的 ASUS TUF F16（Win11 + RTX4060 Laptop；禁用 MuMu 虚拟显示 / 高性能 / 禁待机合盖 / 插电断网，跑前用 `scripts/prepare-soak.ps1`）。Dell Vostro 3449 已裁——其 HD5500/820M 不满足 WebGPU 硬件门槛，属不支持平台，测透明黑屏为伪需求。

---

## 1. 为什么它排第一（风险排序依据）

| 维度 | 结论 |
|---|---|
| 底座性 | P2 是 P3 的透明外壳，P3 直接继承；黑屏不解决 → P3 电影级 Live 舞台整体不成立 |
| 不可控性 | 根因在 tao 的 BlurBehind hack + DWM 合成树竞争（tauri#15947，open），非我方代码，只能实机证伪 |
| 成本不对称 | 拖到 M3 才暴露 = 沉没 P2 4 周 + P3 5 周；spike 成本仅 1–3 天 |

**注意**：`noRedirectionBitmap`（tauri≥2.12）只是原理性绕开 BlurBehind，**未经实测不等于已解**。spike 的目的正是把「原理缓解」变成「实机证据」。

---

## 2. 目标 / 非目标

**唯一目标问题**
> 在目标 Windows 版本上，Tauri 2 透明置顶窗口在【持续鼠标穿越 + 频发穿透翻转 + hide/show + minimize/restore + DPI 切换】组合下，24h 内是否出现壁纸/透明区黑屏？哪种配置能把它压到「0 次/24h 或可 1s 内自动恢复」？

**非目标**：不做窗口吸附 / 径向菜单 / VRM；不追性能指标；不做跨平台（仅 Windows）。

---

## 3. 实验矩阵（压缩到 6–8 组）

| 组 | noRedirectionBitmap | toggle 模式 | 显隐方式 | 用途 |
|---|---|---|---|---|
| G0 | on | 仅边界翻转（现状） | hide/show | **基线**（正常使用态） |
| G1 | off | 仅边界翻转 | hide/show | 验证 `noRedirectionBitmap` 是否关键 |
| G2 | on | 强制 30Hz 高频 toggle | hide/show | **压力放大**，找临界频率 |
| G3 | on | 仅边界翻转 | minimize/restore | 命中 #15947 另一触发路径 |
| G4 | on | 30Hz + hide/show 轮换 | 混合 | 最坏组合 |
| G5 | on | 仅边界翻转 | hide/show | **+WebGL 持续重绘**（贴近 P3 负载） |
| G6 | on | 仅边界翻转 | hide/show | DPI 100%↔150% 切换 |
| G7 | 视机器 | — | — | Win10 / Win11 各跑一次（若可得） |

**时长**：G0/G2/G4/G5 关键组 ≥ 8h；其余 ≥ 2h；结论组尽量拉到 24h。

---

## 4. 三天日程

| 天 | 产出 |
|---|---|
| Day 1 | 在 `spike/black-screen` 分支复现 G0/G1 基线；接入 soak 脚本与埋点；确认能稳定采集 CSV+截图 |
| Day 2 | 跑 G2/G3/G4/G5/G6 变量矩阵；记录每组黑屏次数/toggle 数/RSS/CPU |
| Day 3 | 拉长关键组；写一页结论 + Go/No-Go + 回退栈选择；15min 同步 P1 负责人 |

---

## 5. 观测与埋点

- **toggleCount**（前端 `PointerController` 已有）：黑屏与 toggle 次数的相关性是核心证据。
- **soak 脚本**（`scripts/soak.ps1`）：自动移动鼠标穿越、定时截图、采样 `WorkingSet/CPU/Responding`，输出 `metrics.csv` + 截图序列。
- **近黑检测**：截图 20×12 网格采样，`blackRatioPct` 突增即嫌疑黑屏帧（事后人工/AI 视觉复核 PNG）。
- **DWM 事件日志**：`Get-WinEvent -LogName 'Microsoft-Windows-Dwm-Core/Operational'` 抓异常。
- **进程存活**：崩溃/无响应次数。

---

## 6. Go / No-Go / Conditional 判据

| 结论 | 条件 |
|---|---|
| **GO** | 最优配置（通常 G0）24h soak 黑屏 0 次（或 ≤1 次且 1s 内自动恢复），CPU<1.5%、内存<80MB |
| **CONDITIONAL GO** | 黑屏仅在 G2/G4 高频 toggle 压力下出现，正常 G0 为 0 次 → 继续 Tauri，但把「绝不高频 toggle + 边界滞回」写成架构红线 |
| **NO-GO** | 正常 G0 配置下仍频繁黑屏且无 workaround → 触发回退栈评估，暂停 P2/P3 的 Tauri 路线 |

---

## 7. 回退栈（NO-GO 时，按代价从低到高）

1. **非透明常驻 + 呼出式全屏覆盖**（类似 Kando）：避免长驻透明窗，成本最低。
2. **分层色键透明**（WS_EX_LAYERED + colorkey 自绘），绕开 WebView 透明合成。
3. **纯 Rust 自绘透明**（wgpu/softbuffer + 自行管理 WS_EX_LAYERED），彻底绕开 tao/webview 的 BlurBehind hack。
4. **全屏不透明 + 假透明**（采样桌面背景贴图），牺牲实时性。
5. **换 Electron**（成熟 transparent+click-through，代价是体积/内存）。

---

## 8. 产出物 & 分支

- 分支 `spike/black-screen`（复用 M1 骨架，加压力模式与埋点；用完可弃，结论转正到主线）。
- `scripts/soak.ps1` 采集脚本。
- `soak-out/<时间戳>/metrics.csv` + 截图包。
- **一页结论**（填下方模板）+ Go/No-Go。

**压力模式实现（仅 spike 分支）**：`src/main.ts` 在 `?stress=1` 时，用 `setInterval(33ms)` 对 `win.setIgnoreCursorEvents()` 强制翻转，用于放大 G2/G4；正常构建不含此分支逻辑。

---

## 9. 与 P1 并行约束

- spike 独立分支、独立时间盒，**不阻塞 P1**；负责人 = P2 owner。
- 每日 15min 同步；第 3 天出结论，无论结果都回填 `docs/workflow.md` 风险登记册。

---

## 10. 结论模板（Day 3 填写）

```
Spike 结论：CONDITIONAL GO（强）
最优配置：G0 基线（noRedirectionBitmap=true；边界交替 ~0.5Hz，约 1.4 万次有效 toggle；禁锁屏/关屏/屏保）
关键证据：8h(480min) 零锁屏；95 张截图 black_max=62.1%，无 ≥90%/100% 黑屏；期间 0 蓝屏
资源：内存 4.5–30MB（无泄漏）；exe 全程 responding
设备：ASUS TUF F16（Win11+RTX4060；MuMu 虚拟显示未扩展 VirtualScreen；0x50 史 4 次但本次未复现）
局限：单机、G0 级、未跑 30Hz G2 / hide-show G4；故仅 CONDITIONAL
对 P2/P3 的影响：透明外壳路线可继续；建议择日补 G2 极限 + 干净机复验再升 GO
```
---

## 11. 现状与未闭合（交接遗留）

**已闭合**
- 方法学：锁屏/关屏误判已修（`mouse_event` 真实输入 + 禁关屏/屏保/待机 + `locked`/`winRect` 埋点）。
- G0 8h（本机 ASUS）：零锁屏、95 张截图无 ≥90% 黑屏、exe 稳定、期间 0 蓝屏 → **CONDITIONAL GO 初判**。

**未闭合（判定级缺口）**

| 缺口 | 目标时长 | 说明 |
|---|---|---|
| G2 30Hz 高频 toggle | ≥8h | 找「仅高频 toggle 才黑」的临界 |
| G4 30Hz + hide/show | ≥8h | 最坏组合 |
| G3 minimize/restore | ≥2h | #15947 另一触发路径 |
| 干净机 G0 复验 | 24h | 排除设备干扰的单次终判 |

**判定规则**
- 全部 0 黑屏 → **GO**；
- 仅极限档（G2/G4）黑 → **CONDITIONAL**（架构红线：绝不高频 toggle）；
- 基线 G0 即黑 → **NO-GO**（评估回退栈）。

**闭合条件（缺一不可）**
1. 整夜空窗（≥8h 独占、离机、断网）；
2. 独占 GUI 真机（有 Rust 工具链可 `tauri dev/build`）；
3. 升 GO 还需**干净机**（非主力、无 MuMu、无 0x50 史）——本机 ASUS 即便补完 G2/G4 也只能 CONDITIONAL。

**脚本已就绪（条件具备即可执行）**
- `scripts/prepare-soak.ps1 -Apply` 净化；`scripts/soak.ps1`(v2) 采集；`scripts/run-soak-session.ps1` + `register-soak-task.ps1` 做 OS 计划任务 8h；`scripts/analyze-soak.py` 分析。
- 启动后先验前 20min 截图有正常帧（避免再次关屏误判），再放任整夜。
---

## 12. 增强高频 8h 复核（2026-12-15 · 本机 ASUS）

- **目的**：在 G0 基线之外，用**外部真实鼠标 RandomMove ~7.9Hz**（G0 的 ~16 倍）随机穿越、反复进出左上撞块，连续压 toggle **8h**，验证「高频穿透翻转下是否黑屏」。
- **结果**（`g0-soak/20261215-001201`）：时长 **480.0min**；228,262 采样；锁屏 0 / 窗口消失 0 / 无响应 0 / 崩溃 0；内存 5.8–30.7MB（无泄漏）；95 张截图 `black_max=57.1%`、**≥90% 黑屏帧 0**、疑似黑屏 0（50–57% 系深色壁纸+终端黑窗的正常画面，非黑屏）。
- **判定**：仍 **CONDITIONAL（强）**——增强高频 8h 零黑屏进一步支撑透明外壳路线；但**非前端 `setInterval` 纯 30Hz stress**，且 G4(hide/show)、G3(minimize/restore)、干净机 24h 仍未跑，故不升 GO。
- **复跑法**：`run-soak-session.ps1` 临时改为 `-MoveIntervalSec 0.1 -RandomMove`（已还原标准 G0）；`soak.ps1` 需 `$MoveIntervalSec` 为 `[double]` 且 `Start-Sleep -Milliseconds`（已修复）。
- **工具修复**：`soak.ps1` 参数 `[int]→[double]` + sleep 毫秒化（修亚秒穿越被截断为 0 的 bug，保留）；`run-soak-session.ps1` 已还原为标识 G0（`-MoveIntervalSec 2`、无 RandomMove）。