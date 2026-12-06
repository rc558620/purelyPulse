// 在途请求复用：同参数并发调用收敛为一次请求，并正确处理中断信号（StrictMode 重挂载 / 下拉刷新）。

/**
 * 带失效能力的在途请求句柄。
 *
 * invalidate 只摘除去重记录，**不中断**底层 HTTP 请求：
 * 已经拿到旧 promise 的调用方仍会正常收到结果（由各自的竞态序号决定是否采纳），
 * 而下一次同 key 调用会真正发起新请求。
 */
export interface KeyedInFlightRequest<Args extends readonly unknown[], Result> {
    (...args: Args): Promise<Result>;
    /** 摘除指定 key 的在途记录；不传 key 时摘除全部 */
    invalidate: (key?: string) => void;
}

/**
 * 按 key 复用在途请求。
 *
 * 同参数的并发调用返回同一个 promise，避免重复打接口；请求结束后自动摘除，允许重新发起。
 * getSignal 用于在「先 abort 再立即重发」的场景下避免复用即将 reject 的在途请求。
 */
export const createKeyedInFlightRequest = <Args extends readonly unknown[], Result>(
  resolveKey: (...args: Args) => string,
  requestFactory: (...args: Args) => Promise<Result>,
  getSignal?: (...args: Args) => AbortSignal | undefined,
): KeyedInFlightRequest<Args, Result> => {
  const pendingRequests = new Map<string, { promise: Promise<Result>; signal?: AbortSignal }>();

  const send = (...args: Args): Promise<Result> => {
    const requestKey = resolveKey(...args);
    const signal = getSignal?.(...args);
    const pending = pendingRequests.get(requestKey);

    /*
     * 仅在「本次调用信号与在途请求信号都未中断」时才复用。
     * 复用一条已中断（或即将中断）的请求，会把中断当成业务失败抛给新调用者：
     * React StrictMode 双挂载时，首次挂载的请求被 cleanup abort，重挂载若复用该 promise，
     * 就会拿到 abort 的 rejection，首屏误报「加载失败」。
     */
    if (pending && !signal?.aborted && !pending.signal?.aborted) {
      return pending.promise;
    }

    // 在途请求已失效（其信号被中断）：先摘除，再按本次参数重新发起
    if (pending) {
      pendingRequests.delete(requestKey);
    }

    /*
     * abort() 会同步派发 'abort' 事件：借此刻同步摘除在途条目，
     * 保证紧接着发起的同 key 请求不会复用到这条即将 reject 的 promise
     * （同参数的下拉刷新 / 静默刷新 / StrictMode 重挂载都属于这种「先 abort 再立即重发」）。
     */
    const handleAbort = (): void => {
      if (pendingRequests.get(requestKey)?.promise === pendingPromise) {
        pendingRequests.delete(requestKey);
      }
    };

    const pendingPromise = requestFactory(...args).finally(() => {
      // 只摘除自己：避免误删同 key 的后续新请求
      handleAbort();
      // 长生命周期 signal（页面级 controller）上会累积监听器，请求落地后必须解绑
      signal?.removeEventListener('abort', handleAbort);
    });

    pendingRequests.set(requestKey, { promise: pendingPromise, signal });
    signal?.addEventListener('abort', handleAbort, { once: true });

    return pendingPromise;
  };

  return Object.assign(send, {
    /*
     * 失效入口：写操作成功后，同参数刷新不能复用作废 / 调次之前发出的在途请求，
     * 否则会把写前的旧数据当成「刷新结果」提交回列表。
     */
    invalidate: (key?: string): void => {
      if (key === undefined) {
        pendingRequests.clear();
        return;
      }

      pendingRequests.delete(key);
    },
  });
};

/** 单参数无关场景的在途请求复用：所有并发调用收敛为一次请求。 */
export const createSingletonInFlightRequest = <Args extends readonly unknown[], Result>(
  requestFactory: (...args: Args) => Promise<Result>,
): ((...args: Args) => Promise<Result>) => createKeyedInFlightRequest(
  () => '__default__',
  requestFactory,
);
