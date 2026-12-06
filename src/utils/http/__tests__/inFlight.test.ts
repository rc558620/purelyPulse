// 在途请求去重与失效：写操作后必须能强制发起新请求，而不是复用写之前的在途响应
import { describe, expect, it, vi } from 'vitest';
import { createKeyedInFlightRequest } from '../inFlight';

/** 可手动控制结算时机的延迟器 */
const createDeferred = <TValue,>() => {
  let resolve!: (value: TValue) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<TValue>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('createKeyedInFlightRequest - 基础去重', () => {
  it('同参数并发调用复用同一个 promise', async () => {
    const deferred = createDeferred<string>();
    const factory = vi.fn(() => deferred.promise);
    const request = createKeyedInFlightRequest(() => 'k', factory);

    const first = request();
    const second = request();
    deferred.resolve('done');

    await expect(first).resolves.toBe('done');
    await expect(second).resolves.toBe('done');
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('请求结束后自动摘除，下一次调用重新发起', async () => {
    const factory = vi.fn().mockResolvedValueOnce('a').mockResolvedValueOnce('b');
    const request = createKeyedInFlightRequest(() => 'k', factory);

    await expect(request()).resolves.toBe('a');
    await expect(request()).resolves.toBe('b');
    expect(factory).toHaveBeenCalledTimes(2);
  });
});

describe('createKeyedInFlightRequest - invalidate', () => {
  it('失效后同参数调用发起新请求，不复用写之前的在途响应', async () => {
    const firstDeferred = createDeferred<string>();
    const factory = vi
      .fn()
      .mockReturnValueOnce(firstDeferred.promise)
      .mockResolvedValueOnce('fresh');
    const request = createKeyedInFlightRequest(() => 'k', factory);

    // 作废前发出的在途请求
    const stale = request();
    // 写操作成功 → 失效在途去重句柄
    request.invalidate();
    // 随后的刷新必须真正发起新请求
    const fresh = request();

    await expect(fresh).resolves.toBe('fresh');
    expect(factory).toHaveBeenCalledTimes(2);

    // 旧请求仍会正常结算（由调用方的竞态序号决定是否采纳），不被中断
    firstDeferred.resolve('stale');
    await expect(stale).resolves.toBe('stale');
  });

  it('按 key 失效只影响指定参数，其他 key 的在途请求仍可复用', () => {
    const factory = vi.fn(() => createDeferred<string>().promise);
    const request = createKeyedInFlightRequest((key: string) => key, factory);

    request('a');
    request('b');
    request.invalidate('a');
    request('a');
    request('b');

    // a 失效后重新发起（2 次），b 复用（1 次）
    expect(factory).toHaveBeenCalledTimes(3);
  });

  it('不传 key 时清除全部在途记录', () => {
    const factory = vi.fn(() => createDeferred<string>().promise);
    const request = createKeyedInFlightRequest((key: string) => key, factory);

    request('a');
    request('b');
    request.invalidate();
    request('a');
    request('b');

    expect(factory).toHaveBeenCalledTimes(4);
  });
});
