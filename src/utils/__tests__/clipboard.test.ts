/**
 * writeClipboard 单元测试
 *
 * 覆盖范围：
 *  - Clipboard API 可用且成功 → 直接返回 true，不回退
 *  - Clipboard API 调用失败（权限被拒）→ 回退 execCommand
 *  - Clipboard API 缺失（非安全上下文/iframe）→ 回退 execCommand
 *  - 两种方式都失败 → 返回 false
 */

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { writeClipboard } from '../clipboard';

const originalClipboard = navigator.clipboard;
const originalExecCommand = document.execCommand;

const setClipboard = (value: unknown): void => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
};

const setExecCommand = (value: typeof document.execCommand): void => {
  document.execCommand = value;
};

beforeEach(() => {
  setClipboard(originalClipboard);
  setExecCommand(originalExecCommand);
});

afterEach(() => {
  vi.restoreAllMocks();
  setClipboard(originalClipboard);
  setExecCommand(originalExecCommand);
});

describe('writeClipboard – Clipboard API 可用', () => {
  it('调用 writeText 并返回 true', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });

    await expect(writeClipboard('code-123')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('code-123');
  });
});

describe('writeClipboard – 回退 execCommand', () => {
  it('Clipboard API 抛错时回退 execCommand', async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error('denied')) });
    const execCommand = vi.fn().mockReturnValue(true);
    setExecCommand(execCommand as unknown as typeof document.execCommand);

    await expect(writeClipboard('code-123')).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
  });

  it('Clipboard API 缺失时回退 execCommand', async () => {
    setClipboard(undefined);
    const execCommand = vi.fn().mockReturnValue(true);
    setExecCommand(execCommand as unknown as typeof document.execCommand);

    await expect(writeClipboard('code-123')).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
  });
});

describe('writeClipboard – 全部失败', () => {
  it('回退 execCommand 返回 false 时结果为 false', async () => {
    setClipboard(undefined);
    setExecCommand(vi.fn().mockReturnValue(false) as unknown as typeof document.execCommand);

    await expect(writeClipboard('code-123')).resolves.toBe(false);
  });

  it('execCommand 抛错时结果为 false', async () => {
    setClipboard(undefined);
    setExecCommand(
      vi.fn().mockImplementation(() => {
        throw new Error('execCommand unavailable');
      }) as unknown as typeof document.execCommand,
    );

    await expect(writeClipboard('code-123')).resolves.toBe(false);
  });
});
