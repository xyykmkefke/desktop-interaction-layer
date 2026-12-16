/**
 * 径向菜单几何与命中 —— 纯函数，不依赖 DOM / Tauri，便于单元测试。
 *
 * 角度约定：0° = 正上方（12 点），顺时针为正；屏幕坐标 y 轴向下。
 * 屏幕坐标换算：x = cx + r·sinθ，y = cy − r·cosθ（θ 为弧度）。
 * 第 i 个扇区的中心角 = i·(360/N)，即第一项中心落在正上方。
 */

export interface Point2 {
  x: number;
  y: number;
}

export interface RadialLayoutItem {
  index: number;
  /** 该项扇区中心角（度，0=正上，顺时针）。 */
  angleDeg: number;
  /** 图标锚点坐标（按 iconRadius 计算）。 */
  x: number;
  y: number;
}

export interface HitTestOptions {
  /** 中心死区半径（CSS px），指针对此之内视为未选。 */
  deadZone?: number;
  /** 外边界半径（CSS px），超出视为取消（返回 -1）。 */
  outerRadius?: number;
}

/** 第 i 个扇区的中心角（度）。 */
export function sectorCenterAngle(index: number, count: number): number {
  return (index * 360) / count;
}

/** 计算每个菜单项的图标锚点位置与中心角。 */
export function layoutItems(
  count: number,
  center: Point2,
  iconRadius: number,
): RadialLayoutItem[] {
  const items: RadialLayoutItem[] = [];
  for (let i = 0; i < count; i++) {
    const angleDeg = sectorCenterAngle(i, count);
    const rad = (angleDeg * Math.PI) / 180;
    items.push({
      index: i,
      angleDeg,
      x: center.x + iconRadius * Math.sin(rad),
      y: center.y - iconRadius * Math.cos(rad),
    });
  }
  return items;
}

/**
 * 命中检测：给定指针坐标，返回选中的扇区索引，未选/取消返回 -1。
 * - 在死区内 → -1（避免中心抖动误选）
 * - 超出外半径 → -1（视为取消）
 */
export function hitTest(
  pointer: Point2,
  center: Point2,
  count: number,
  options: HitTestOptions = {},
): number {
  if (count <= 0) {
    return -1;
  }
  const deadZone = options.deadZone ?? 24;
  const outerRadius = options.outerRadius ?? Number.POSITIVE_INFINITY;

  const dx = pointer.x - center.x;
  const dy = pointer.y - center.y;
  const radius = Math.hypot(dx, dy);
  if (radius < deadZone || radius > outerRadius) {
    return -1;
  }

  // atan2(dx, -dy)：正上为 0，正右为 +90°，顺时针为正。
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const normalized = ((deg % 360) + 360) % 360;
  const sectorWidth = 360 / count;
  const index = Math.round(normalized / sectorWidth) % count;
  return index;
}
/**
 * 计算径向菜单 SVG 左上角，使其以 anchor 为中心、且整体尽量不超出视口。
 * 视口比 SVG 还小时退化为贴边（左上 0）。
 */
export function clampSvgOrigin(
  anchor: Point2,
  size: number,
  viewport: { width: number; height: number },
): Point2 {
  const half = size / 2;
  const maxX = Math.max(half, viewport.width - half);
  const maxY = Math.max(half, viewport.height - half);
  const cx = Math.min(Math.max(anchor.x, half), maxX);
  const cy = Math.min(Math.max(anchor.y, half), maxY);
  return { x: cx - half, y: cy - half };
}