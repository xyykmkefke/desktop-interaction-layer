/**
 * 指针穿透命中检测 —— 纯函数，不依赖 Tauri / DOM，便于单元测试。
 *
 * 坐标系约定：所有 HitBox / Point 均为「CSS 像素、窗口左上角为原点」。
 * Rust 侧通过全局光标轮询拿到的是「物理像素」，需先经 physicalToCss 换算。
 */

export interface HitBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * 判断点是否落在矩形碰撞盒内。
 * @param padding 正数=向外扩张（进入判定更宽松），负数=向内收缩。
 */
export function containsPoint(box: HitBox, point: Point, padding = 0): boolean {
  const left = box.x - padding;
  const top = box.y - padding;
  const right = box.x + box.width + padding;
  const bottom = box.y + box.height + padding;
  return point.x >= left && point.x <= right && point.y >= top && point.y <= bottom;
}

/** 命中任一碰撞盒即视为命中。 */
export function hitAny(boxes: readonly HitBox[], point: Point, padding = 0): boolean {
  return boxes.some((box) => containsPoint(box, point, padding));
}

/**
 * 物理像素坐标 → CSS 像素坐标。
 * Windows 上 get_ignore_cursor_events 与 GetCursorPos 均为物理像素，
 * 而 getBoundingClientRect() 为 CSS 像素，必须除以 devicePixelRatio。
 */
export function physicalToCss(point: Point, devicePixelRatio: number): Point {
  const dpr = devicePixelRatio > 0 ? devicePixelRatio : 1;
  return { x: point.x / dpr, y: point.y / dpr };
}