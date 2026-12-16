import { PointerController } from "./pointer/controller";
import type { HitBox } from "./pointer/hit-test";
import { topBarAnchor, isValidGeometry, type WindowGeometry } from "./geometry/attach";
import { InteractionArbiter } from "./interaction/arbiter";
import { createRadialMenuView } from "./radial/menu-view";
import type { RadialMenuItem } from "./radial/menu-state";
import { buildMenuItems, classifyClipboard } from "./workflow/classify";
import { shouldProactivelyPrompt, type ContextSignals } from "./workflow/triggers";
import { executeAction, type ActionContext } from "./workflow/actions";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("缺少 #app 容器");
}
app.style.position = "relative";

// 演示交互区：一个可拖拽方块。方块之外全部穿透到底层应用。
const box = document.createElement("div");
box.textContent = "交互区";
box.style.position = "absolute";
box.style.left = "48px";
box.style.top = "48px";
box.style.width = "160px";
box.style.height = "120px";
box.style.borderRadius = "16px";
box.style.background = "rgba(64, 96, 160, 0.78)";
box.style.color = "#fff";
box.style.display = "flex";
box.style.alignItems = "center";
box.style.justifyContent = "center";
box.style.fontFamily = "system-ui, sans-serif";
box.style.fontSize = "14px";
box.style.cursor = "move";
box.style.userSelect = "none";
app.appendChild(box);

// M2 吸附条：跟随活动窗口顶栏（topBarAnchor 定位）；显示时纳入碰撞盒。
const attachBar = document.createElement("div");
attachBar.style.position = "absolute";
attachBar.style.display = "none";
attachBar.style.alignItems = "center";
attachBar.style.padding = "0 10px";
attachBar.style.borderRadius = "8px";
attachBar.style.overflow = "hidden";
attachBar.style.whiteSpace = "nowrap";
attachBar.style.textOverflow = "ellipsis";
attachBar.style.background = "rgba(40, 52, 74, 0.85)";
attachBar.style.color = "#dfe5ee";
attachBar.style.fontFamily = "system-ui, sans-serif";
attachBar.style.fontSize = "13px";
attachBar.style.pointerEvents = "none";
app.appendChild(attachBar);

const badge = document.createElement("div");
badge.textContent = "状态：穿透";
badge.style.position = "absolute";
badge.style.right = "12px";
badge.style.bottom = "12px";
badge.style.fontFamily = "system-ui, sans-serif";
badge.style.fontSize = "12px";
badge.style.color = "#c3c9d4";
badge.style.background = "rgba(24, 26, 32, 0.6)";
badge.style.padding = "4px 10px";
badge.style.borderRadius = "999px";
app.appendChild(badge);

const windowBadge = document.createElement("div");
windowBadge.textContent = "活动窗口：—";
windowBadge.style.position = "absolute";
windowBadge.style.left = "12px";
windowBadge.style.bottom = "12px";
windowBadge.style.maxWidth = "70%";
windowBadge.style.overflow = "hidden";
windowBadge.style.textOverflow = "ellipsis";
windowBadge.style.whiteSpace = "nowrap";
windowBadge.style.fontFamily = "system-ui, sans-serif";
windowBadge.style.fontSize = "12px";
windowBadge.style.color = "#c3c9d4";
windowBadge.style.background = "rgba(24, 26, 32, 0.6)";
windowBadge.style.padding = "4px 10px";
windowBadge.style.borderRadius = "999px";
app.appendChild(windowBadge);

