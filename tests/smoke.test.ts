import { describe, it, expect } from "vitest";

function clampViewport(width: number, height: number): { width: number; height: number } {
  return {
    width: Math.max(480, Math.round(width)),
    height: Math.max(320, Math.round(height)),
  };
}

describe("clampViewport", () => {
  it("keeps sizes above the minimum", () => {
    expect(clampViewport(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("clamps to the minimum window size", () => {
    expect(clampViewport(100, 100)).toEqual({ width: 480, height: 320 });
  });

  it("rounds fractional sizes", () => {
    expect(clampViewport(500.6, 400.2)).toEqual({ width: 501, height: 400 });
  });
});