/**
 * 径向菜单可视化 demo（DOM 挂载）。仅在 `?menu=1` 时被 main.ts 动态挂载。
 * 用 svg.ts 的扇区 path + layout.hitTest + menu-state 组装；指针移动高亮、点击提交。
 */
import { polar, sectorPaths } from "./svg";
import { hitTest } from "./layout";
import { RadialMenuController, type RadialMenuItem } from "./menu-state";

const SVG_NS = "http://www.w3.org/2000/svg";
const SIZE = 420;
const CX = SIZE / 2;
const CY = SIZE / 2;
const OUTER_R = 180;
const INNER_R = 64;

const HIT_OPTIONS = { deadZone: INNER_R, outerRadius: OUTER_R } as const;

export function mount(host?: HTMLElement | null): void {
  const root = host ?? document.querySelector<HTMLElement>("#app");
  if (!root) {
    throw new Error("demo.mount: 找不到容器");
  }
  root.innerHTML = "";
  root.style.position = "relative";
  root.style.width = `${SIZE}px`;
  root.style.height = `${SIZE}px`;

  const labels = ["复制", "粘贴", "终端", "构建", "截图", "设置"];
  const items: RadialMenuItem[] = labels.map((label, i) => ({ id: `item-${i}`, label }));
  const menu = new RadialMenuController();
  menu.open(items);

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${SIZE} ${SIZE}`);
  svg.style.width = "100%";
  svg.style.height = "100%";
  svg.style.display = "block";

  const paths = sectorPaths(items.length, CX, CY, OUTER_R, { innerRadius: INNER_R, gapDeg: 2 });
  const pathEls = paths.map((d, i) => {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    p.setAttribute("fill", "#2b3444");
    p.setAttribute("stroke", "#3a4658");
    p.setAttribute("stroke-width", "1");
    p.dataset.index = String(i);
    svg.appendChild(p);
    return p;
  });

  const labelEls = items.map((item, i) => {
    const angle = (i * 360) / items.length;
    const mid = (INNER_R + OUTER_R) / 2;
    const pos = polar(CX, CY, mid, angle);
    const t = document.createElementNS(SVG_NS, "text");
    t.setAttribute("x", String(Math.round(pos.x)));
    t.setAttribute("y", String(Math.round(pos.y)));
    t.setAttribute("fill", "#dfe5ee");
    t.setAttribute("font-size", "16");
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("dominant-baseline", "middle");
    t.textContent = item.label;
    svg.appendChild(t);
    return t;
  });
  void labelEls;

  const center = document.createElementNS(SVG_NS, "text");
  center.setAttribute("x", String(CX));
  center.setAttribute("y", String(CY));
  center.setAttribute("fill", "#9fb0c7");
  center.setAttribute("font-size", "14");
  center.setAttribute("text-anchor", "middle");
  center.setAttribute("dominant-baseline", "middle");
  center.textContent = "径向菜单";
  svg.appendChild(center);

  root.appendChild(svg);

  const highlight = (idx: number): void => {
    pathEls.forEach((p, i) => p.setAttribute("fill", i === idx ? "#4f6fa8" : "#2b3444"));
    center.textContent = idx >= 0 ? items[idx].label : "径向菜单";
  };

  const toSvgPoint = (ev: MouseEvent): { x: number; y: number } => {
    const rect = svg.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * SIZE,
      y: ((ev.clientY - rect.top) / rect.height) * SIZE,
    };
  };

  svg.addEventListener("mousemove", (ev) => {
    const p = toSvgPoint(ev);
    const idx = hitTest(p, { x: CX, y: CY }, items.length, HIT_OPTIONS);
    menu.updateSelection(p, { x: CX, y: CY }, HIT_OPTIONS);
    highlight(idx);
  });

  svg.addEventListener("click", (ev) => {
    const p = toSvgPoint(ev);
    const idx = hitTest(p, { x: CX, y: CY }, items.length, HIT_OPTIONS);
    menu.updateSelection(p, { x: CX, y: CY }, HIT_OPTIONS);
    const chosen = menu.commit();
    center.textContent = chosen ? `选中：${chosen.label}` : "径向菜单";
    highlight(idx);
  });
}