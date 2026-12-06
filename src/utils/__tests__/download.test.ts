// download 工具单测：CSV 序列化转义规则与 Blob 下载释放时序。
// 三处分散实现收敛为一份后，转义策略与释放时机需以用例固化，避免再次漂移。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadLocalCsv, sanitizeFilename, serializeCsvRows, triggerBlobDownload } from '../download';

/** 统一安装 fake timers 与 URL mock，保证每条用例的时序断言可控。 */
const setupUrlMocks = (): void => {
  vi.useFakeTimers();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
};

describe('serializeCsvRows', () => {
  it('输出以 UTF-8 BOM 开头', () => {
    expect(serializeCsvRows([['a']]).startsWith('\uFEFF')).toBe(true);
  });

  it('无特殊字符的单元格不加引号，列间以逗号分隔', () => {
    expect(serializeCsvRows([['名称', '数量']])).toBe('\uFEFF名称,数量');
  });

  it('含逗号的单元格整体加双引号', () => {
    expect(serializeCsvRows([['a,b']])).toBe('\uFEFF"a,b"');
  });

  it('含双引号的单元格整体包裹且内部引号翻倍', () => {
    expect(serializeCsvRows([['a"b"c']])).toBe('\uFEFF"a""b""c"');
  });

  it('含换行的单元格整体加双引号', () => {
    expect(serializeCsvRows([['a\nb']])).toBe('\uFEFF"a\nb"');
  });

  it('多行以 CRLF 分隔（Excel 兼容性最佳）', () => {
    expect(serializeCsvRows([['a'], ['b']])).toBe('\uFEFFa\r\nb');
  });

  it('空数组行序列化为空一行，用于报表视觉分段', () => {
    expect(serializeCsvRows([['a'], [], ['b']])).toBe('\uFEFFa\r\n\r\nb');
  });

  it('空表格仅输出 BOM', () => {
    expect(serializeCsvRows([])).toBe('\uFEFF');
  });
});

// 导出内容含员工备注、商品名、 employeeName 等自由文本，
// 若不加防护，老板用 Excel 打开时会被当作公式求值（OWASP CSV Injection）。
describe('serializeCsvRows 公式注入中和', () => {
  it('= 开头的单元格前置 \\t', () => {
    expect(serializeCsvRows([['=1+1']])).toBe('\uFEFF\t=1+1');
  });

  it('公式中和与双引号转义叠加时两者同时生效', () => {
    expect(serializeCsvRows([['=HYPERLINK("http://evil.example","点我")']]))
      .toBe('\uFEFF"\t=HYPERLINK(""http://evil.example"",""点我"")"');
  });

  it('+ 与 @ 开头的单元格同样被中和', () => {
    expect(serializeCsvRows([['+8613800138000']])).toBe('\uFEFF\t+8613800138000');
    expect(serializeCsvRows([['@SUM(A1:A9)']])).toBe('\uFEFF\t@SUM(A1:A9)');
  });

  it('- 开头的非数值单元格被中和', () => {
    expect(serializeCsvRows([['-2+3+cmd']])).toBe('\uFEFF\t-2+3+cmd');
  });

  it('负数金额保持数值语义，不被降级为文本', () => {
    expect(serializeCsvRows([['-12.30']])).toBe('\uFEFF-12.30');
  });

  it('业务层已加的 \\t 前缀不会被重复添加', () => {
    expect(serializeCsvRows([['\t2026-06-05']])).toBe('\uFEFF\t2026-06-05');
  });

  it('前导 CR 剥离后再判断公式前缀', () => {
    expect(serializeCsvRows([['\r=cmd']])).toBe('\uFEFF\t=cmd');
  });

  it('普通中文文本保持原样', () => {
    expect(serializeCsvRows([['招牌拿铁']])).toBe('\uFEFF招牌拿铁');
  });

  it('null / undefined 单元格归一为空串，不输出字面量', () => {
    expect(serializeCsvRows([[null as unknown as string, undefined as unknown as string, 'x']]))
      .toBe('\uFEFF,,x');
  });
});

describe('sanitizeFilename', () => {
  it('移除文件名非法字符', () => {
    expect(sanitizeFilename('星巴克/咖啡:旗舰店*.csv')).toBe('星巴克咖啡旗舰店.csv');
  });

  it('压缩连续空白', () => {
    expect(sanitizeFilename('报表   2026.csv')).toBe('报表 2026.csv');
  });

  it('清洗后无有效字符时回落兜底文件名', () => {
    expect(sanitizeFilename('///')).toBe('导出数据.csv');
  });
});

describe('triggerBlobDownload', () => {
  beforeEach(setupUrlMocks);

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('点击后立即卸载 anchor，页面不残留下载节点', () => {
    triggerBlobDownload(new Blob(['x'], { type: 'text/csv' }), 'test.csv');

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(document.querySelector('a')).toBeNull();
  });

  it('延迟释放 URL：同步 revoke 会让部分浏览器丢失下载', () => {
    triggerBlobDownload(new Blob(['x'], { type: 'text/csv' }), 'test.csv');

    expect(URL.revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });
});

describe('downloadLocalCsv', () => {
  beforeEach(setupUrlMocks);

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('按传入文件名触发下载', () => {
    downloadLocalCsv('报表.csv', [['单价', '数量']]);

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1);
  });
});
