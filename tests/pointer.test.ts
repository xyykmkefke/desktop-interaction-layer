import { describe, it, expect, vi } from "vitest";
import { containsPoint, hitAny, physicalToCss } from "../src/pointer/hit-test";
import { PointerController } from "../src/pointer/controller";

const BOX = { x: 100, y: 100, width: 80, height: 60 };

describe("containsPoint", () => {
  it("命中内部点", () => {
    expect(containsPoint(BOX, { x: 120, y: 120 })).toBe(true);
  });

  it("左上边界点算命中", () => {
    expect(containsPoint(BOX, { x: 100, y: 100 })).toBe(true);
  });

  it("外部点不命中", () => {
    expect(containsPoint(BOX, { x: 99, y: 120 })).toBe(false);
  });

  it("padding 外扩后命中", () => {
    expect(containsPoint(BOX, { x: 97, y: 120 }, 4)).toBe(true);
  });

  it("padding 为负时向内收缩", () => {
    expect(containsPoint(BOX, { x: 101, y: 101 }, -4)).toBe(false);
  });
});

describe("hitAny", () => {
  it("任一命中即为真", () => {
    const second = { x: 0, y: 0, width: 10, height: 10 };
    expect(hitAny([second, BOX], { x: 120, y: 120 })).toBe(true);
  });

  it("全不命中为假", () => {
    expect(hitAny([BOX], { x: 0, y: 0 })).toBe(false);
  });
});

describe("physicalToCss", () => {
  it("按 dpr 缩放", () => {
    expect(physicalToCss({ x: 200, y: 100 }, 2)).toEqual({ x: 100, y: 50 });
  });

  it("dpr<=0 回退为 1", () => {
    expect(physicalToCss({ x: 200, y: 100 }, 0)).toEqual({ x: 200, y: 100 });
  });
});

describe("PointerController", () => {
  function make(over: Partial<ConstructorParameters<typeof PointerController>[0]> = {}) {
    const apply = vi.fn();
    const ctrl = new PointerController({
      getHitBoxes: () => [BOX],
      hysteresis: 4,
      applyIgnoreCursorEvents: apply,
      ...over,
    });
    return { ctrl, apply };
  }

  it("初始为穿透态，不主动调用 apply", () => {
    const { ctrl, apply } = make();
    expect(ctrl.currentMode).toBe("passthrough");
    expect(apply).not.toHaveBeenCalled();
  });

  it("光标进入碰撞盒 → 切到 interactive 并 apply(false)", () => {
    const { ctrl, apply } = make();
    const toggled = ctrl.update({ x: 120, y: 120 }, 1);
    expect(toggled).toBe(true);
    expect(ctrl.currentMode).toBe("interactive");
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenLastCalledWith(false);
  });

  it("盒内移动不触发重复切换", () => {
    const { ctrl, apply } = make();
    ctrl.update({ x: 120, y: 120 }, 1);
    ctrl.update({ x: 121, y: 121 }, 1);
    ctrl.update({ x: 122, y: 122 }, 1);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(ctrl.toggleCount).toBe(1);
  });

  it("滞回带内不翻转：离开边界 2px（< hysteresis 4）仍保持 interactive", () => {
    const { ctrl, apply } = make();
    ctrl.update({ x: 120, y: 120 }, 1); // 进入
    ctrl.update({ x: 98, y: 120 }, 1); // 左边界外 2px，仍在滞回带内
    expect(ctrl.currentMode).toBe("interactive");
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it("离开滞回带才切回 passthrough 并 apply(true)", () => {
    const { ctrl, apply } = make();
    ctrl.update({ x: 120, y: 120 }, 1); // 进入
    ctrl.update({ x: 50, y: 50 }, 1); // 远离
    expect(ctrl.currentMode).toBe("passthrough");
    expect(apply).toHaveBeenCalledTimes(2);
    expect(apply).toHaveBeenLastCalledWith(true);
  });

  it("强制交互锁定：盒外的点也保持 interactive", () => {
    const { ctrl, apply } = make({ isForcedInteractive: () => true });
    ctrl.update({ x: 0, y: 0 }, 1);
    expect(ctrl.currentMode).toBe("interactive");
    expect(apply).toHaveBeenCalledWith(false);
  });

  it("按 devicePixelRatio 正确换算物理坐标", () => {
    const { ctrl } = make();
    // 物理 (240,240) / dpr 2 = CSS (120,120)，落在盒内
    ctrl.update({ x: 240, y: 240 }, 2);
    expect(ctrl.currentMode).toBe("interactive");
  });

  it("refresh：强制交互释放后按上次坐标回落穿透", () => {
    let forced = true;
    const { ctrl, apply } = make({ isForcedInteractive: () => forced });
    ctrl.update({ x: 0, y: 0 }, 1); // 强制 → interactive（盒外但锁定）
    expect(ctrl.currentMode).toBe("interactive");

    forced = false;
    const changed = ctrl.refresh(); // 用缓存坐标 (0,0) 盒外 → 应回落穿透
    expect(changed).toBe(true);
    expect(ctrl.currentMode).toBe("passthrough");
    expect(apply).toHaveBeenLastCalledWith(true);
  });

  it("refresh：从未收到坐标时返回 false", () => {
    const { ctrl } = make();
    expect(ctrl.refresh()).toBe(false);
  });
});