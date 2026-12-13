/**
 * 交互仲裁：聚合「强制交互」的多个来源（拖拽、径向菜单展开、缩放等），供
 * PointerController.isForcedInteractive 使用。任一来源在场即强制 interactive，
 * 全部释放才回到正常命中判定 → 把 M1 穿透状态机与 M3 菜单/其他临时交互咬合。
 *
 * 纯逻辑，不依赖 DOM / Tauri。
 */
export class InteractionArbiter {
  private readonly holds = new Set<string>();

  /** 申请强制交互（幂等：同一来源重复 hold 不叠加）。 */
  hold(reason: string): void {
    this.holds.add(reason);
  }

  /** 释放某来源的强制交互。 */
  release(reason: string): void {
    this.holds.delete(reason);
  }

  isHeld(reason: string): boolean {
    return this.holds.has(reason);
  }

  /** 是否有任意来源在强制交互。 */
  get forced(): boolean {
    return this.holds.size > 0;
  }

  /** 当前在场的来源集合（调试 / 埋点用）。 */
  get reasons(): string[] {
    return [...this.holds];
  }

  clear(): void {
    this.holds.clear();
  }
}