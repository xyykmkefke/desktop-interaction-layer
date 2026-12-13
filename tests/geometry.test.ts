import { describe, it, expect } from "vitest";
import {
  toCssRect,
  isValidGeometry,
  topBarAnchor,
  type WindowGeometry,
} from "../src/geometry/attach";

const GEO: WindowGeometry = {
  type: "foreground",
  hwnd: 123,
  title: "demo",
  exe: "demo.exe",
  class: "DemoClass",
  left: 100,
  top: 50,
  right: 900,
  bottom: 650,
  monitor_id: "0,0",
};

describe("toCssRect", () => {
  it("按 dpr 缩放物理像素", () => {
    expect(toCssRect(GEO, 2)).toEqual({ x: 50, y: 25, width: 400, height: 300 });
  });

  it("dpr<=0 回退为 1", () => {
    expect(toCssRect(GEO, 0)).toEqual({ x: 100, y: 50, width: 800, height: 600 });
  });
});

describe("isValidGeometry", () => {
  it("正尺寸有效", () => {
    expect(isValidGeometry(GEO)).toBe(true);
  });

  it("零宽无效", () => {
    expect(isValidGeometry({ ...GEO, right: 100 })).toBe(false);
  });

  it("零高无效", () => {
    expect(isValidGeometry({ ...GEO, bottom: 50 })).toBe(false);
  });
});

describe("topBarAnchor", () => {
  it("默认贴在窗口左上角，高度 32", () => {
    expect(topBarAnchor(GEO, 2)).toEqual({ x: 50, y: 25, width: 400, height: 32 });
  });

  it("inset 内缩与 gap 间隙生效", () => {
    expect(topBarAnchor(GEO, 2, { height: 40, inset: 8, gap: 4 })).toEqual({
      x: 58,
      y: 29,
      width: 384,
      height: 40,
    });
  });

  it("inset 过大时宽度不小于 0", () => {
    expect(topBarAnchor(GEO, 2, { inset: 500 }).width).toBe(0);
  });
});