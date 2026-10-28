import { describe, expect, it, vi } from 'vitest';
import {
  detectVideoContainer,
  downloadDirectVideo,
  fileNameFromContentDisposition,
  parseDirectVideoUrl,
  VideoDownloadError,
  withVideoExtension,
} from '../../src/utils/directVideo';

function mp4Bytes(length = 64): Uint8Array {
  const bytes = new Uint8Array(length);
  bytes.set([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], 0);
  return bytes;
}

function mockFetch(response: Response): typeof fetch {
  return vi.fn().mockResolvedValue(response) as unknown as typeof fetch;
}

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({ name: 'VideoDownloadError', code });
}

describe('direct video URL parsing', () => {
  it('accepts http and https URLs and derives a file name', () => {
    expect(parseDirectVideoUrl('https://cdn.example.com/media/My%20Clip.mp4?token=1')).toEqual({
      url: 'https://cdn.example.com/media/My%20Clip.mp4?token=1',
      fileName: 'My Clip.mp4',
    });
    expect(parseDirectVideoUrl('https://cdn.example.com/').fileName).toBe('video');
  });

  it('rejects empty, malformed, and non-http URLs', () => {
    expect(() => parseDirectVideoUrl('   ')).toThrow(VideoDownloadError);
    expect(() => parseDirectVideoUrl('not a url')).toThrow(VideoDownloadError);
    expect(() => parseDirectVideoUrl('ftp://example.com/a.mp4')).toThrow(VideoDownloadError);
    expect(() => parseDirectVideoUrl('javascript:alert(1)')).toThrow(VideoDownloadError);
  });

  it('rejects platform page links with a dedicated error code', () => {
    for (const link of [
      'https://www.youtube.com/watch?v=abc',
      'https://youtu.be/abc',
      'https://www.tiktok.com/@a/video/1',
      'https://www.instagram.com/reel/abc/',
    ]) {
      try {
        parseDirectVideoUrl(link);
        throw new Error('Expected a platform-page error.');
      } catch (error) {
        expect(error).toBeInstanceOf(VideoDownloadError);
        expect((error as VideoDownloadError).code).toBe('platform-page');
      }
    }
  });
});

describe('video signatures and file names', () => {
  it('detects MP4, WebM, and Ogg containers', () => {
    expect(detectVideoContainer(mp4Bytes())).toBe('mp4');
    expect(detectVideoContainer(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]))).toBe('webm');
    expect(detectVideoContainer(new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0, 0, 0, 0]))).toBe('ogg');
  });

  it('rejects HTML, empty, and truncated data', () => {
    expect(detectVideoContainer(new TextEncoder().encode('<!doctype html><html>'))).toBeNull();
    expect(detectVideoContainer(new Uint8Array())).toBeNull();
    expect(detectVideoContainer(new Uint8Array([0x00, 0x00, 0x00]))).toBeNull();
  });

  it('reads Content-Disposition file names', () => {
    expect(fileNameFromContentDisposition('attachment; filename="clip.mp4"')).toBe('clip.mp4');
    expect(fileNameFromContentDisposition("attachment; filename*=UTF-8''my%20clip.webm")).toBe(
      'my clip.webm',
    );
    expect(fileNameFromContentDisposition('attachment; filename=plain.mp4; size=3')).toBe(
      'plain.mp4',
    );
    expect(fileNameFromContentDisposition(null)).toBeNull();
    expect(fileNameFromContentDisposition('inline')).toBeNull();
  });

  it('adds an extension only when the name has no video extension', () => {
    expect(withVideoExtension('clip', 'mp4')).toBe('clip.mp4');
    expect(withVideoExtension('clip.mov', 'mp4')).toBe('clip.mov');
    expect(withVideoExtension('clip', 'webm')).toBe('clip.webm');
    expect(withVideoExtension('clip', 'ogg')).toBe('clip.ogv');
    expect(withVideoExtension('  ', 'mp4')).toBe('video.mp4');
  });
});

