// 业务时区固定为 Asia/Shanghai（UTC+8），与后端 shared/shanghai-time.utils 保持一致。
// 所有「日历日」的构造/解析/展示都必须经由本模块，避免客户端本地时区导致串日。

const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface ShanghaiDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

export const getShanghaiParts = (ts: number): ShanghaiDateParts => {
  const d = new Date(ts + SHANGHAI_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
};

export const shanghaiDayStart = (y: number, m: number, d: number): number =>
  Date.UTC(y, m - 1, d, 0, 0, 0, 0) - SHANGHAI_OFFSET_MS;

export const shanghaiDayEnd = (y: number, m: number, d: number): number =>
  Date.UTC(y, m - 1, d, 23, 59, 59, 999) - SHANGHAI_OFFSET_MS;

export const getShanghaiTodayParts = (): ShanghaiDateParts =>
  getShanghaiParts(Date.now());

export const formatShanghaiDate = (ts: number): string => {
  const { year, month, day } = getShanghaiParts(ts);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

export const formatShanghaiDateTime = (ts: number): string => {
  const d = new Date(ts + SHANGHAI_OFFSET_MS);
  const hour = String(d.getUTCHours()).padStart(2, '0');
  const minute = String(d.getUTCMinutes()).padStart(2, '0');
  return `${formatShanghaiDate(ts)} ${hour}:${minute}`;
};

export const formatShanghaiMonthDay = (ts: number): string => {
  const { month, day } = getShanghaiParts(ts);
  return `${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
};

export const parseShanghaiDateInput = (value: string): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  return shanghaiDayStart(Number(match[1]), Number(match[2]), Number(match[3]));
};
