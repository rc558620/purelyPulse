const accountScopedCacheResetters = new Map<string, () => void>();

export const registerAccountScopedCacheResetter = (
  cacheKey: string,
  resetter: () => void,
): void => {
  accountScopedCacheResetters.set(cacheKey, resetter);
};

export const resetAccountScopedCaches = (): void => {
  accountScopedCacheResetters.forEach((resetter) => {
    try {
      resetter();
    } catch {
      // 单个缓存清理失败时不阻断退出登录主流程。
    }
  });
};
