/**
 * 穿透状态机（State-Diff Debounce 的落点）。
 *
 * 设计要点（对应 docs/workflow.md 模块 1）：
 * 1. 只在「穿透状态真正翻转」时调用一次 applyIgnoreCursorEvents，
 *    避免随鼠标高频切换触发 DWM 合成树重建（tauri#15947 黑屏根因）。
 * 2. 边界滞回（hysteresis）：进入用原始框、离开用外扩框，光标压在边界上时不会反复翻转。
 * 3. 强制交互（拖拽 / 径向菜单展开）锁定为 interactive，优先级最高。
 * 4. 切换次数可观测（toggleCount），供 soak test 量化。
 */
import { hitAny, physicalToCss, type HitBox, type Point } from "./hit-test";

export type PointerMode = "passthrough" | "interactive";

export interface PointerControllerOptions {
  /** 返回当前所有可交互碰撞盒（CSS 像素，窗口坐标系）。 */
  getHitBoxes: () => readonly HitBox[];
  /** 穿透状态真正变化时才被调用，参数为「是否忽略鼠标事件（即穿透）」。 */
  applyIgnoreCursorEvents: (ignore: boolean) => void;
  /** 边界滞回带宽（CSS 像素），默认 2。 */
  hysteresis?: number;
  /** 强制交互（拖拽中 / 径向菜单展开）。返回 true 时锁定 interactive。 */
  isForcedInteractive?: () => boolean;
  /** 每次翻转后的回调，用于埋点与调试。 */
  onToggle?: (mode: PointerMode) => void;
}

export class PointerController {
  private mode: PointerMode = "passthrough";
  private ignore = true; // 初始为穿透
  private toggles = 0;
  private readonly hysteresis: number;
  /** 最近一次 update 的光标坐标与 dpr，供 refresh() 在静止时强制重算。 */
  private lastCursor: Point | null = null;
  private lastDpr = 1;

  constructor(private readonly options: PointerControllerOptions) {
    this.hysteresis = Math.max(0, options.hysteresis ?? 2);
  }

  get currentMode(): PointerMode {
    return this.mode;
  }

  /** 累计穿透状态翻转次数（soak test 的核心观测量）。 */
  get toggleCount(): number {
    return this.toggles;
  }

  /**
   * 用一次「物理像素」光标坐标驱动状态机。
   * @returns 本次是否发生了穿透状态翻转。
   */
  update(physicalCursor: Point, devicePixelRatio = 1): boolean {
    this.lastCursor = physicalCursor;
    this.lastDpr = devicePixelRatio;
    const forced = this.options.isForcedInteractive?.() ?? false;
    const cursor = physicalToCss(physicalCursor, devicePixelRatio);

    let nextInteractive: boolean;
    if (forced) {
      nextInteractive = true;
    } else {
      // 滞回：已交互时用外扩框判断「何时离开」，穿透时用原始框判断「何时进入」。
      const padding = this.mode === "interactive" ? this.hysteresis : 0;
      nextInteractive = hitAny(this.options.getHitBoxes(), cursor, padding);
    }

    const nextIgnore = !nextInteractive;
    if (nextIgnore === this.ignore) {
      return false;
    }

    this.ignore = nextIgnore;
    this.mode = nextInteractive ? "interactive" : "passthrough";
    this.toggles += 1;
    this.options.applyIgnoreCursorEvents(nextIgnore);
    this.options.onToggle?.(this.mode);
    return true;
  }

  /**
   * 用上次光标坐标强制重算一次穿透状态。
   * 用于「强制交互释放」（拖拽结束 / 菜单关闭）后鼠标静止、后端不再推送坐标的场景：
   * 否则窗口会滞留在 interactive 而无法回落穿透。
   */
  refresh(): boolean {
    if (!this.lastCursor) return false;
    return this.update(this.lastCursor, this.lastDpr);
  }
}