describe('downloadDirectVideo', () => {
  it('downloads, validates, and reports progress', async () => {
    const bytes = mp4Bytes(2048);
    const onProgress = vi.fn();
    const fetchImpl = mockFetch(
      new Response(bytes, {
        status: 200,
        headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(bytes.length) },
      }),
    );

    const result = await downloadDirectVideo('https://cdn.example.com/a/clip', {
      fetchImpl,
      onProgress,
    });

    expect(result.container).toBe('mp4');
    expect(result.fileName).toBe('clip.mp4');
    expect(result.blob.size).toBe(2048);
    expect(result.blob.type).toBe('video/mp4');
    expect(onProgress).toHaveBeenCalled();
    const last = onProgress.mock.calls.at(-1)?.[0] as { receivedBytes: number; totalBytes: number };
    expect(last).toEqual({ receivedBytes: 2048, totalBytes: 2048 });
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://cdn.example.com/a/clip',
      expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer' }),
    );
  });

  it('prefers the Content-Disposition file name and falls back to the sniffed MIME type', async () => {
    const fetchImpl = mockFetch(
      new Response(mp4Bytes(), {
        status: 200,
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': 'attachment; filename="holiday"',
        },
      }),
    );
    const result = await downloadDirectVideo('https://cdn.example.com/dl?id=9', { fetchImpl });
    expect(result.fileName).toBe('holiday.mp4');
    expect(result.blob.type).toBe('video/mp4');
  });

  it('rejects HTML pages by content type', async () => {
    const fetchImpl = mockFetch(
      new Response('<html></html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
    );
    await expectCode(downloadDirectVideo('https://example.com/page', { fetchImpl }), 'not-video');
  });

  it('rejects non-video data that is labelled as a generic binary', async () => {
    const fetchImpl = mockFetch(
      new Response(new TextEncoder().encode('<!doctype html><html></html>'), {
        status: 200,
        headers: { 'Content-Type': 'application/octet-stream' },
      }),
    );
    await expectCode(downloadDirectVideo('https://example.com/file', { fetchImpl }), 'not-video');
  });

  it('reports HTTP errors and empty responses', async () => {
    await expectCode(
      downloadDirectVideo('https://example.com/a.mp4', {
        fetchImpl: mockFetch(new Response('nope', { status: 404, statusText: 'Not Found' })),
      }),
      'http',
    );
    await expectCode(
      downloadDirectVideo('https://example.com/a.mp4', {
        fetchImpl: mockFetch(
          new Response(new Uint8Array(), { status: 200, headers: { 'Content-Type': 'video/mp4' } }),
        ),
      }),
      'empty',
    );
  });

  it('maps fetch failures such as CORS blocks to a network error', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) as unknown as typeof fetch;
    await expectCode(downloadDirectVideo('https://example.com/a.mp4', { fetchImpl }), 'network');
  });

  it('blocks http downloads from an https page without calling fetch', async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    await expectCode(
      downloadDirectVideo('http://example.com/a.mp4', { fetchImpl, pageProtocol: 'https:' }),
      'mixed-content',
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('allows http downloads from an http page', async () => {
    const fetchImpl = mockFetch(
      new Response(mp4Bytes(), { status: 200, headers: { 'Content-Type': 'video/mp4' } }),
    );
    const result = await downloadDirectVideo('http://localhost:9000/a.mp4', {
      fetchImpl,
      pageProtocol: 'http:',
    });
    expect(result.fileName).toBe('a.mp4');
  });

  it('rejects platform links before any network request', async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    await expectCode(
      downloadDirectVideo('https://www.youtube.com/watch?v=abc', { fetchImpl }),
      'platform-page',
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('detects incomplete downloads when Content-Length is known', async () => {
    const fetchImpl = mockFetch(
      new Response(mp4Bytes(64), {
        status: 200,
        headers: { 'Content-Type': 'video/mp4', 'Content-Length': '4096' },
      }),
    );
    await expectCode(downloadDirectVideo('https://example.com/a.mp4', { fetchImpl }), 'network');
  });

  it('reports cancellation when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    await expectCode(
      downloadDirectVideo('https://example.com/a.mp4', { fetchImpl, signal: controller.signal }),
      'cancelled',
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('reports cancellation when fetch rejects with an abort error', async () => {
    const controller = new AbortController();
    const fetchImpl = vi.fn().mockImplementation(() => {
      controller.abort();
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    }) as unknown as typeof fetch;
    await expectCode(
      downloadDirectVideo('https://example.com/a.mp4', { fetchImpl, signal: controller.signal }),
      'cancelled',
    );
  });
});
