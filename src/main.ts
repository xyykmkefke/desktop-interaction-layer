import { PointerController } from "./pointer/controller";
import type { HitBox } from "./pointer/hit-test";
import type { WindowGeometry } from "./geometry/attach";
import { InteractionArbiter } from "./interaction/arbiter";
import { createRadialMenuView } from "./radial/menu-view";
import type { RadialMenuItem } from "./radial/menu-state";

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

let applyingIgnore: (ignore: boolean) => void = () => {};
const arbiter = new InteractionArbiter();

const controller = new PointerController({
  getHitBoxes: () => [currentHitBox()],
  hysteresis: 2,
  applyIgnoreCursorEvents: (ignore) => applyingIgnore(ignore),
  isForcedInteractive: () => arbiter.forced,
  onToggle: (mode) => {
    badge.textContent = `状态：${mode === "interactive" ? "交互" : "穿透"} · 翻转 ${controller.toggleCount} 次`;
  },
});

// 径向菜单：快捷键呼出的 overlay，展开时经 arbiter 强制交互（咬合 M1）。
const MENU_ITEMS: RadialMenuItem[] = ["复制", "粘贴", "终端", "构建", "截图", "设置"].map(
  (label, i) => ({ id: `item-${i}`, label }),
);
const menuView = createRadialMenuView((item) => {
  badge.textContent = `已选：${item.label}`;
  closeMenu();
});
app.appendChild(menuView.element);

function openMenu(): void {
  menuView.open(MENU_ITEMS);
  arbiter.hold("radial-menu");
}
function closeMenu(): void {
  menuView.close();
  arbiter.release("radial-menu");
}
function toggleMenu(): void {
  if (menuView.isOpen()) {
    closeMenu();
  } else {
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

// 拖拽：通过 arbiter 申请强制交互，避免穿透把指针甩丢。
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
  applyingIgnore = (ignore) => {
    void win.setIgnoreCursorEvents(ignore);
  };
  // 初始化为全穿透，随后由状态机按命中结果切换。
  await win.setIgnoreCursorEvents(true);
  await listen<[number, number]>("cursor-pos", (event) => {
    const [x, y] = event.payload;
    controller.update({ x, y }, window.devicePixelRatio);
  });
  await listen<WindowGeometry>("active-window", (event) => {
    const geometry = event.payload;
    const label = geometry.title || geometry.exe || "—";
    windowBadge.textContent = `活动窗口：${label}`;
  });
  // 全局快捷键：Ctrl/Cmd+Shift+Space 呼出径向菜单。
  try {
    const { register } = await import("@tauri-apps/plugin-global-shortcut");
    await register("CommandOrControl+Shift+Space", () => {
      toggleMenu();
    });
  } catch (err) {
    console.warn("global-shortcut 注册失败：", err);
  }
}

if ("__TAURI_INTERNALS__" in window) {
  void initTauri();
} else {
  // 浏览器预览：用 mousemove 驱动状态机，不实际切换穿透。
  window.addEventListener("mousemove", (event) => {
    controller.update(
      { x: event.clientX * window.devicePixelRatio, y: event.clientY * window.devicePixelRatio },
      window.devicePixelRatio,
    );
  });
  badge.textContent = "浏览器预览（未启用真实穿透）";
}

// 径向菜单可视化演示（?menu=1）：无头/普通浏览器打开即渲染扇区。
if (new URLSearchParams(window.location.search).get("menu") === "1") {
  void import("./radial/demo").then((m) => m.mount(app));
}