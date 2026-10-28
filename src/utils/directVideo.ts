export type VideoContainer = 'mp4' | 'webm' | 'ogg';

export type VideoDownloadErrorCode =
  | 'invalid-url'
  | 'platform-page'
  | 'mixed-content'
  | 'network'
  | 'http'
  | 'not-video'
  | 'empty'
  | 'cancelled';

export class VideoDownloadError extends Error {
  readonly code: VideoDownloadErrorCode;

  constructor(code: VideoDownloadErrorCode, message: string) {
    super(message);
    this.name = 'VideoDownloadError';
    this.code = code;
  }
}

export interface DirectVideoTarget {
  url: string;
  fileName: string;
}

export interface DownloadProgress {
  receivedBytes: number;
  totalBytes: number | null;
}

export interface DownloadedVideo {
  blob: Blob;
  fileName: string;
  container: VideoContainer;
}

export interface DownloadOptions {
  signal?: AbortSignal;
  onProgress?: (progress: DownloadProgress) => void;
  fetchImpl?: typeof fetch;
  pageProtocol?: string;
}

const containerExtensions: Record<VideoContainer, string> = {
  mp4: '.mp4',
  webm: '.webm',
  ogg: '.ogv',
};

const containerMimeTypes: Record<VideoContainer, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogg: 'video/ogg',
};

const knownVideoExtension = /\.(mp4|m4v|mov|webm|mkv|ogv|ogg)$/i;
const signatureBytesNeeded = 12;

const platformHosts = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'tiktok.com',
  'www.tiktok.com',
  'vm.tiktok.com',
  'instagram.com',
  'www.instagram.com',
]);

export function isPlatformPageHost(hostname: string): boolean {
  return platformHosts.has(hostname.toLowerCase());
}

export function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

export function isPlatformPageUrl(value: string): boolean {
  try {
    return isPlatformPageHost(new URL(value.trim()).hostname);
  } catch {
    return false;
  }
}

export function detectVideoContainer(header: Uint8Array): VideoContainer | null {
  if (
    header.length >= 8 &&
    header[4] === 0x66 &&
    header[5] === 0x74 &&
    header[6] === 0x79 &&
    header[7] === 0x70
  ) {
    return 'mp4';
  }
  if (
    header.length >= 4 &&
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    return 'webm';
  }
  if (
    header.length >= 4 &&
    header[0] === 0x4f &&
    header[1] === 0x67 &&
    header[2] === 0x67 &&
    header[3] === 0x53
  ) {
    return 'ogg';
  }
  return null;
}

export function fileNameFromContentDisposition(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const encoded = headerValue.match(/filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/);
  if (encoded) {
    try {
      const decoded = decodeURIComponent(encoded[1].trim());
      if (decoded) return decoded;
    } catch {
      // Fall through to the plain filename parameter.
    }
  }
  const quoted = headerValue.match(/filename\s*=\s*"([^"]+)"/);
  if (quoted?.[1]) return quoted[1];
  const bare = headerValue.match(/filename\s*=\s*([^;]+)/);
  const value = bare?.[1]?.trim();
  return value ? value : null;
}

function fileNameFromUrl(url: URL): string {
  const segment = url.pathname.split('/').filter(Boolean).pop() ?? '';
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    decoded = segment;
  }
  return decoded.trim() || 'video';
}

export function withVideoExtension(fileName: string, container: VideoContainer): string {
  const base = fileName.trim() || 'video';
  return knownVideoExtension.test(base) ? base : `${base}${containerExtensions[container]}`;
}

export function parseDirectVideoUrl(value: string): DirectVideoTarget {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new VideoDownloadError('invalid-url', 'Enter a video file URL.');
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new VideoDownloadError('invalid-url', 'Enter a valid http:// or https:// URL.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new VideoDownloadError('invalid-url', 'Only http:// and https:// URLs are supported.');
  }
  if (isPlatformPageHost(url.hostname)) {
    throw new VideoDownloadError(
      'platform-page',
      'YouTube, TikTok, and Instagram links are web pages, not video files. Downloading them needs the local helper (run “npm run helper”).',
    );
  }
  return { url: url.toString(), fileName: fileNameFromUrl(url) };
}

function toFetchFailureMessage(url: URL, pageProtocol: string): string {
  if (pageProtocol === 'https:' && url.protocol === 'http:' && !isLoopbackHost(url.hostname)) {
    return 'This page is served over HTTPS, so the browser blocks plain http:// downloads. Use an https:// link to the file.';
  }
  return 'The download could not start. The host may be unreachable, or it does not allow downloads from other websites (CORS). Only hosts that permit cross-site requests can be downloaded in a browser.';
}

