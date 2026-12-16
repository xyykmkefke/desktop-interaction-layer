/**
 * 径向菜单可复用视图（overlay）——把 svg 扇区渲染到主窗口，供快捷键呼出。
 * 复用 svg / layout.hitTest / menu-state；open/close 驱动显示，选中回调交给调用方。
 * 支持传入锚点（窗口内 CSS 坐标），菜单以指针为中心呼出并 clamp 在视口内。
 */
import { polar, sectorPaths } from "./svg";
import { hitTest, clampSvgOrigin, type Point2 } from "./layout";
import { RadialMenuController, type RadialMenuItem } from "./menu-state";

const SVG_NS = "http://www.w3.org/2000/svg";
const SIZE = 380;
const CX = SIZE / 2;
const CY = SIZE / 2;
const OUTER_R = 170;
const INNER_R = 58;
const HIT = { deadZone: INNER_R, outerRadius: OUTER_R } as const;

export interface RadialMenuView {
  element: HTMLElement;
  open(items: RadialMenuItem[], anchor?: Point2): void;
  close(): void;
  isOpen(): boolean;
}

export function createRadialMenuView(onSelect?: (item: RadialMenuItem) => void): RadialMenuView {
  const overlay = document.createElement("div");
  overlay.style.cssText =
    "position:absolute;inset:0;display:none;background:rgba(8,10,14,0.35);z-index:10;";

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${SIZE} ${SIZE}`);
  svg.style.position = "absolute";
  svg.style.width = `${SIZE}px`;
  svg.style.height = `${SIZE}px`;
  overlay.appendChild(svg);

  const menu = new RadialMenuController();
  let opened = false;

  const toSvgPoint = (ev: MouseEvent): { x: number; y: number } => {
    const rect = svg.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * SIZE,
      y: ((ev.clientY - rect.top) / rect.height) * SIZE,
    };
  };

  function open(items: RadialMenuItem[], anchor?: Point2): void {
    menu.open(items);
    svg.textContent = "";

    // 围绕指针锚定（clamp 到视口内）；无锚点则居中。
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const origin = clampSvgOrigin(
      anchor ?? { x: viewport.width / 2, y: viewport.height / 2 },
      SIZE,
      viewport,
    );
    svg.style.left = `${Math.round(origin.x)}px`;
    svg.style.top = `${Math.round(origin.y)}px`;

    const paths = sectorPaths(items.length, CX, CY, OUTER_R, { innerRadius: INNER_R, gapDeg: 2 });
    const pathEls = paths.map((d) => {
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("fill", "#2b3444");
      p.setAttribute("stroke", "#3a4658");
      svg.appendChild(p);
      return p;
    });

    const mid = (INNER_R + OUTER_R) / 2;
    items.forEach((item, i) => {
      const pos = polar(CX, CY, mid, (i * 360) / items.length);
      const t = document.createElementNS(SVG_NS, "text");
      t.setAttribute("x", String(Math.round(pos.x)));
      t.setAttribute("y", String(Math.round(pos.y)));
      t.setAttribute("fill", "#dfe5ee");
      t.setAttribute("font-size", "15");
      t.setAttribute("text-anchor", "middle");
      t.setAttribute("dominant-baseline", "middle");
      t.textContent = item.label;
      svg.appendChild(t);
    });

    const center = document.createElementNS(SVG_NS, "text");
    center.setAttribute("x", String(CX));
    center.setAttribute("y", String(CY));
    center.setAttribute("fill", "#9fb0c7");
    center.setAttribute("font-size", "13");
    center.setAttribute("text-anchor", "middle");
    center.setAttribute("dominant-baseline", "middle");
    center.textContent = "径向菜单";
    svg.appendChild(center);

    const highlight = (idx: number): void => {
      pathEls.forEach((p, i) => p.setAttribute("fill", i === idx ? "#4f6fa8" : "#2b3444"));
      center.textContent = idx >= 0 ? items[idx].label : "径向菜单";
    };

    svg.onmousemove = (ev) => {
      const p = toSvgPoint(ev);
      const idx = hitTest(p, { x: CX, y: CY }, items.length, HIT);
      menu.updateSelection(p, { x: CX, y: CY }, HIT);
      highlight(idx);
    };
    svg.onclick = (ev) => {
      const p = toSvgPoint(ev);

      menu.updateSelection(p, { x: CX, y: CY }, HIT);
      const chosen = menu.commit();
      if (chosen && onSelect) {
        onSelect(chosen);
      }
    };

    overlay.style.display = "block";
    opened = true;
  }

  function close(): void {
    overlay.style.display = "none";
    menu.close();
    opened = false;
  }

  return { element: overlay, open, close, isOpen: () => opened };
}