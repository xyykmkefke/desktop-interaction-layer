import { describe, it, expect, vi } from "vitest";
import { InteractionArbiter } from "../src/interaction/arbiter";
import { PointerController } from "../src/pointer/controller";

const BOX = { x: 100, y: 100, width: 80, height: 60 };

describe("InteractionArbiter", () => {
  it("初始不强制", () => {
    expect(new InteractionArbiter().forced).toBe(false);
  });

  it("hold 后强制，release 后解除", () => {
    const a = new InteractionArbiter();
    a.hold("drag");
    expect(a.forced).toBe(true);
    a.release("drag");
    expect(a.forced).toBe(false);
  });

  it("同一来源重复 hold 幂等", () => {
    const a = new InteractionArbiter();
    a.hold("drag");
    a.hold("drag");
    a.release("drag");
    expect(a.forced).toBe(false);
  });

  it("多来源：部分释放仍强制，全部释放才解除", () => {
    const a = new InteractionArbiter();
    a.hold("drag");
    a.hold("radial-menu");
    a.release("drag");
    expect(a.forced).toBe(true);
    expect(a.isHeld("radial-menu")).toBe(true);
    a.release("radial-menu");
    expect(a.forced).toBe(false);
  });

  it("reasons 反映当前来源集合", () => {
    const a = new InteractionArbiter();
    a.hold("drag");
    a.hold("radial-menu");
    expect(a.reasons.sort()).toEqual(["drag", "radial-menu"]);
  });
});

describe("M1 × M3 咬合：菜单展开强制交互", () => {
  it("指针在盒外，菜单 hold 即 interactive；release 回 passthrough", () => {
    const arbiter = new InteractionArbiter();
    const apply = vi.fn();
    const ctrl = new PointerController({
      getHitBoxes: () => [BOX],
      hysteresis: 2,
      applyIgnoreCursorEvents: apply,
      isForcedInteractive: () => arbiter.forced,
    });

    const outside = { x: 500, y: 500 };

    // 菜单未开：盒外 → 穿透
    ctrl.update(outside, 1);
    expect(ctrl.currentMode).toBe("passthrough");

    // 菜单展开：即使盒外也强制交互
    arbiter.hold("radial-menu");
    ctrl.update(outside, 1);
    expect(ctrl.currentMode).toBe("interactive");
    expect(apply).toHaveBeenLastCalledWith(false);

    // 菜单关闭：回到穿透
    arbiter.release("radial-menu");
    ctrl.update(outside, 1);
    expect(ctrl.currentMode).toBe("passthrough");
    expect(apply).toHaveBeenLastCalledWith(true);
  });
});