export async function downloadDirectVideo(
  value: string,
  options: DownloadOptions = {},
): Promise<DownloadedVideo> {
  const { signal, onProgress, fetchImpl = fetch, pageProtocol = 'https:' } = options;
  const target = parseDirectVideoUrl(value);
  const url = new URL(target.url);

  if (pageProtocol === 'https:' && url.protocol === 'http:' && !isLoopbackHost(url.hostname)) {
    throw new VideoDownloadError('mixed-content', toFetchFailureMessage(url, pageProtocol));
  }
  if (signal?.aborted) {
    throw new VideoDownloadError('cancelled', 'The download was cancelled.');
  }

  let response: Response;
  try {
    response = await fetchImpl(target.url, {
      signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'follow',
    });
  } catch (error) {
    if (signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new VideoDownloadError('cancelled', 'The download was cancelled.');
    }
    throw new VideoDownloadError('network', toFetchFailureMessage(url, pageProtocol));
  }

  if (!response.ok) {
    let serverMessage: string | null = null;
    if (isLoopbackHost(url.hostname)) {
      try {
        const body: unknown = await response.json();
        if (body && typeof body === 'object' && 'error' in body) {
          const value = (body as { error: unknown }).error;
          if (typeof value === 'string' && value.trim() !== '') serverMessage = value;
        }
      } catch {
        serverMessage = null;
      }
    }
    throw new VideoDownloadError(
      'http',
      serverMessage ??
        `The host responded with an error (${response.status}${response.statusText ? ` ${response.statusText}` : ''}). Check that the link is still valid and publicly accessible.`,
    );
  }

  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  if (
    contentType.startsWith('text/') ||
    contentType.includes('json') ||
    contentType.includes('xml') ||
    contentType.startsWith('image/') ||
    contentType.startsWith('audio/')
  ) {
    throw new VideoDownloadError(
      'not-video',
      'This link returned a web page or non-video content, not a video file. Use the direct file URL.',
    );
  }

  const lengthHeader = response.headers.get('content-length');
  const parsedLength = lengthHeader ? Number(lengthHeader) : NaN;
  const totalBytes =
    Number.isFinite(parsedLength) && parsedLength > 0 && !response.headers.get('content-encoding')
      ? parsedLength
      : null;

  const chunks: Uint8Array[] = [];
  const header = new Uint8Array(signatureBytesNeeded);
  let headerFilled = 0;
  const detection: { container: VideoContainer | null } = { container: null };
  let receivedBytes = 0;

  const verifyHeaderIfReady = (force: boolean): void => {
    if (detection.container) return;
    if (headerFilled < signatureBytesNeeded && !force) return;
    detection.container = detectVideoContainer(header.subarray(0, headerFilled));
    if (!detection.container) {
      throw new VideoDownloadError(
        'not-video',
        'The downloaded data is not a supported video file (MP4, WebM, or Ogg).',
      );
    }
  };

  const consume = (chunk: Uint8Array): void => {
    if (headerFilled < signatureBytesNeeded) {
      const take = Math.min(signatureBytesNeeded - headerFilled, chunk.length);
      header.set(chunk.subarray(0, take), headerFilled);
      headerFilled += take;
    }
    verifyHeaderIfReady(false);
    chunks.push(chunk);
    receivedBytes += chunk.length;
    onProgress?.({ receivedBytes, totalBytes });
  };

  if (!response.body) {
    try {
      consume(new Uint8Array(await response.arrayBuffer()));
    } catch (error) {
      if (error instanceof VideoDownloadError) throw error;
      if (signal?.aborted) {
        throw new VideoDownloadError('cancelled', 'The download was cancelled.');
      }
      throw new VideoDownloadError('network', 'The download was interrupted before it finished.');
    }
  } else {
    const reader = response.body.getReader();
    try {
      for (;;) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        if (chunk && chunk.length > 0) consume(chunk);
      }
    } catch (error) {
      await reader.cancel().catch(() => undefined);
      if (error instanceof VideoDownloadError) throw error;
      if (signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
        throw new VideoDownloadError('cancelled', 'The download was cancelled.');
      }
      throw new VideoDownloadError('network', 'The download was interrupted before it finished.');
    }
  }

  if (receivedBytes === 0) {
    throw new VideoDownloadError('empty', 'The host returned an empty file.');
  }
  verifyHeaderIfReady(true);
  const detected = detection.container;
  if (!detected) {
    throw new VideoDownloadError(
      'not-video',
      'The downloaded data is not a supported video file (MP4, WebM, or Ogg).',
    );
  }
  if (totalBytes !== null && receivedBytes < totalBytes) {
    throw new VideoDownloadError(
      'network',
      'The download ended early and the file is incomplete. Try again.',
    );
  }

  const headerName = fileNameFromContentDisposition(response.headers.get('content-disposition'));
  const mimeType = contentType.startsWith('video/')
    ? contentType.split(';')[0].trim()
    : containerMimeTypes[detected];

  return {
    blob: new Blob(chunks, { type: mimeType }),
    fileName: withVideoExtension(headerName ?? target.fileName, detected),
    container: detected,
  };
}