function currentHitBox(): HitBox {
  const rect = box.getBoundingClientRect();
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

let attachRect: HitBox | null = null;
let applyingIgnore: (ignore: boolean) => void = () => {};
const arbiter = new InteractionArbiter();

const controller = new PointerController({
  getHitBoxes: () => (attachRect ? [currentHitBox(), attachRect] : [currentHitBox()]),
  hysteresis: 2,
  applyIgnoreCursorEvents: (ignore) => applyingIgnore(ignore),
  isForcedInteractive: () => arbiter.forced,
  onToggle: (mode) => {
    badge.textContent = `状态：${mode === "interactive" ? "交互" : "穿透"} · 翻转 ${controller.toggleCount} 次`;
    // 输出到控制台，供 soak / 人工从日志核对 toggle 次数（可审计）。
    console.info("[toggle]", controller.toggleCount, mode);
  },
});

// 上下文信号（剪贴板/构建/音频）→ 菜单项由 buildMenuItems 动态生成。
const signals: ContextSignals = { clipboard: "none", lastBuildExitCode: null, audioPlaying: false };
let lastClipboardText = "";

// Tauri opener（真实系统打开）；浏览器环境回退 window.open。
let openerOpenUrl: ((url: string) => Promise<void>) | null = null;
let openerOpenPath: ((path: string) => Promise<void>) | null = null;

const actionCtx: ActionContext = {
  openUrl: (url) => {
    if (openerOpenUrl) {
      void openerOpenUrl(url).catch(() => {
        badge.textContent = `打开失败：${url}`;
      });
      return;
    }
    try {
      window.open(url, "_blank", "noopener");
    } catch {
      badge.textContent = `打开失败：${url}`;
    }
  },
  openPath: (path) => {
    if (openerOpenPath) {
      void openerOpenPath(path).catch(() => {
        badge.textContent = `打开失败：${path}`;
      });
      return;
    }
    badge.textContent = `打开：${path}`;
  },
  writeText: (text) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      void navigator.clipboard.writeText(text);
    } else {
      badge.textContent = `复制：${text.slice(0, 20)}`;
    }
  },
  runBuild: () => {
    badge.textContent = "已触发构建（需接构建钩子）";
  },
  notify: (message) => {
    badge.textContent = message;
  },
};

const MENU_ITEMS: RadialMenuItem[] = [
  { id: "copy", label: "复制" },
  { id: "paste", label: "粘贴" },
  { id: "terminal", label: "终端" },
  { id: "build", label: "构建" },
  { id: "screenshot", label: "截图" },
  { id: "settings", label: "设置" },
];

const menuView = createRadialMenuView((item) => {
  executeAction(item.id, actionCtx, { clipboardText: lastClipboardText });
  closeMenu();
});
app.appendChild(menuView.element);

let lastCursorCss = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

function openMenu(anchor?: { x: number; y: number }): void {
  menuView.open(buildMenuItems(signals, MENU_ITEMS), anchor ?? lastCursorCss);
  arbiter.hold("radial-menu");
}
function closeMenu(): void {
  menuView.close();
  arbiter.release("radial-menu");
  controller.refresh(); // 释放强制交互后立即按当前光标重算，避免静止时滞留 interactive
}
function toggleMenu(): void {
  if (menuView.isOpen()) {
    closeMenu();
  } else {
    openMenu();
  }
}

/** 信号变化：菜单开着则刷新项；显著变化则主动弹出。 */
function applySignals(prev: ContextSignals): void {
  if (menuView.isOpen()) {
    menuView.open(buildMenuItems(signals, MENU_ITEMS));
  }
  const decision = shouldProactivelyPrompt(prev, signals);
  if (decision.prompt && !menuView.isOpen()) {
    openMenu();
  }
}

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuView.isOpen()) {
    closeMenu();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && (event.code === "Space" || event.key === " ")) {
    event.preventDefault();
    toggleMenu();
  }
});

// 拖拽：通过 arbiter 申请强制交互。
let offsetX = 0;
let offsetY = 0;

box.addEventListener("pointerdown", (event) => {
  arbiter.hold("drag");
  const rect = box.getBoundingClientRect();
  offsetX = event.clientX - rect.left;
  offsetY = event.clientY - rect.top;
  box.setPointerCapture(event.pointerId);
});

box.addEventListener("pointermove", (event) => {
  if (!arbiter.isHeld("drag")) return;
  const appRect = app.getBoundingClientRect();
  box.style.left = `${event.clientX - appRect.left - offsetX}px`;
  box.style.top = `${event.clientY - appRect.top - offsetY}px`;
});

function endDrag(event: PointerEvent) {
  arbiter.release("drag");
  controller.refresh(); // 拖拽结束立即重算，鼠标静止也能回落穿透
  if (box.hasPointerCapture(event.pointerId)) {
    box.releasePointerCapture(event.pointerId);
  }
}
box.addEventListener("pointerup", endDrag);
box.addEventListener("pointercancel", endDrag);

