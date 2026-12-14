/**
 * 菜单动作执行层：把菜单项 id 映射到真实动作。
 * 通过 ActionContext 依赖注入（openUrl/openPath/writeText/runBuild/notify），纯逻辑、可单测；
 * 真实副作用由调用方注入（浏览器用 navigator.clipboard/window.open，Tauri 用 opener 插件）。
 */
export interface ActionContext {
  openUrl(url: string): void;
  openPath(path: string): void;
  writeText(text: string): void | Promise<void>;
  runBuild(): void;
  notify(message: string): void;
}

export interface ActionPayload {
  /** 最近一次剪贴板文本，供 open-url / search / copy-block 使用。 */
  clipboardText?: string;
}

export interface ActionResult {
  handled: boolean;
  message?: string;
}

type Handler = (ctx: ActionContext, payload: ActionPayload) => ActionResult;

const searchUrl = (q: string): string => `https://www.bing.com/search?q=${encodeURIComponent(q)}`;
const CMD_PATH = "C:\\Windows\\System32\\cmd.exe";

const handlers: Record<string, Handler> = {
  // 基础项
  copy: (ctx, p) => {
    const t = p.clipboardText ?? '';
    if (!t) {
      ctx.notify('剪贴板为空');
      return { handled: false, message: '剪贴板为空' };
    }
    void ctx.writeText(t);
    return { handled: true, message: '已复制' };
  },
  paste: (ctx) => {
    ctx.notify('粘贴（需目标应用）');
    return { handled: true, message: '粘贴' };
  },
  terminal: (ctx) => {
    ctx.openPath(CMD_PATH);
    return { handled: true, message: '终端' };
  },
  build: (ctx) => {
    ctx.runBuild();
    return { handled: true, message: '触发构建' };
  },
  screenshot: (ctx) => {
    ctx.notify('截图（需截图能力）');
    return { handled: true, message: '截图' };
  },
  settings: (ctx) => {
    ctx.notify('打开设置');
    return { handled: true, message: '设置' };
  },
  // 剪贴板建议
  'clip.open-url': (ctx, p) => {
    const u = (p.clipboardText ?? '').trim();
    if (!/^(https?:\/\/|www\.)/i.test(u)) {
      ctx.notify('剪贴板无链接');
      return { handled: false, message: '无链接' };
    }
    ctx.openUrl(u);
    return { handled: true, message: '打开链接' };
  },
  'clip.read-later': (ctx) => {
    ctx.notify('已加入待读');
    return { handled: true, message: '待读' };
  },
  'clip.format': (ctx) => {
    ctx.notify('格式化代码（需格式化能力）');
    return { handled: true, message: '格式化' };
  },
  'clip.copy-block': (ctx, p) => {
    void ctx.writeText('```\n' + (p.clipboardText ?? '') + '\n```');
    return { handled: true, message: '复制为代码块' };
  },
  'clip.search': (ctx, p) => {
    const q = (p.clipboardText ?? '').trim();
    if (!q) {
      ctx.notify('无搜索文本');
      return { handled: false, message: '无搜索文本' };
    }
    ctx.openUrl(searchUrl(q));
    return { handled: true, message: '搜索' };
  },
  'clip.save-image': (ctx) => {
    ctx.notify('保存图片（需图像能力）');
    return { handled: true, message: '保存图片' };
  },
  // 构建建议
  'build.retry': (ctx) => {
    ctx.runBuild();
    return { handled: true, message: '重试构建' };
  },
  'build.errors': (ctx) => {
    ctx.notify('打开构建错误');
    return { handled: true, message: '构建错误' };
  },
  // 音频建议
  'audio.toggle': (ctx) => {
    ctx.notify('切换播放');
    return { handled: true, message: '切换播放' };
  },
  'audio.mute': (ctx) => {
    ctx.notify('静音');
    return { handled: true, message: '静音' };
  },
  // 兜底
  'menu.base': (ctx) => {
    ctx.notify('菜单');
    return { handled: true };
  },
};

/** 执行菜单项动作；未知 id 返回 handled=false。 */
export function executeAction(
  id: string,
  ctx: ActionContext,
  payload: ActionPayload = {},
): ActionResult {
  const handler = handlers[id];
  if (!handler) {
    ctx.notify(`未知动作：${id}`);
    return { handled: false };
  }
  return handler(ctx, payload);
}

/** 是否存在该动作的处理函数。 */
export function hasAction(id: string): boolean {
  return Boolean(handlers[id]);
}