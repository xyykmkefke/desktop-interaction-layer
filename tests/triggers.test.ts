import { describe, it, expect } from "vitest";
import {
  deriveActions,
  toMenuItems,
  shouldProactivelyPrompt,
  type ContextSignals,
} from "../src/workflow/triggers";

function signals(over: Partial<ContextSignals> = {}): ContextSignals {
  return { clipboard: "none", lastBuildExitCode: null, audioPlaying: false, ...over };
}

describe("deriveActions", () => {
  it("构建失败时重试最高优先，且含查看错误", () => {
    const actions = deriveActions(signals({ lastBuildExitCode: 1 }));
    expect(actions[0]).toMatchObject({ id: "build.retry" });
    expect(actions.map((a) => a.id)).toContain("build.errors");
  });

  it("剪贴板为 URL 时打开链接最高优先", () => {
    const actions = deriveActions(signals({ clipboard: "url" }));
    expect(actions[0]).toMatchObject({ id: "clip.open-url" });
    expect(actions.map((a) => a.id)).toContain("clip.read-later");
  });

  it("剪贴板为代码时提供格式化", () => {
    const actions = deriveActions(signals({ clipboard: "code" }));
    expect(actions.map((a) => a.id)).toContain("clip.format");
  });

  it("音频播放时提供暂停/静音", () => {
    const actions = deriveActions(signals({ audioPlaying: true }));
    const ids = actions.map((a) => a.id);
    expect(ids).toContain("audio.toggle");
    expect(ids).toContain("audio.mute");
  });

  it("构建失败优先于 URL 建议", () => {
    const actions = deriveActions(signals({ lastBuildExitCode: 2, clipboard: "url" }));
    expect(actions[0].id).toBe("build.retry");
    const retry = actions.find((a) => a.id === "build.retry")!;
    const url = actions.find((a) => a.id === "clip.open-url")!;
    expect(retry.priority).toBeGreaterThan(url.priority);
  });

  it("构建成功（exitCode=0）不产生构建建议", () => {
    const ids = deriveActions(signals({ lastBuildExitCode: 0 })).map((a) => a.id);
    expect(ids).not.toContain("build.retry");
  });

  it("无任何信号时回退到基础菜单项", () => {
    const actions = deriveActions(signals());
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ id: "menu.base" });
  });
});

describe("toMenuItems", () => {
  it("映射为 {id,label}（去掉 priority）", () => {
    const actions = deriveActions(signals({ clipboard: "url" }));
    const items = toMenuItems(actions);
    expect(items[0]).toEqual({ id: "clip.open-url", label: "打开链接" });
    expect(items[0]).not.toHaveProperty("priority");
  });
});

describe("shouldProactivelyPrompt", () => {
  it("构建由正常转失败 → 提示 build-failed", () => {
    const d = shouldProactivelyPrompt(signals({ lastBuildExitCode: 0 }), signals({ lastBuildExitCode: 1 }));
    expect(d).toEqual({ prompt: true, reason: "build-failed" });
  });

  it("剪贴板新出现 URL → 提示 clipboard-url", () => {
    const d = shouldProactivelyPrompt(signals({ clipboard: "text" }), signals({ clipboard: "url" }));
    expect(d).toEqual({ prompt: true, reason: "clipboard-url" });
  });

  it("持续失败（已失败→失败）不重复提示", () => {
    const d = shouldProactivelyPrompt(signals({ lastBuildExitCode: 1 }), signals({ lastBuildExitCode: 1 }));
    expect(d.prompt).toBe(false);
  });

  it("无显著变化不提示", () => {
    const d = shouldProactivelyPrompt(signals(), signals({ clipboard: "text" }));
    expect(d.prompt).toBe(false);
  });
});