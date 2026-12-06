// HTTP 响应解析：业务信封识别、错误文案提取与错误消息归一（5xx 统一收口）。
import axios, { AxiosError } from 'axios';
import {
  DEFAULT_HTTP_ERROR_MESSAGE,
  DEFAULT_SERVER_ERROR_MESSAGE,
  HTTP_CONFIG,
} from './config';
import { ApiError as HttpApiError, type HttpBusinessEnvelope } from './types';

/** 判断是否为纯对象（排除 null 与数组）。 */
export const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读取业务信封中的提示文案（message 优先于 msg）。 */
export const readEnvelopeMessage = (payload: HttpBusinessEnvelope<unknown>): string | undefined =>
  payload.message ?? payload.msg;

const pickMessageLikeField = (payload: Record<string, unknown>): string | undefined => {
  const candidates = [payload.message, payload.msg, payload.error];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }

    if (Array.isArray(candidate)) {
      const firstMessage = candidate.find(
        (item): item is string => typeof item === 'string' && item.trim().length > 0,
      );
      if (firstMessage) {
        return firstMessage.trim();
      }
    }
  }

  return undefined;
};

/** 判断响应体是否为业务信封结构。 */
export const isBusinessEnvelope = <T>(payload: unknown): payload is HttpBusinessEnvelope<T> => {
  if (!isPlainObject(payload)) {
    return false;
  }

  if ('success' in payload) {
    return true;
  }

  if ('data' in payload) {
    return 'code' in payload || 'message' in payload || 'msg' in payload;
  }

  if ('code' in payload) {
    return 'message' in payload || 'msg' in payload;
  }

  return false;
};

/** 判断业务信封是否表示成功。 */
export const isSuccessEnvelope = (payload: HttpBusinessEnvelope<unknown>): boolean => {
  if (typeof payload.success === 'boolean') {
    return payload.success;
  }

  if (payload.code === undefined) {
    return true;
  }

  return HTTP_CONFIG.successCodes.has(payload.code);
};

/**
 * 归一错误文案。
 *
 * 5xx 统一收口：服务端异常不透出后端原文（可能包含内部实现细节），
 * 优先使用调用方传入的业务兜底文案，保持「保存失败」这类上下文。
 */
export const resolveErrorMessage = (error: unknown, fallbackMessage?: string): string => {
  if (axios.isAxiosError(error) && (error.response?.status ?? 0) >= 500) {
    return fallbackMessage ?? DEFAULT_SERVER_ERROR_MESSAGE;
  }

  if (error instanceof HttpApiError) {
    return error.message;
  }

  if (axios.isAxiosError(error)) {
    const payload = error.response?.data;
    if (isBusinessEnvelope(payload)) {
      return readEnvelopeMessage(payload) ?? fallbackMessage ?? DEFAULT_HTTP_ERROR_MESSAGE;
    }

    if (isPlainObject(payload)) {
      return pickMessageLikeField(payload) ?? fallbackMessage ?? DEFAULT_HTTP_ERROR_MESSAGE;
    }

    if (typeof payload === 'string' && payload.trim()) {
      return payload;
    }

    if (error.code === AxiosError.ERR_NETWORK) {
      return '网络异常，请检查网络连接';
    }

    if (error.code === AxiosError.ECONNABORTED) {
      return '请求超时，请稍后重试';
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return fallbackMessage ?? DEFAULT_HTTP_ERROR_MESSAGE;
};
