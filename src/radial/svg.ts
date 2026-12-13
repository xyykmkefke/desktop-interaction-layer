/**
 * 径向菜单扇区几何 → SVG path 字符串。纯函数，不依赖 DOM / Tauri，便于单元测试。
 *
 * 角度约定与 layout.ts 一致：0° = 正上方（12 点），顺时针为正。
 * 屏幕坐标 y 向下，SVG 同坐标系；顺时针在 SVG 中即 sweep-flag = 1。
 */

export interface Pt {
  x: number;
  y: number;
}

export interface SectorOptions {
  /** 内半径（>0 生成环形扇区，=0 生成从中心的饼图扇区）。 */
  innerRadius?: number;
  /** 扇区间隙角（度），会在每扇区两侧各留 gap/2。 */
  gapDeg?: number;
}

/** 极坐标 → 屏幕坐标。 */
export function polar(cx: number, cy: number, radius: number, deg: number): Pt {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + radius * Math.sin(rad), y: cy - radius * Math.cos(rad) };
}

function fmt(n: number): number {
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
}

/**
 * 生成单个扇区的 SVG path 数据。
 * @param startDeg 起始角（度，顺时针，0=正上）
 * @param endDeg 结束角（度，应 > startDeg）
 */
export function sectorPath(
  cx: number,
  cy: number,
  outerRadius: number,
  startDeg: number,
  endDeg: number,
  options: SectorOptions = {},
): string {
  const innerRadius = options.innerRadius ?? 0;
  const os = polar(cx, cy, outerRadius, startDeg);
  const oe = polar(cx, cy, outerRadius, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;

  if (innerRadius <= 0) {
    return (
      `M ${fmt(cx)} ${fmt(cy)} L ${fmt(os.x)} ${fmt(os.y)} ` +
      `A ${fmt(outerRadius)} ${fmt(outerRadius)} 0 ${large} 1 ${fmt(oe.x)} ${fmt(oe.y)} Z`
    );
  }

  const is = polar(cx, cy, innerRadius, startDeg);
  const ie = polar(cx, cy, innerRadius, endDeg);
  return (
    `M ${fmt(os.x)} ${fmt(os.y)} ` +
    `A ${fmt(outerRadius)} ${fmt(outerRadius)} 0 ${large} 1 ${fmt(oe.x)} ${fmt(oe.y)} ` +
    `L ${fmt(ie.x)} ${fmt(ie.y)} ` +
    `A ${fmt(innerRadius)} ${fmt(innerRadius)} 0 ${large} 0 ${fmt(is.x)} ${fmt(is.y)} Z`
  );
}

/** 均分 count 个扇区，返回每个扇区的 path（顺序与菜单项一致）。 */
export function sectorPaths(
  count: number,
  cx: number,
  cy: number,
  outerRadius: number,
  options: SectorOptions = {},
): string[] {
  const gap = options.gapDeg ?? 0;
  const width = 360 / count;
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    const start = i * width + gap / 2;
    const end = (i + 1) * width - gap / 2;
    result.push(sectorPath(cx, cy, outerRadius, start, end, options));
  }
  return result;
}