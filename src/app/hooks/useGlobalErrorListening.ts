// 挂载 window 级异常监听，卸载时自动移除。
import { useEffect } from 'react';
import { installGlobalErrorListeners } from '@/app/runtime/globalErrorListeners';

export const useGlobalErrorListening = (): void => {
  useEffect(() => installGlobalErrorListeners(), []);
};
