// CSV 导出下载工具：通过后端 ?format=csv 接口获取 CSV 并触发浏览器下载。
// 走原生 fetch 而非 axios：响应体是 CSV 字节流，axios 会整包缓冲且响应拦截器面向 JSON 信封设计。
// 鉴权与 401 处理复用 http client 的运行时配置，保证下载链路与常规请求链路行为一致。
import { showToast } from '@components/ui/feedback/Toast';
import { CSV_MIME_TYPE, getExportFileDateStamp, triggerBlobDownload, UTF8_BOM } from '../download';
import { createRequestId } from './client';
import { DEFAULT_UNAUTHORIZED_MESSAGE, HTTP_CONFIG } from './config';
import type { HttpClientRuntimeConfig } from './types';
import { ApiError } from './types';

/** 导出失败的兜底文案。 */
const DEFAULT_EXPORT_ERROR_MESSAGE = '导出失败，请稍后重试';

/** 导出请求超时（毫秒）：全量数据导出耗时不定，避免长期悬挂导致导出按钮永久禁用。 */
const CSV_EXPORT_TIMEOUT_MS = 60_000;

/** 导出超时文案。 */
const CSV_EXPORT_TIMEOUT_MESSAGE = '导出超时，请缩小筛选范围后重试';

/**
 * 明确不是 CSV 表格内容的响应类型：网关 / 代理在异常时返回的 HTML 错误页或 JSON 错误体。
 * 采用黑名单而非白名单：后端合法导出可能返回 text/csv / application/octet-stream /
 * application/vnd.ms-excel / text/plain 等多种类型，白名单极易误杀真实导出。
 */
const NON_CSV_CONTENT_TYPE_PATTERN =
  /^(?:text\/html|application\/json|text\/json|application\/xml|text\/xml)\b/i;

/** 导出接口失败时后端返回的 JSON 错误体形态。 */
interface CsvErrorEnvelope {
  message?: string;
  msg?: string;
}

const runtimeConfig: HttpClientRuntimeConfig = {};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 收窄不可信的错误响应体：只有形如 { message } / { msg } 的 JSON 才被认定为错误信封。 */
const isCsvErrorEnvelope = (value: unknown): value is CsvErrorEnvelope => {
  if (!isPlainObject(value)) {
    return false;
  }

  return typeof value.message === 'string' || typeof value.msg === 'string';
};

/** 读取后端错误文案；响应体非 JSON（如网关 HTML 错误页）时回退兜底文案。 */
const readResponseErrorMessage = async (response: Response): Promise<string> => {
  try {
    const payload: unknown = await response.json();

    if (isCsvErrorEnvelope(payload)) {
      return payload.message ?? payload.msg ?? DEFAULT_EXPORT_ERROR_MESSAGE;
    }

    return DEFAULT_EXPORT_ERROR_MESSAGE;
  } catch {
    return DEFAULT_EXPORT_ERROR_MESSAGE;
  }
};

/** 组装完整下载 URL：过滤空值查询参数并追加 format=csv。 */
const buildCsvUrl = (
  apiPath: string,
  queryParams: Record<string, string | number | undefined>,
): string => {
  const resolvedParams = new URLSearchParams();
  resolvedParams.set('format', 'csv');

  for (const [key, value] of Object.entries(queryParams)) {
    if (value !== undefined && value !== '') {
      resolvedParams.set(key, String(value));
    }
  }

  const separator = apiPath.includes('?') ? '&' : '?';
  return `${HTTP_CONFIG.baseURL}${apiPath}${separator}${resolvedParams.toString()}`;
};

/** 构造下载请求头：与 axios 拦截器保持一致的请求标记，并按需携带 token。 */
const buildHeaders = (token?: string): Record<string, string> => {
  const headers: Record<string, string> = {
    Accept: 'text/csv',
    'X-Requested-With': 'XMLHttpRequest',
    'X-Request-Id': createRequestId(),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
};

/**
 * 尝试刷新 token 并返回新 token。
 * 未配置刷新能力或刷新失败时返回 undefined，交由上层按 401 统一登出。
 */
const tryRefreshAccessToken = async (): Promise<string | undefined> => {
  const refreshToken = runtimeConfig.getRefreshToken?.();

  if (!refreshToken || !runtimeConfig.refreshAccessToken) {
    return undefined;
  }

  try {
    const newAccessToken = await runtimeConfig.refreshAccessToken(refreshToken);

    if (!newAccessToken) {
      return undefined;
    }

    runtimeConfig.onTokenRefreshed?.(newAccessToken);
    return newAccessToken;
  } catch {
    return undefined;
  }
};

/**
 * 请求 CSV 流：首次 401 时用刷新后的 token 重试一次，仍失败则原样返回交由上层处理。
 * 与 axios 响应拦截器的刷新策略对齐，避免 token 恰好过期时导出直接失败。
 * 全量导出数据量可能很大，挂了统一超时避免请求长期悬挂、导出按钮永久停在禁用态。
 */
const fetchCsv = async (url: string): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CSV_EXPORT_TIMEOUT_MS);

  try {
    const firstResponse = await fetch(url, {
      headers: buildHeaders(runtimeConfig.getAccessToken?.() ?? undefined),
      signal: controller.signal,
    });

    if (firstResponse.status !== 401) {
      return firstResponse;
    }

    const refreshedToken = await tryRefreshAccessToken();

    if (!refreshedToken) {
      return firstResponse;
    }

    return await fetch(url, { headers: buildHeaders(refreshedToken), signal: controller.signal });
  } catch (error) {
    // 网络中断或超时：转成 ApiError 交由统一错误派发，避免调用方静默失败
    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(CSV_EXPORT_TIMEOUT_MESSAGE, { statusCode: 0 });
    }

    throw new ApiError(DEFAULT_EXPORT_ERROR_MESSAGE, { statusCode: 0 });
  } finally {
    window.clearTimeout(timeoutId);
  }
};

