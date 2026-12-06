// HTTP 错误语义分类：把状态码与业务码归一成 UI 可直接消费的错误类型。
// 页面层只依赖 kind 选择文案与视觉，禁止再自行判断 statusCode。

/** 错误语义分类。 */
export type HttpErrorKind =
  | 'server'
  | 'network'
  | 'timeout'
  | 'auth'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'rateLimited'
  | 'request'
  | 'business'
  | 'canceled'
  | 'unknown';

/** 各类错误的默认用户文案：5xx 统一兜底，不透出后端原文。 */
export const HTTP_ERROR_KIND_MESSAGES: Record<HttpErrorKind, string> = {
  server: '服务异常，请稍后重试',
  network: '网络异常，请检查网络连接',
  timeout: '请求超时，请稍后重试',
  auth: '登录状态已失效，请重新登录',
  forbidden: '当前账号无该操作权限',
  notFound: '请求的内容不存在或已被删除',
  conflict: '数据状态已变更，请刷新后重试',
  rateLimited: '操作过于频繁，请稍后再试',
  request: '请求参数有误，请检查后重试',
  business: '操作未成功，请稍后重试',
  canceled: '请求已取消',
  unknown: '请求失败，请稍后重试',
};

/** 需要前端收口文案、不透出后端原文的错误分类。 */
export const SERVER_ERROR_KINDS: ReadonlySet<HttpErrorKind> = new Set<HttpErrorKind>(['server']);

/** 把请求失败信息归一成错误语义分类。 */
export const resolveHttpErrorKind = (options: {
  /** HTTP 状态码；业务信封错误时为响应状态码（通常 200） */
  statusCode?: number;
  /** 业务信封中的业务码 */
  businessCode?: number | string;
  /** 是否为主动取消（组件卸载 / 筛选切换 abort） */
  isCanceled?: boolean;
}): HttpErrorKind => {
  const { statusCode, businessCode, isCanceled } = options;

  if (isCanceled) {
    return 'canceled';
  }

  if (typeof statusCode === 'number') {
    if (statusCode === 401) return 'auth';
    if (statusCode === 403) return 'forbidden';
    if (statusCode === 404) return 'notFound';
    if (statusCode === 409) return 'conflict';
    if (statusCode === 429) return 'rateLimited';
    if (statusCode === 400 || statusCode === 422) return 'request';
    if (statusCode >= 500) return 'server';
  }

  // HTTP 成功但业务码失败：归入业务错误，文案由后端语义化 message 承载
  if (businessCode !== undefined) {
    const normalized = String(businessCode);
    if (normalized !== '0' && normalized !== '200') {
      return 'business';
    }
  }

  return 'unknown';
};

/** 判断该错误分类是否应展示「服务异常」类视觉。 */
export const isServerErrorKind = (kind: HttpErrorKind | undefined): boolean =>
  kind !== undefined && SERVER_ERROR_KINDS.has(kind);
