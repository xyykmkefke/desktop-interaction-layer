import { describe, it, expect } from "vitest";
import { classifyClipboard, buildMenuItems } from "../src/workflow/classify";
import type { RadialMenuItem } from "../src/radial/menu-state";
import type { ContextSignals } from "../src/workflow/triggers";

const BASE: RadialMenuItem[] = ["复制", "粘贴", "终端", "构建", "截图", "设置"].map(
  (label, i) => ({ id: `item-${i}`, label }),
);

function signals(over: Partial<ContextSignals> = {}): ContextSignals {
  return { clipboard: "none", lastBuildExitCode: null, audioPlaying: false, ...over };
}

describe("classifyClipboard", () => {
  it("空/纯空白 → none", () => {
    expect(classifyClipboard("")).toBe("none");
    expect(classifyClipboard("   \n  ")).toBe("none");
  });

  it("http(s) 与 www 链接 → url", () => {
    expect(classifyClipboard("https://example.com/a?b=1")).toBe("url");
    expect(classifyClipboard("http://localhost:1420")).toBe("url");
    expect(classifyClipboard("www.example.com")).toBe("url");
  });

  it("带空白的 URL 不是 url（是文本）", () => {
    expect(classifyClipboard("https://a.com 链接")).toBe("text");
  });

  it("多行含代码记号 → code", () => {
    expect(classifyClipboard("let a = 1;\nlet b = 2;")).toBe("code");
    expect(classifyClipboard("def main():\n    pass")).toBe("code");
    expect(classifyClipboard("fn main() {\n}\n")).toBe("code");
  });

  it("普通文本 → text", () => {
    expect(classifyClipboard("你好，世界")).toBe("text");
    expect(classifyClipboard("单行 { 不是代码")).toBe("text");
  });
});

describe("buildMenuItems", () => {
  it("无信号时仅返回基础项（且不含 menu.base 兜底）", () => {
    const items = buildMenuItems(signals(), BASE);
    expect(items.map((i) => i.id)).toEqual(["item-0", "item-1", "item-2", "item-3", "item-4", "item-5"]);
  });

  it("URL 建议置顶，基础项随后，去重", () => {
    const items = buildMenuItems(signals({ clipboard: "url" }), BASE);
    expect(items[0].id).toBe("clip.open-url");
    expect(items[1].id).toBe("clip.read-later");
    expect(items.slice(2).map((i) => i.id)).toEqual(BASE.map((i) => i.id));
    const ids = items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("构建失败时重试置顶", () => {
    const items = buildMenuItems(signals({ lastBuildExitCode: 1 }), BASE);
    expect(items[0].id).toBe("build.retry");
  });

  it("建议与基础项 id 冲突时保留建议（去重）", () => {
    const base: RadialMenuItem[] = [{ id: "clip.open-url", label: "旧项" }, { id: "item-0", label: "复制" }];
    const items = buildMenuItems(signals({ clipboard: "url" }), base);
    const openUrl = items.filter((i) => i.id === "clip.open-url");
    expect(openUrl).toHaveLength(1);
    expect(openUrl[0].label).toBe("打开链接");
  });
});