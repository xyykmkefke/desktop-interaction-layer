/**
 * 径向菜单状态机 —— 纯逻辑，不依赖 DOM / Tauri，便于单元测试。
 * 负责：开合、指针驱动的活跃项、提交选择、子菜单进出（骨架）。
 */
import { hitTest, type HitTestOptions, type Point2 } from "./layout";

export interface RadialMenuItem {
  id: string;
  label: string;
  /** 子菜单项；存在时提交会进入子菜单而非直接执行。 */
  children?: RadialMenuItem[];
}

export interface MenuSnapshot {
  open: boolean;
  activeIndex: number;
  items: readonly RadialMenuItem[];
  /** 当前层级路径上的 id，用于面包屑 / 子菜单。 */
  path: readonly string[];
}

export class RadialMenuController {
  private openFlag = false;
  private activeIndex = -1;
  private items: RadialMenuItem[] = [];
  private path: string[] = [];

  get snapshot(): MenuSnapshot {
    return {
      open: this.openFlag,
      activeIndex: this.activeIndex,
      items: this.items,
      path: this.path,
    };
  }

  get isOpen(): boolean {
    return this.openFlag;
  }

  /** 打开菜单（置顶层级）。 */
  open(items: RadialMenuItem[]): void {
    this.openFlag = true;
    this.items = items;
    this.activeIndex = -1;
    this.path = [];
  }

  /** 关闭并重置。 */
  close(): void {
    this.openFlag = false;
    this.activeIndex = -1;
    this.path = [];
  }

  toggle(items: RadialMenuItem[]): void {
    if (this.openFlag) {
      this.close();
    } else {
      this.open(items);
    }
  }

  /** 由指针位置更新活跃扇区；返回新的 activeIndex。 */
  updateSelection(pointer: Point2, center: Point2, options?: HitTestOptions): number {
    if (!this.openFlag) {
      return -1;
    }
    this.activeIndex = hitTest(pointer, center, this.items.length, options);
    return this.activeIndex;
  }

  /**
   * 提交当前选择。
   * @returns 若选中叶子项，返回该项；若选中含子项的项则进入子菜单并返回 null；
   *          无有效选择返回 null。
   */
  commit(): RadialMenuItem | null {
    if (!this.openFlag || this.activeIndex < 0 || this.activeIndex >= this.items.length) {
      return null;
    }
    const item = this.items[this.activeIndex];
    if (item.children && item.children.length > 0) {
      this.path = [...this.path, item.id];
      this.items = item.children;
      this.activeIndex = -1;
      return null;
    }
    return item;
  }

  /** 从子菜单返回上一层；顶层再返回则关闭。 */
  back(): void {
    if (this.path.length > 0) {
      this.path = this.path.slice(0, -1);
      this.activeIndex = -1;
    } else {
      this.close();
    }
  }
}