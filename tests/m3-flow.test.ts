import { describe, it, expect, vi } from "vitest";
import { deriveActions, toMenuItems, shouldProactivelyPrompt, type ContextSignals } from "../src/workflow/triggers";
import { RadialMenuController } from "../src/radial/menu-state";
import { InteractionArbiter } from "../src/interaction/arbiter";
import { PointerController } from "../src/pointer/controller";

const CENTER = { x: 200, y: 200 };
const BOX = { x: 100, y: 100, width: 80, height: 60 };

function signals(over: Partial<ContextSignals> = {}): ContextSignals {
  return { clipboard: "none", lastBuildExitCode: null, audioPlaying: false, ...over };
}

describe("M3 端到端逻辑闭环", () => {
  it("信号 → 建议动作 → 菜单项 → 指针选中 → 提交，全链一致", () => {
    const actions = deriveActions(signals({ clipboard: "url" }));
    const items = toMenuItems(actions);

    const menu = new RadialMenuController();
    menu.open(items);

    // 指针指向正上方 → 命中第 0 项（与 actions[0] 一致）
    const idx = menu.updateSelection({ x: 200, y: 100 }, CENTER, { deadZone: 24 });
    expect(idx).toBe(0);

    const chosen = menu.commit();
    expect(chosen).not.toBeNull();
    expect(chosen!.id).toBe(actions[0].id);
    expect(chosen!.id).toBe("clip.open-url");
  });

  it("菜单打开经 arbiter 强制交互：盒外指针也 interactive，关闭后回穿透", () => {
    const arbiter = new InteractionArbiter();
    const apply = vi.fn();
    const ctrl = new PointerController({
      getHitBoxes: () => [BOX],
      hysteresis: 2,
      applyIgnoreCursorEvents: apply,
      isForcedInteractive: () => arbiter.forced,
    });
    const menu = new RadialMenuController();
    const outside = { x: 600, y: 600 };

    // 初始：盒外 → 穿透
    ctrl.update(outside, 1);
    expect(ctrl.currentMode).toBe("passthrough");

    // 打开菜单 → 强制交互
    menu.open(toMenuItems(deriveActions(signals({ clipboard: "code" }))));
    arbiter.hold("radial-menu");
    ctrl.update(outside, 1);
    expect(ctrl.currentMode).toBe("interactive");

    // 关闭菜单 → 回穿透
    menu.close();
    arbiter.release("radial-menu");
    ctrl.update(outside, 1);
    expect(ctrl.currentMode).toBe("passthrough");
  });

  it("构建转失败：主动提示 + 重试为首项", () => {
    const prev = signals({ lastBuildExitCode: 0 });
    const next = signals({ lastBuildExitCode: 1 });

    expect(shouldProactivelyPrompt(prev, next)).toEqual({ prompt: true, reason: "build-failed" });

    const items = toMenuItems(deriveActions(next));
    expect(items[0].id).toBe("build.retry");
  });
});