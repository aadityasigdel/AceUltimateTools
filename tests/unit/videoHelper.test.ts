import { describe, expect, it, vi } from 'vitest';
import {
  buildContentDisposition,
  extractYtDlpError,
  isAllowedHost,
  isAllowedOrigin,
  mimeTypeForFile,
  parseAllowedOrigins,
  parseTargetUrl,
  sanitizeFileName,
} from '../../helper/lib.mjs';
import { buildHelperDownloadUrl, checkHelper } from '../../src/utils/videoHelper';
import {
  downloadDirectVideo,
  isLoopbackHost,
  isPlatformPageUrl,
} from '../../src/utils/directVideo';

describe('helper request guards', () => {
  it('uses the default origins unless overridden', () => {
    expect(parseAllowedOrigins(undefined)).toContain('http://localhost:5173');
    expect(parseAllowedOrigins('  ')).toContain('http://localhost:4173');
    expect(parseAllowedOrigins('https://tools.example.com/, http://localhost:3000')).toEqual([
      'https://tools.example.com',
      'http://localhost:3000',
    ]);
  });

  it('allows only listed origins and loopback Host headers', () => {
    const origins = parseAllowedOrigins(undefined);
    expect(isAllowedOrigin('http://localhost:5173', origins)).toBe(true);
    expect(isAllowedOrigin('https://evil.example', origins)).toBe(false);
    expect(isAllowedOrigin(undefined, origins)).toBe(false);
    expect(isAllowedHost('127.0.0.1:8787', 8787)).toBe(true);
    expect(isAllowedHost('localhost:8787', 8787)).toBe(true);
    expect(isAllowedHost('evil.example:8787', 8787)).toBe(false);
    expect(isAllowedHost('127.0.0.1:9999', 8787)).toBe(false);
    expect(isAllowedHost(undefined, 8787)).toBe(false);
  });

  it('accepts only plain http(s) target links without credentials', () => {
    expect(parseTargetUrl('https://www.youtube.com/watch?v=abc')).toBe(
      'https://www.youtube.com/watch?v=abc',
    );
    expect(parseTargetUrl('')).toBeNull();
    expect(parseTargetUrl(null)).toBeNull();
    expect(parseTargetUrl('file:///etc/passwd')).toBeNull();
    expect(parseTargetUrl('--exec=calc')).toBeNull();
    expect(parseTargetUrl('https://user:pass@example.com/v')).toBeNull();
  });
});

describe('helper response helpers', () => {
  it('sanitizes file names and builds safe Content-Disposition headers', () => {
    expect(sanitizeFileName('a/b:c?.mp4')).toBe('a_b_c_.mp4');
    expect(sanitizeFileName('..')).toBe('video');
    const header = buildContentDisposition('Caf\u00e9 "clip".mp4');
    expect(header).toContain('attachment; filename="Caf_ _clip_.mp4"');
    expect(header).toContain("filename*=UTF-8''Caf%C3%A9%20_clip_.mp4");
  });

  it('maps extensions to MIME types', () => {
    expect(mimeTypeForFile('a.MP4')).toBe('video/mp4');
    expect(mimeTypeForFile('a.webm')).toBe('video/webm');
    expect(mimeTypeForFile('a.ogv')).toBe('video/ogg');
    expect(mimeTypeForFile('a.mkv')).toBe('application/octet-stream');
  });

  it('extracts the last yt-dlp error line', () => {
    expect(extractYtDlpError('WARNING: x\nERROR: [youtube] abc: Video unavailable\n')).toBe(
      '[youtube] abc: Video unavailable',
    );
    expect(extractYtDlpError('')).toBe('yt-dlp could not download this link.');
    expect(extractYtDlpError(`ERROR: ${'x'.repeat(400)}`).length).toBe(300);
  });
});

describe('helper client', () => {
  it('builds an encoded download URL', () => {
    expect(buildHelperDownloadUrl(' https://youtu.be/abc?t=1&x=2 ')).toBe(
      'http://127.0.0.1:8787/download?url=https%3A%2F%2Fyoutu.be%2Fabc%3Ft%3D1%26x%3D2',
    );
  });

  it('reads helper health and treats failures as unavailable', async () => {
    const healthy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, ytDlp: '2025.01.01', ffmpeg: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;
    expect(await checkHelper(undefined, healthy)).toEqual({ ytDlp: '2025.01.01', ffmpeg: true });

    const missingTool = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, ytDlp: null, ffmpeg: false }), { status: 200 }),
    ) as unknown as typeof fetch;
    expect(await checkHelper(undefined, missingTool)).toEqual({ ytDlp: null, ffmpeg: false });

    const forbidden = vi
      .fn()
      .mockResolvedValue(new Response('{}', { status: 403 })) as unknown as typeof fetch;
    expect(await checkHelper(undefined, forbidden)).toBeNull();

    const offline = vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) as unknown as typeof fetch;
    expect(await checkHelper(undefined, offline)).toBeNull();

    const garbage = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: false }), { status: 200 })) as unknown as typeof fetch;
    expect(await checkHelper(undefined, garbage)).toBeNull();
  });
});

describe('helper-backed downloads', () => {
  it('recognises platform and loopback hosts', () => {
    expect(isPlatformPageUrl('https://www.tiktok.com/@a/video/1')).toBe(true);
    expect(isPlatformPageUrl('https://cdn.example.com/a.mp4')).toBe(false);
    expect(isPlatformPageUrl('nonsense')).toBe(false);
    expect(isLoopbackHost('127.0.0.1')).toBe(true);
    expect(isLoopbackHost('localhost')).toBe(true);
    expect(isLoopbackHost('example.com')).toBe(false);
  });

  it('downloads from the loopback helper over an https page', async () => {
    const bytes = new Uint8Array(64);
    bytes.set([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], 0);
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Length': '64',
          'Content-Disposition': `attachment; filename="Clip.mp4"; filename*=UTF-8''Clip.mp4`,
        },
      }),
    ) as unknown as typeof fetch;
    const result = await downloadDirectVideo(
      buildHelperDownloadUrl('https://www.youtube.com/watch?v=abc'),
      { fetchImpl, pageProtocol: 'https:' },
    );
    expect(result.fileName).toBe('Clip.mp4');
    expect(result.blob.size).toBe(64);
  });

  it('surfaces the helper error message for failed requests', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Video unavailable' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;
    await expect(
      downloadDirectVideo(buildHelperDownloadUrl('https://www.youtube.com/watch?v=abc'), {
        fetchImpl,
      }),
    ).rejects.toMatchObject({ code: 'http', message: 'Video unavailable' });
  });

  it('does not expose arbitrary remote error bodies', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'secret details' }), { status: 500 }),
    ) as unknown as typeof fetch;
    await expect(
      downloadDirectVideo('https://cdn.example.com/a.mp4', { fetchImpl }),
    ).rejects.toMatchObject({ code: 'http' });
    await expect(
      downloadDirectVideo('https://cdn.example.com/a.mp4', { fetchImpl }),
    ).rejects.not.toMatchObject({ message: 'secret details' });
  });
});
