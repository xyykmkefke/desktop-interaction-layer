/**
 * 上下文信号 → 菜单项的组合逻辑（纯函数，可单测）。
 * - classifyClipboard：剪贴板文本启发式分类（URL / 代码 / 文本 / 空）。
 * - buildMenuItems：基础项 + 触发建议（deriveActions）按 id 去重合并，建议置顶。
 */
import type { RadialMenuItem } from "../radial/menu-state";
import { deriveActions, toMenuItems, type ContextSignals } from "./triggers";

export type { ContextSignals };

/** URL：无空白、长度合理，且以 http(s):// 或 www. 开头。 */
function looksLikeUrl(text: string): boolean {
  if (/\s/.test(text) || text.length > 2048) {
    return false;
  }
  return /^(https?:\/\/|www\.)/i.test(text);
}

/** 代码：多行且含常见代码记号（花括号/分号/箭头/关键字）。 */
function looksLikeCode(text: string): boolean {
  if (!text.includes("\n")) {
    return false;
  }
  return /[{};]|=>|function\s|def\s|class\s|import\s|fn\s/.test(text);
}

/** 剪贴板文本启发式分类：空→none，URL→url，多行代码→code，其余→text。 */
export function classifyClipboard(text: string): ContextSignals["clipboard"] {
  const trimmed = text.trim();
  if (!trimmed) {
    return "none";
  }
  if (looksLikeUrl(trimmed)) {
    return "url";
  }
  if (looksLikeCode(text)) {
    return "code";
  }
  return "text";
}

/**
 * 组合菜单项：触发建议在前、基础项在后，按 id 去重；
 * 过滤 deriveActions 的 menu.base 兜底项（基础项已覆盖其职责）。
 */
export function buildMenuItems(signals: ContextSignals, base: RadialMenuItem[]): RadialMenuItem[] {
  const suggested = toMenuItems(deriveActions(signals)).filter((item) => item.id !== "menu.base");
  const seen = new Set<string>();
  const merged: RadialMenuItem[] = [];
  for (const item of [...suggested, ...base]) {
    if (seen.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}