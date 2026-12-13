/**
 * 窗口几何：消费 Rust 侧 `active-window` 事件，换算为可吸附的 CSS 坐标。
 * 纯函数，不依赖 Tauri / DOM，便于单元测试。
 *
 * Rust 输出的 rect 为物理像素（Windows DWM 扩展边框），monitor_id 为
 * 显示器左上角物理坐标 "x,y"；前端渲染一律使用 CSS 像素。
 */

export interface WindowGeometry {
  type: string;
  hwnd: number;
  title: string;
  exe: string;
  class: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  monitor_id: string;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TopBarOptions {
  /** 吸附条高度（CSS px），默认 32。 */
  height?: number;
  /** 相对窗口左右内缩（CSS px），默认 0。 */
  inset?: number;
  /** 与窗口顶边的垂直间隙（CSS px），默认 0。 */
  gap?: number;
}

function dprOr1(dpr: number): number {
  return dpr > 0 ? dpr : 1;
}

/** 物理像素窗口矩形 → CSS 像素矩形。 */
export function toCssRect(geometry: WindowGeometry, dpr: number): Rect {
  const ratio = dprOr1(dpr);
  return {
    x: geometry.left / ratio,
    y: geometry.top / ratio,
    width: (geometry.right - geometry.left) / ratio,
    height: (geometry.bottom - geometry.top) / ratio,
  };
}

/** 仅当窗口宽高为正时视为有效几何（过滤最小化 / 隐藏产生的零尺寸事件）。 */
export function isValidGeometry(geometry: WindowGeometry): boolean {
  return geometry.right - geometry.left > 0 && geometry.bottom - geometry.top > 0;
}

/**
 * 计算吸附在活跃窗口「顶栏」的悬浮条 CSS 矩形：
 * 与窗口同左边界、宽度随窗口内缩，垂直贴顶边（含可选间隙）。
 */
export function topBarAnchor(
  geometry: WindowGeometry,
  dpr: number,
  options: TopBarOptions = {},
): Rect {
  const height = options.height ?? 32;
  const inset = options.inset ?? 0;
  const gap = options.gap ?? 0;
  const rect = toCssRect(geometry, dpr);
  return {
    x: rect.x + inset,
    y: rect.y + gap,
    width: Math.max(0, rect.width - inset * 2),
    height,
  };
}