import { describe, it, expect } from "vitest";
import { polar, sectorPath, sectorPaths } from "../src/radial/svg";

describe("polar", () => {
  it("0°在正上、90°在正右、180°在正下、270°在正左", () => {
    const p0 = polar(0, 0, 100, 0);
    expect(p0.x).toBeCloseTo(0);
    expect(p0.y).toBeCloseTo(-100);
    const p90 = polar(0, 0, 100, 90);
    expect(p90.x).toBeCloseTo(100);
    expect(p90.y).toBeCloseTo(0);
    const p180 = polar(0, 0, 100, 180);
    expect(p180.x).toBeCloseTo(0);
    expect(p180.y).toBeCloseTo(100);
    const p270 = polar(0, 0, 100, 270);
    expect(p270.x).toBeCloseTo(-100);
    expect(p270.y).toBeCloseTo(0);
  });
});

describe("sectorPath", () => {
  it("饼图扇区（innerRadius=0）生成从中心到两边的 path", () => {
    const d = sectorPath(200, 200, 100, 0, 90);
    expect(d).toBe("M 200 200 L 200 100 A 100 100 0 0 1 300 200 Z");
  });

  it("跨度 > 180° 时 large-arc-flag = 1", () => {
    const d = sectorPath(0, 0, 100, 0, 270);
    expect(d).toContain("A 100 100 0 1 1");
  });

  it("环形扇区（innerRadius>0）包含两段圆弧", () => {
    const d = sectorPath(200, 200, 100, 0, 90, { innerRadius: 50 });
    expect(d.split("A").length - 1).toBe(2);
    expect(d.endsWith("Z")).toBe(true);
  });
});

describe("sectorPaths", () => {
  it("返回与 count 数量一致、均为闭合 path", () => {
    const paths = sectorPaths(6, 180, 180, 160, { innerRadius: 56, gapDeg: 2 });
    expect(paths).toHaveLength(6);
    for (const d of paths) {
      expect(d.startsWith("M ")).toBe(true);
      expect(d.endsWith("Z")).toBe(true);
    }
  });

  it("gap 生效：首扇区角度两侧各留 gap/2", () => {
    const [first] = sectorPaths(4, 0, 0, 100, { gapDeg: 10 });
    // 首扇区 5°→85°，外弧起点应在 polar(100,5) 附近
    const p5 = polar(0, 0, 100, 5);
    expect(first).toContain(`${Math.round(p5.x * 1000) / 1000}`);
  });
});