/** 导出已经进入 No-Ok / 非 CSV 内容之外的失败路径时统一派发错误。 */
const emitNetworkError = (error: unknown): never => {
  const apiError = error instanceof ApiError
    ? error
    : new ApiError(DEFAULT_EXPORT_ERROR_MESSAGE, { statusCode: 0 });

  runtimeConfig.onError?.(apiError);

  if (!runtimeConfig.onError) {
    showToast({ message: apiError.message, type: 'error' });
  }

  throw apiError;
};

/** 导出失败时按 http client 的既有约定派发错误：优先 onError / onUnauthorized，无配置时兜底 Toast。 */
const emitExportError = async (response: Response): Promise<never> => {
  const statusCode = response.status;
  const isUnauthorized = statusCode === 401;
  const message = isUnauthorized
    ? DEFAULT_UNAUTHORIZED_MESSAGE
    : await readResponseErrorMessage(response);

  const apiError = new ApiError(message, { statusCode });

  if (isUnauthorized) {
    // 登录态失效：由 onUnauthorized 统一清会话并跳转登录，不再重复弹 Toast
    runtimeConfig.onUnauthorized?.(apiError);
    throw apiError;
  }

  runtimeConfig.onError?.(apiError);

  if (!runtimeConfig.onError) {
    showToast({ message: apiError.message, type: 'error' });
  }

  throw apiError;
};

/**
 * 判断响应体是否为网关 / 代理返回的错误页。
 * 这类响应可能带 HTTP 200，若直接落地会生成打不开或全是 HTML 的无效 CSV 文件。
 */
const isNonCsvContentType = (contentType: string | null): boolean =>
  contentType !== null && NON_CSV_CONTENT_TYPE_PATTERN.test(contentType.trim());

/** 补齐 UTF-8 BOM：后端可能已写入，重复追加会让文件首列出现不可见字符。 */
const ensureUtf8Bom = (text: string): string =>
  text.startsWith(UTF8_BOM) ? text : `${UTF8_BOM}${text}`;

/**
 * 通过后端 `?format=csv` 接口下载 CSV 文件。
 *
 * 实现要点：
 * 1. 使用原生 fetch 读取 CSV 字节流（axios 面向 JSON 信封且整包缓冲）
 * 2. 自动携带 Authorization token，401 时复用运行时刷新能力重试一次
 * 3. 从 Content-Disposition 解析文件名，未提供时使用 fallback
 * 4. 错误统一走 onError / onUnauthorized 派发，与常规请求链路保持一致
 * 5. 拦截 HTML / JSON 错误页伪装成 200 的情况，避免落地为无效 CSV
 * 6. 补齐 UTF-8 BOM，与本地拼装链路的编码口径保持一致
 *
 * @param apiPath 接口路径（如 `/sales/orders/report`）
 * @param queryParams 查询参数（period=month 等），函数会自动追加 format=csv
 * @param fallbackFilename 后端未返回文件名时的兜底文件名
 * @throws {ApiError} 请求失败、响应体非 CSV 内容或登录态失效
 */
export async function downloadCsvFromApi(
  apiPath: string,
  queryParams: Record<string, string | number | undefined> = {},
  fallbackFilename = `导出数据-${getExportFileDateStamp()}.csv`,
): Promise<void> {
  const response = await fetchCsv(buildCsvUrl(apiPath, queryParams)).catch(emitNetworkError);

  if (!response.ok || isNonCsvContentType(response.headers.get('Content-Type'))) {
    await emitExportError(response);
  }

  const contentDisposition = response.headers.get('Content-Disposition');
  const filename = extractFilenameFromContentDisposition(contentDisposition) ?? fallbackFilename;

  triggerBlobDownload(
    new Blob([ensureUtf8Bom(await response.text())], { type: CSV_MIME_TYPE }),
    filename,
  );
}

/**
 * 解码文件名：非法百分号编码（如 %zz）会让 decodeURIComponent 抛 URIError，
 * 此处回退原始串，避免文件名解码失败中断整个导出流程。
 */
function decodeFilename(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * 从 Content-Disposition header 中提取 filename。
 * 支持以下格式：
 * - attachment; filename="报表.csv"
 * - attachment; filename*=UTF-8''%E6%8A%A5%E8%A1%A8.csv
 */
function extractFilenameFromContentDisposition(header: string | null): string | undefined {
  if (!header) {
    return undefined;
  }

  // 优先匹配 filename*= (RFC 5987 编码)
  const utf8FilenameMatch = header.match(/filename\*=(?:UTF-8''|utf-8'')(.+?)(?:;|$)/i);
  if (utf8FilenameMatch?.[1]) {
    return decodeFilename(utf8FilenameMatch[1].trim());
  }

  // 其次匹配 filename= (带引号或不带引号)
  const filenameMatch = header.match(/filename="?(.+?)"?(?:;|$)/i);
  if (filenameMatch?.[1]) {
    // 可能是 URL 编码的
    return decodeFilename(filenameMatch[1].trim());
  }

  return undefined;
}

/**
 * 配置 CSV 下载的鉴权与错误处理，入参结构与 configureHttpClient 一致。
 * 应在应用启动时调用，与 configureHttpClient 注入同一份配置。
 */
export function configureCsvDownload(config: HttpClientRuntimeConfig): void {
  Object.assign(runtimeConfig, config);
}
