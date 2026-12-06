// keyedTTLResourceStore 通用能力测试：覆盖 TTL 过期与进行中请求复用。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createKeyedTTLResourceStore } from '../keyedTTLResourceStore';

const createDeferred = <T,>() => {
  let resolvePromise!: (value: T | PromiseLike<T>) => void;
  let rejectPromise!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  return {
    promise,
    resolve: resolvePromise,
    reject: rejectPromise,
  };
};

describe('createKeyedTTLResourceStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-27T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('在 TTL 内返回缓存，超时后自动失效', () => {
    const store = createKeyedTTLResourceStore<string, string>({
      ttlMs: 60 * 1000,
      fetcher: async (key: string): Promise<string> => `value-${key}`,
    });

    store.set('employee-1', 'cached-value');
    expect(store.get('employee-1')).toBe('cached-value');
    expect(store.read('employee-1', 'cache-first')).toEqual({
      value: 'cached-value',
      hasCache: true,
      shouldFetch: false,
    });
    expect(store.read('employee-1', 'stale-while-revalidate')).toEqual({
      value: 'cached-value',
      hasCache: true,
      shouldFetch: true,
    });

    vi.advanceTimersByTime(60 * 1000 + 1);

    expect(store.get('employee-1')).toBeNull();
    expect(store.read('employee-1', 'cache-first')).toEqual({
      value: null,
      hasCache: false,
      shouldFetch: true,
    });
  });

  it('无缓存时两种读取策略都会要求发请求', () => {
    const store = createKeyedTTLResourceStore<string, string>({
      ttlMs: 60 * 1000,
      fetcher: async (key: string): Promise<string> => `value-${key}`,
    });

    expect(store.read('employee-1', 'cache-first')).toEqual({
      value: null,
      hasCache: false,
      shouldFetch: true,
    });
    expect(store.read('employee-1', 'stale-while-revalidate')).toEqual({
      value: null,
      hasCache: false,
      shouldFetch: true,
    });
  });

  it('同一个 key 的进行中请求只发一次，并在完成后写回缓存', async () => {
    const deferred = createDeferred<string>();
    const fetcher = vi.fn(() => deferred.promise);
    const store = createKeyedTTLResourceStore<string, string>({
      ttlMs: 60 * 1000,
      fetcher,
    });

    const firstRequest = store.fetch('employee-1');
    const secondRequest = store.fetch('employee-1');

    expect(fetcher).toHaveBeenCalledTimes(1);

    deferred.resolve('fresh-value');

    await expect(firstRequest).resolves.toBe('fresh-value');
    await expect(secondRequest).resolves.toBe('fresh-value');
    expect(store.get('employee-1')).toBe('fresh-value');
  });
});
