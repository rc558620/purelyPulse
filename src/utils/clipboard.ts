// 剪贴板工具：优先使用 Clipboard API，不可用或失败时回退到 execCommand。

/**
 * 将文本写入剪贴板。
 *
 * @returns 是否复制成功（调用方可据此决定提示文案）。
 *
 * 回退原因：
 * - 非 HTTPS 或 iframe 环境下 `navigator.clipboard` 可能缺失；
 * - 部分浏览器 `writeText` 返回 rejected Promise（权限被拒）。
 * 两种情况都回退到 `document.execCommand('copy')`。
 */
export const writeClipboard = async (text: string): Promise<boolean> => {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 继续走 fallback
    }
  }
  return fallbackCopy(text);
};

/** execCommand 回退实现（同步）。 */
const fallbackCopy = (text: string): boolean => {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const succeeded = document.execCommand('copy');
    document.body.removeChild(textarea);
    return succeeded;
  } catch {
    return false;
  }
};
