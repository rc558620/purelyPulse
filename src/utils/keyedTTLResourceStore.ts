// 通用的按 key 资源缓存：封装 TTL 命中、静默刷新所需的手动写入，以及进行中请求复用。
import { safeNum } from './utils';

interface CacheEntry<Value> {
  value: Value;
  updatedAt: number;
}

export type KeyedTTLReadStrategy = 'cache-first' | 'stale-while-revalidate';

export interface KeyedTTLReadResult<Value> {
  value: Value | null;
  hasCache: boolean;
  shouldFetch: boolean;
}

export interface KeyedTTLResourceStore<Key, Value> {
  get: (key: Key) => Value | null;
  read: (key: Key, strategy?: KeyedTTLReadStrategy) => KeyedTTLReadResult<Value>;
  set: (key: Key, value: Value) => void;
  remove: (key: Key) => void;
  clear: () => void;
  fetch: (key: Key) => Promise<Value>;
}

export interface CreateKeyedTTLResourceStoreOptions<Key, Value> {
  ttlMs: number;
  fetcher: (key: Key) => Promise<Value>;
}

const isEntryExpired = (updatedAt: number, ttlMs: number): boolean =>
  safeNum(Date.now()) - safeNum(updatedAt) > safeNum(ttlMs);

export const createKeyedTTLResourceStore = <Key, Value>(
  options: CreateKeyedTTLResourceStoreOptions<Key, Value>,
): KeyedTTLResourceStore<Key, Value> => {
  const cache = new Map<Key, CacheEntry<Value>>();
  const pendingRequests = new Map<Key, Promise<Value>>();

  const get = (key: Key): Value | null => {
    const cachedEntry = cache.get(key);
    if (!cachedEntry) {
      return null;
    }

    if (isEntryExpired(cachedEntry.updatedAt, options.ttlMs)) {
      cache.delete(key);
      return null;
    }

    return cachedEntry.value;
  };

  const read = (key: Key, strategy: KeyedTTLReadStrategy = 'cache-first'): KeyedTTLReadResult<Value> => {
    const cachedValue = get(key);
    const hasCache = cachedValue !== null;

    if (!hasCache) {
      return {
        value: null,
        hasCache: false,
        shouldFetch: true,
      };
    }

    return {
      value: cachedValue,
      hasCache: true,
      shouldFetch: strategy === 'stale-while-revalidate',
    };
  };

  const set = (key: Key, value: Value): void => {
    cache.set(key, {
      value,
      updatedAt: Date.now(),
    });
  };

  const fetch = (key: Key): Promise<Value> => {
    const pendingRequest = pendingRequests.get(key);
    if (pendingRequest) {
      return pendingRequest;
    }

    const request = options.fetcher(key)
      .then((value) => {
        set(key, value);
        return value;
      })
      .finally(() => {
        pendingRequests.delete(key);
      });

    pendingRequests.set(key, request);
    return request;
  };

  return {
    get,
    read,
    set,
    remove: (key: Key): void => {
      cache.delete(key);
      pendingRequests.delete(key);
    },
    clear: (): void => {
      cache.clear();
      pendingRequests.clear();
    },
    fetch,
  };
};
