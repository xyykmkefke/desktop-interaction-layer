import { describe, it, expect } from "vitest";
import { sectorCenterAngle, layoutItems, hitTest, clampSvgOrigin } from "../src/radial/layout";
import { RadialMenuController, type RadialMenuItem } from "../src/radial/menu-state";

const CENTER = { x: 200, y: 200 };

describe("sectorCenterAngle", () => {
  it("第 0 项在正上方，按 N 均分", () => {
    expect(sectorCenterAngle(0, 4)).toBe(0);
    expect(sectorCenterAngle(1, 4)).toBe(90);
    expect(sectorCenterAngle(3, 4)).toBe(270);
    expect(sectorCenterAngle(2, 6)).toBe(120);
  });
});

describe("layoutItems", () => {
  it("N=4 的图标锚点落在上/右/下/左", () => {
    const items = layoutItems(4, CENTER, 100);
    expect(items).toHaveLength(4);
    expect(items[0]).toMatchObject({ angleDeg: 0 });
    expect(Math.round(items[0].x)).toBe(200);
    expect(Math.round(items[0].y)).toBe(100);
    expect(Math.round(items[1].x)).toBe(300);
    expect(Math.round(items[1].y)).toBe(200);
    expect(Math.round(items[2].x)).toBe(200);
    expect(Math.round(items[2].y)).toBe(300);
    expect(Math.round(items[3].x)).toBe(100);
    expect(Math.round(items[3].y)).toBe(200);
  });
});

describe("hitTest", () => {
  it("正上命中 0、正右命中 1、正下命中 2、正左命中 3（N=4）", () => {
    expect(hitTest({ x: 200, y: 100 }, CENTER, 4)).toBe(0);
    expect(hitTest({ x: 300, y: 200 }, CENTER, 4)).toBe(1);
    expect(hitTest({ x: 200, y: 300 }, CENTER, 4)).toBe(2);
    expect(hitTest({ x: 100, y: 200 }, CENTER, 4)).toBe(3);
  });

  it("死区内返回 -1", () => {
    expect(hitTest({ x: 205, y: 200 }, CENTER, 4, { deadZone: 24 })).toBe(-1);
  });

  it("超出外半径返回 -1", () => {
    expect(hitTest({ x: 200, y: -100 }, CENTER, 4, { outerRadius: 120 })).toBe(-1);
  });

  it("count<=0 返回 -1", () => {
    expect(hitTest({ x: 300, y: 200 }, CENTER, 0)).toBe(-1);
  });

  it("N=6 时 120° 方向命中第 2 项", () => {
    // 120°：x = cx + r·sin120, y = cy − r·cos120
    const r = 100;
    const rad = (120 * Math.PI) / 180;
    const p = { x: CENTER.x + r * Math.sin(rad), y: CENTER.y - r * Math.cos(rad) };
    expect(hitTest(p, CENTER, 6)).toBe(2);
  });
});

describe("RadialMenuController", () => {
  const items: RadialMenuItem[] = [
    { id: "a", label: "A" },
    { id: "b", label: "B", children: [{ id: "b1", label: "B1" }] },
  ];

  it("open 后打开且无活跃项", () => {
    const c = new RadialMenuController();
    c.open(items);
    expect(c.isOpen).toBe(true);
    expect(c.snapshot.activeIndex).toBe(-1);
  });

  it("指针指向正上命中叶子项并提交返回该项", () => {
    const c = new RadialMenuController();
    c.open(items);
    const idx = c.updateSelection({ x: 200, y: 100 }, CENTER, { deadZone: 24 });
    expect(idx).toBe(0);
    expect(c.commit()).toMatchObject({ id: "a" });
  });

  it("指向含子项的项，commit 进入子菜单并返回 null", () => {
    const c = new RadialMenuController();
    c.open(items);
    const idx = c.updateSelection({ x: 200, y: 300 }, CENTER);
    expect(idx).toBe(1);
    expect(c.commit()).toBeNull();
    expect(c.snapshot.path).toEqual(["b"]);
    expect(c.snapshot.items.map((i) => i.id)).toEqual(["b1"]);
  });

  it("死区提交返回 null", () => {
    const c = new RadialMenuController();
    c.open(items);
    c.updateSelection(CENTER, CENTER, { deadZone: 24 });
    expect(c.commit()).toBeNull();
  });

  it("close 后 isOpen=false 且 activeIndex 复位", () => {
    const c = new RadialMenuController();
    c.open(items);
    c.updateSelection({ x: 200, y: 100 }, CENTER);
    c.close();
    expect(c.isOpen).toBe(false);
    expect(c.snapshot.activeIndex).toBe(-1);
  });

  it("toggle 在开合之间切换", () => {
    const c = new RadialMenuController();
    c.toggle(items);
    expect(c.isOpen).toBe(true);
    c.toggle(items);
    expect(c.isOpen).toBe(false);
  });
});
describe("clampSvgOrigin 指针锚定", () => {
  const SIZE = 380;
  const viewport = { width: 1000, height: 800 };

  it("锚点在中央时以其为中心", () => {
    expect(clampSvgOrigin({ x: 500, y: 400 }, SIZE, viewport)).toEqual({ x: 310, y: 210 });
  });

  it("锚点靠左上时贴边不越界", () => {
    expect(clampSvgOrigin({ x: 10, y: 10 }, SIZE, viewport)).toEqual({ x: 0, y: 0 });
  });

  it("锚点靠右下时贴边不越界", () => {
    expect(clampSvgOrigin({ x: 990, y: 790 }, SIZE, viewport)).toEqual({ x: 620, y: 420 });
  });
});