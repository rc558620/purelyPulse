// 通用图片上传工具：把本地图片（裁剪产物 blob: / 原图 data:）上传到 COS，返回访问 URL
import { http, resolveEnvPath } from './http';

const DEFAULT_IMAGE_UPLOAD_API_PATH = '/upload/image';

/**
 * 解析图片上传接口路径。
 */
const resolveImageUploadApiPath = (): string =>
  resolveEnvPath(
    import.meta.env.VITE_IMAGE_UPLOAD_API_PATH,
    DEFAULT_IMAGE_UPLOAD_API_PATH,
  );

/** 图片上传响应。 */
interface UploadImageResponse {
  url: string;
  key: string;
}

/**
 * 本地待上传的图片地址前缀：blob:（裁剪产物）/ data:（FileReader 产物，走「使用原图」分支）。
 * 两者都必须转成 Blob 再走接口，否则 Demo 环境下「使用原图」会把 DataURL 直接当结果返回。
 */
const LOCAL_IMAGE_PREFIXES = ['blob:', 'data:'] as const;

/**
 * 将 data: URL 就地解析为 Blob。
 *
 * 禁止对 data: URL 调用 fetch：页面 CSP 的 connect-src 只允许 'self' 与 blob:，
 * fetch('data:...') 会被浏览器直接拦下并抛错，表现为「图片上传失败」。
 */
const dataUrlToBlob = (dataUrl: string): Blob => {
  const commaIndex = dataUrl.indexOf(',');
  const meta = commaIndex >= 0 ? dataUrl.slice(0, commaIndex) : '';
  const payload = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : '';
  const mimeType = /^data:([^;,]+)/.exec(meta)?.[1] ?? 'image/jpeg';

  if (!meta.includes(';base64')) {
    return new Blob([decodeURIComponent(payload)], { type: mimeType });
  }

  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
};

/** 把本地图片地址转成待上传的 Blob：data: 就地解码，blob: 走 fetch 读取。 */
const resolveLocalImageBlob = async (imageUrl: string): Promise<Blob> => {
  if (imageUrl.startsWith('data:')) {
    return dataUrlToBlob(imageUrl);
  }

  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error('图片文件读取失败，请重新选择');
  }
  return response.blob();
};

/**
 * 将本地图片地址上传到 COS 对象存储。
 * 非本地地址（已是远程 http(s)）直接返回。
 * @param imageUrl - blob URL / DataURL / 已是远程地址
 * @returns COS 返回的文件访问 URL
 */
export const uploadBlobToCos = async (imageUrl: string): Promise<string> => {
  if (!LOCAL_IMAGE_PREFIXES.some((prefix) => imageUrl.startsWith(prefix))) {
    return imageUrl;
  }

  const blob = await resolveLocalImageBlob(imageUrl);
  const formData = new FormData();
  formData.append('file', blob, 'image.jpg');

  const result = await http.post<UploadImageResponse>(
    resolveImageUploadApiPath(),
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      errorMessage: '图片上传失败，请稍后重试',
    },
  );

  return result.url;
};
