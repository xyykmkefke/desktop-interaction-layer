import { describe, it, expect, vi } from "vitest";
import { executeAction, hasAction, type ActionContext } from "../src/workflow/actions";

function makeCtx(): ActionContext & {
  openUrl: ReturnType<typeof vi.fn>;
  openPath: ReturnType<typeof vi.fn>;
  writeText: ReturnType<typeof vi.fn>;
  runBuild: ReturnType<typeof vi.fn>;
  notify: ReturnType<typeof vi.fn>;
} {
  return {
    openUrl: vi.fn(),
    openPath: vi.fn(),
    writeText: vi.fn(),
    runBuild: vi.fn(),
    notify: vi.fn(),
  };
}

describe("executeAction", () => {
  it("未知 id → handled=false 且 notify", () => {
    const ctx = makeCtx();
    const r = executeAction("no-such", ctx);
    expect(r.handled).toBe(false);
    expect(ctx.notify).toHaveBeenCalled();
  });

  it("clip.open-url 有链接 → openUrl(url)", () => {
    const ctx = makeCtx();
    const r = executeAction("clip.open-url", ctx, { clipboardText: "https://example.com/a" });
    expect(r.handled).toBe(true);
    expect(ctx.openUrl).toHaveBeenCalledWith("https://example.com/a");
  });

  it("clip.open-url 无链接 → handled=false + notify", () => {
    const ctx = makeCtx();
    const r = executeAction("clip.open-url", ctx, { clipboardText: "hello" });
    expect(r.handled).toBe(false);
    expect(ctx.openUrl).not.toHaveBeenCalled();
    expect(ctx.notify).toHaveBeenCalled();
  });

  it("clip.search → openUrl 编码后的搜索地址", () => {
    const ctx = makeCtx();
    executeAction("clip.search", ctx, { clipboardText: "a b" });
    expect(ctx.openUrl).toHaveBeenCalledWith("https://www.bing.com/search?q=a%20b");
  });

  it("clip.copy-block → writeText 包裹代码块", () => {
    const ctx = makeCtx();
    executeAction("clip.copy-block", ctx, { clipboardText: "let a=1;" });
    expect(ctx.writeText).toHaveBeenCalledWith("```\nlet a=1;\n```");
  });

  it("build.retry → runBuild", () => {
    const ctx = makeCtx();
    const r = executeAction("build.retry", ctx);
    expect(r.handled).toBe(true);
    expect(ctx.runBuild).toHaveBeenCalled();
  });

  it("terminal → openPath(cmd.exe)", () => {
    const ctx = makeCtx();
    const r = executeAction("terminal", ctx);
    expect(r.handled).toBe(true);
    expect(ctx.openPath).toHaveBeenCalledWith("C:\\Windows\\System32\\cmd.exe");
  });

  it("copy 有文本 → writeText；无文本 → notify+handled=false", () => {
    const ctx = makeCtx();
    executeAction("copy", ctx, { clipboardText: "abc" });
    expect(ctx.writeText).toHaveBeenCalledWith("abc");

    const ctx2 = makeCtx();
    const r2 = executeAction("copy", ctx2, { clipboardText: "" });
    expect(r2.handled).toBe(false);
    expect(ctx2.notify).toHaveBeenCalled();
  });

  it("audio.toggle → notify", () => {
    const ctx = makeCtx();
    const r = executeAction("audio.toggle", ctx);
    expect(r.handled).toBe(true);
    expect(ctx.notify).toHaveBeenCalled();
  });
});

describe("hasAction", () => {
  it("已注册动作 true，未注册 false", () => {
    expect(hasAction("build.retry")).toBe(true);
    expect(hasAction("clip.open-url")).toBe(true);
    expect(hasAction("nope")).toBe(false);
  });
});