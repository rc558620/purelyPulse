// 浏览器端导出下载统一工具：CSV 序列化与 Blob 下载触发。
// 收敛此前散落在报表中心 / 交班报表 / 餐饮销售记录三处的重复实现，避免转义策略与 URL 释放时序漂移。
import { safeNum, safeStr } from './utils';

/** CSV MIME（带 charset，保证 Excel/WPS 按 UTF-8 解析）。 */
export const CSV_MIME_TYPE = 'text/csv;charset=utf-8;';

/** UTF-8 BOM：Excel 打开中文 CSV 不乱码的必要前缀；导出链路共用同一份常量。 */
export const UTF8_BOM = '\uFEFF';

/**
 * 下载 URL 释放延迟（毫秒）。
 * 同步 revokeObjectURL 会让部分浏览器在真正读取 Blob 前就撤销 URL，导致下载静默丢失。
 */
const REVOKE_DELAY_MS = 1000;

/**
 * Excel 文本强制前缀：让表格软件按文本渲染单元格。
 * 既是业务侧处理日期 / 金额显示问题的既有手段，也是本文件中和公式注入的统一手段。
 * 选择 \t 而非单引号，是因为单引号会作为字面内容出现在 pandas / BI 等下游解析结果里。
 */
const EXCEL_TEXT_PREFIX = '\t';

/** 已被标记为文本的单元格（\t 或单引号开头）：表格软件按文本处理，无需再中和。 */
const TEXT_MARKED_PATTERN = /^[\t']/;

/**
 * 公式注入风险前缀（OWASP CSV Injection）。
 * Excel / WPS 会把这些字符开头的单元格当作公式求值，可导致外链请求甚至本地命令执行。
 */
const FORMULA_PREFIX_PATTERN = /^[=+\-@]/;

/**
 * 纯数值形态（含前导负号）：表格软件只会按数字解析，不存在公式求值风险。
 * 负数金额（如退款 -12.30）依赖此例外保持数值语义，不能被降级为文本。
 */
const PLAIN_NUMERIC_PATTERN = /^-?\d+(\.\d+)?$/;

/** 前导 CR：表格软件求值前会先行剥离，需移除后才能正确识别其后真正的首字符。 */
const LEADING_CR_PATTERN = /^\r+/;

/**
 * CSV 单元格转义：含逗号 / 双引号 / 换行符时整体加双引号，内部双引号翻倍（RFC 4180）。
 */
const escapeCsvField = (value: string): string => {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
};

/**
 * 中和 CSV 公式注入：以 = + - @ 开头且非纯数值的单元格统一前置 \t，使其退化为文本。
 * 备注、商品名、员工名等自由文本由用户录入，必须拦截；负数金额则放行以保留数值语义。
 */
const neutralizeFormulaPrefix = (value: string): string => {
  if (TEXT_MARKED_PATTERN.test(value) || !FORMULA_PREFIX_PATTERN.test(value)) {
    return value;
  }

  return PLAIN_NUMERIC_PATTERN.test(value) ? value : `${EXCEL_TEXT_PREFIX}${value}`;
};

/**
 * 序列化单个单元格：空值归一 → 剥离前导 CR → 中和公式前缀 → RFC 4180 转义。
 * @param cell 单元格原始值，null / undefined 归一为空串，不会输出字面量 "null"
 */
const serializeCsvCell = (cell: string): string => {
  const text = safeStr(cell).replace(LEADING_CR_PATTERN, '');

  return escapeCsvField(neutralizeFormulaPrefix(text));
};

/**
 * 将二维表格序列化为带 BOM 的 CSV 文本。
 * 行分隔统一 CRLF（Excel 兼容性最佳）；空数组行序列化为空行，用于报表视觉分段。
 * @param rows 二维表格，单元格会被空值归一、公式注入中和与 RFC 4180 转义
 */
export const serializeCsvRows = (rows: string[][]): string => {
  const body = rows
    .map((row) => row.map((cell) => serializeCsvCell(cell)).join(','))
    .join('\r\n');

  return `${UTF8_BOM}${body}`;
};

/** 文件名非法字符：各浏览器对其静默替换或截断的行为不一致，需统一收敛。 */
const INVALID_FILENAME_CHAR_PATTERN = /[\\/:*?"<>|]/g;

/** 清洗后无有效字符时的兜底文件名。 */
const FALLBACK_DOWNLOAD_FILENAME = '导出数据.csv';

/** 两位数补零。 */
const padTwo = (value: number): string => String(safeNum(value, 0)).padStart(2, '0');

/**
 * 导出文件名日期戳（YYYY-MM-DD）。
 * 同一份报表常被多次导出，文件名带日期可避免浏览器自动生成 `(1)` `(2)` 后缀，
 * 导致文件无法按导出时间区分与排序比对。
 */
export const getExportFileDateStamp = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}`;

/**
 * 清洗下载文件名：移除非法字符并压缩连续空白。
 * 门店名、员工名、周期标签等业务文本可能含 `/` `:` 等字符，交给浏览器降级会得到不一致的结果。
 * @param filename 原始文件名（含扩展名）
 */
export const sanitizeFilename = (filename: string): string =>
  safeStr(filename).replace(INVALID_FILENAME_CHAR_PATTERN, '').replace(/\s+/g, ' ').trim()
  || FALLBACK_DOWNLOAD_FILENAME;

/**
 * 触发浏览器下载 Blob。
 * 统一「挂载 → click → 卸载 → 延迟释放」：部分浏览器要求 anchor 必须在文档树内才响应 click()。
 * @param blob 待下载内容
 * @param filename 下载文件名（含扩展名），会在此处统一清洗非法字符
 */
export const triggerBlobDownload = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sanitizeFilename(filename);
  anchor.hidden = true;

  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_DELAY_MS);
};

/**
 * 本地拼装 CSV 并触发下载。
 * 用于导出内容已在前端内存的场景；需要后端全量数据时改用 `downloadCsvFromApi`（@utils/http）。
 * @param filename 下载文件名（含 .csv 扩展名）
 * @param rows 二维表格
 */
export const downloadLocalCsv = (filename: string, rows: string[][]): void => {
  const blob = new Blob([serializeCsvRows(rows)], { type: CSV_MIME_TYPE });
  triggerBlobDownload(blob, filename);
};