async function initTauri(): Promise<void> {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const { listen } = await import("@tauri-apps/api/event");
  const win = getCurrentWindow();
  // 窗口在屏幕上的物理原点：命中与吸附换算都要减去它，否则多屏 / 非 (0,0) 会整体偏移。
  let winPos = { x: 0, y: 0 };
  const refreshWinPos = async () => {
    try {
      const p = await win.outerPosition();
      winPos = { x: p.x, y: p.y };
    } catch {
      /* 忽略 */
    }
  };
  applyingIgnore = (ignore) => {
    void win.setIgnoreCursorEvents(ignore);
  };
  await win.setIgnoreCursorEvents(true);
  await refreshWinPos();
  window.setInterval(() => void refreshWinPos(), 250);
  await listen<[number, number]>("cursor-pos", (event) => {
    const [x, y] = event.payload;
    const dpr = window.devicePixelRatio || 1;
    // 记录窗口内 CSS 坐标，供径向菜单以指针为锚点呼出。
    lastCursorCss = { x: (x - winPos.x) / dpr, y: (y - winPos.y) / dpr };
    // 全局物理坐标 → 窗口内物理坐标（减去窗口原点）
    controller.update({ x: x - winPos.x, y: y - winPos.y }, dpr);
  });
  await listen<WindowGeometry>("active-window", (event) => {
    const geometry = event.payload;
    const label = geometry.title || geometry.exe || "—";
    windowBadge.textContent = `活动窗口：${label}`;
    // 屏幕物理坐标 → 本窗口内物理坐标（减窗口原点），使吸附条在多屏下也贴合。
    const local: WindowGeometry = {
      ...geometry,
      left: geometry.left - winPos.x,
      right: geometry.right - winPos.x,
      top: geometry.top - winPos.y,
      bottom: geometry.bottom - winPos.y,
    };
    if (isValidGeometry(local)) {
      const rect = topBarAnchor(local, window.devicePixelRatio, { height: 28, inset: 6, gap: 0 });
      attachBar.style.display = "flex";
      attachBar.style.left = `${rect.x}px`;
      attachBar.style.top = `${rect.y}px`;
      attachBar.style.width = `${rect.width}px`;
      attachBar.style.height = `${rect.height}px`;
      attachBar.textContent = `▸ ${label}`;
      attachRect = rect;
    } else {
      attachBar.style.display = "none";
      attachRect = null;
    }
  });
  // opener：真实系统打开（URL / 文件）。
  try {
    const opener = await import("@tauri-apps/plugin-opener");
    openerOpenUrl = (u) => opener.openUrl(u);
    openerOpenPath = (p) => opener.openPath(p);
  } catch (err) {
    console.warn("opener 不可用：", err);
  }
  // 全局快捷键：Ctrl/Cmd+Shift+Space 呼出径向菜单。
  try {
    const { register } = await import("@tauri-apps/plugin-global-shortcut");
    await register("CommandOrControl+Shift+Space", () => {
      toggleMenu();
    });
  } catch (err) {
    console.warn("global-shortcut 注册失败：", err);
  }
  // 剪贴板轮询：2s 分类一次。
  try {
    const { readText } = await import("@tauri-apps/plugin-clipboard-manager");
    window.setInterval(async () => {
      try {
        const text = await readText();
        lastClipboardText = text ?? "";
        const prev = { ...signals };
        signals.clipboard = classifyClipboard(text ?? "");
        applySignals(prev);
      } catch {
        // 忽略：剪贴板为空/图片或读取受限
      }
    }, 2000);
  } catch (err) {
    console.warn("clipboard 轮询不可用：", err);
  }
  // 构建结果（Rust command report_build_result 转发）。
  await listen<number>("build-result", (event) => {
    const prev = { ...signals };
    signals.lastBuildExitCode = event.payload;
    applySignals(prev);
  });
  // 托盘「呼出径向菜单」。
  await listen("tray-open-menu", () => {
    if (!menuView.isOpen()) {
      openMenu();
    }
  });
}

if ("__TAURI_INTERNALS__" in window) {
  void initTauri();
} else {
  window.addEventListener("mousemove", (event) => {
    lastCursorCss = { x: event.clientX, y: event.clientY };
    controller.update(
      { x: event.clientX * window.devicePixelRatio, y: event.clientY * window.devicePixelRatio },
      window.devicePixelRatio,
    );
  });
  badge.textContent = "浏览器预览（未启用真实穿透）";
}

// 径向菜单可视化演示（?menu=1）。
if (new URLSearchParams(window.location.search).get("menu") === "1") {
  void import("./radial/demo").then((m) => m.mount(app));
}