/**
 * 工作流联动触发器 —— 纯逻辑，不依赖 DOM / Tauri / Rust。
 *
 * 输入「上下文信号」（剪贴板类型、上次构建退出码、音频是否播放），
 * 输出按优先级排序的「建议动作」，可直接映射为径向菜单项；
 * 并提供「是否应主动提示」的判定（如构建由成功转失败、剪贴板出现链接）。
 */
import type { RadialMenuItem } from "../radial/menu-state";

export type ClipboardKind = "text" | "url" | "code" | "image" | "none";

export interface ContextSignals {
  clipboard: ClipboardKind;
  /** 仅"成功执行过构建"才有值；null 表示尚未构建。 */
  lastBuildExitCode: number | null;
  audioPlaying: boolean;
}

export interface SuggestedAction {
  id: string;
  label: string;
  priority: number;
}

export interface PromptDecision {
  prompt: boolean;
  reason?: string;
}

function buildFailed(signals: ContextSignals): boolean {
  return signals.lastBuildExitCode !== null && signals.lastBuildExitCode !== 0;
}

function clipboardActions(kind: ClipboardKind): SuggestedAction[] {
  switch (kind) {
    case "url":
      return [
        { id: "clip.open-url", label: "打开链接", priority: 80 },
        { id: "clip.read-later", label: "加入待读", priority: 79 },
      ];
    case "code":
      return [
        { id: "clip.format", label: "格式化代码", priority: 80 },
        { id: "clip.copy-block", label: "复制为代码块", priority: 79 },
      ];
    case "text":
      return [{ id: "clip.search", label: "搜索选中文本", priority: 70 }];
    case "image":
      return [{ id: "clip.save-image", label: "保存图片", priority: 70 }];
    case "none":
    default:
      return [];
  }
}

/** 由上下文信号推导建议动作（已去重，按优先级降序）。 */
export function deriveActions(signals: ContextSignals): SuggestedAction[] {
  const list: SuggestedAction[] = [];

  if (buildFailed(signals)) {
    list.push({ id: "build.retry", label: "重试构建", priority: 100 });
    list.push({ id: "build.errors", label: "查看构建错误", priority: 99 });
  }

  list.push(...clipboardActions(signals.clipboard));

  if (signals.audioPlaying) {
    list.push({ id: "audio.toggle", label: "暂停播放", priority: 60 });
    list.push({ id: "audio.mute", label: "静音", priority: 59 });
  }

  if (list.length === 0) {
    list.push({ id: "menu.base", label: "打开菜单", priority: 0 });
  }

  const byId = new Map<string, SuggestedAction>();
  for (const action of list) {
    const existing = byId.get(action.id);
    if (!existing || action.priority > existing.priority) {
      byId.set(action.id, action);
    }
  }
  return [...byId.values()].sort((a, b) => b.priority - a.priority);
}

/** 将建议动作映射为径向菜单项（供 RadialMenuController.open 使用）。 */
export function toMenuItems(actions: SuggestedAction[]): RadialMenuItem[] {
  return actions.map((a) => ({ id: a.id, label: a.label }));
}

/**
 * 是否应从 prev 到 next「主动提示」（弹菜单高亮）。
 * 覆盖：构建由成功转失败、剪贴板新出现链接。
 */
export function shouldProactivelyPrompt(prev: ContextSignals, next: ContextSignals): PromptDecision {
  if (!buildFailed(prev) && buildFailed(next)) {
    return { prompt: true, reason: "build-failed" };
  }
  if (prev.clipboard !== "url" && next.clipboard === "url") {
    return { prompt: true, reason: "clipboard-url" };
  }
  return { prompt: false };
}