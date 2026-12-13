import { PointerController } from "./pointer/controller";
import type { HitBox } from "./pointer/hit-test";
import type { WindowGeometry } from "./geometry/attach";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("缺少 #app 容器");
}
app.style.position = "relative";

// spike 压力模式开关：URL 加 ?stress=1（30Hz 高频穿透翻转）或 ?stress=2（叠加 hide/show）。
const stressMode = Number(new URLSearchParams(window.location.search).get("stress") ?? "0");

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

const controller = new PointerController({
  getHitBoxes: () => [currentHitBox()],
  hysteresis: 2,
  applyIgnoreCursorEvents: (ignore) => applyingIgnore(ignore),
  isForcedInteractive: () => dragging,
  onToggle: (mode) => {
    badge.textContent = `状态：${mode === "interactive" ? "交互" : "穿透"} · 翻转 ${controller.toggleCount} 次`;
  },
});

// 拖拽：拖拽期间强制保持交互态，避免穿透把指针甩丢。
let dragging = false;
let offsetX = 0;
let offsetY = 0;

box.addEventListener("pointerdown", (event) => {
  dragging = true;
  const rect = box.getBoundingClientRect();
  offsetX = event.clientX - rect.left;
  offsetY = event.clientY - rect.top;
  box.setPointerCapture(event.pointerId);
});

box.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  const appRect = app.getBoundingClientRect();
  box.style.left = `${event.clientX - appRect.left - offsetX}px`;
  box.style.top = `${event.clientY - appRect.top - offsetY}px`;
});

function endDrag(event: PointerEvent) {
  dragging = false;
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

  // spike 压力模式：绕过状态机，主动高频制造穿透翻转，放大 DWM 合成竞争以复现黑屏。
  if (stressMode >= 1) {
    let ignore = true;
    let toggles = 0;
    window.setInterval(() => {
      ignore = !ignore;
      toggles += 1;
      void win.setIgnoreCursorEvents(ignore);
      badge.textContent = `压力模式 stress=${stressMode} · toggle ${toggles}`;
    }, 33);
    if (stressMode >= 2) {
      window.setInterval(() => {
        void (async () => {
          await win.hide();
          await new Promise((resolve) => setTimeout(resolve, 300));
          await win.show();
        })();
      }, 3000);
    }
    return;
  }

  await listen<[number, number]>("cursor-pos", (event) => {
    const [x, y] = event.payload;
    controller.update({ x, y }, window.devicePixelRatio);
  });
  await listen<WindowGeometry>("active-window", (event) => {
    const geometry = event.payload;
    const label = geometry.title || geometry.exe || "—";
    windowBadge.textContent = `活动窗口：${label}`;
  });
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