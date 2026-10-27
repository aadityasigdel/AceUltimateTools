import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchOfficialMetadata, parseVideoUrl } from '../../src/utils/videoParser';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('video URL parser', () => {
  it('parses YouTube watch, short, and live URLs', () => {
    expect(parseVideoUrl('https://www.youtube.com/watch?v=abc123')?.kind).toBe('watch');
    expect(parseVideoUrl('https://youtube.com/shorts/short123')?.kind).toBe('short');
    expect(parseVideoUrl('https://youtu.be/live123')?.id).toBe('live123');
  });

  it('parses TikTok videos and Instagram reels', () => {
    expect(parseVideoUrl('https://www.tiktok.com/@creator/video/12345')?.platform).toBe('tiktok');
    expect(parseVideoUrl('https://www.instagram.com/reel/reel123/')?.kind).toBe('reel');
  });

  it('rejects unsupported or malformed URLs', () => {
    expect(parseVideoUrl('not a URL')).toBeNull();
    expect(parseVideoUrl('https://example.com/video/123')).toBeNull();
  });

  it('loads public YouTube metadata and accepts only its HTTPS thumbnail host', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            title: 'Example title',
            author_name: 'Example author',
            thumbnail_url: 'https://i.ytimg.com/vi/example/hqdefault.jpg',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    const parsed = parseVideoUrl('https://www.youtube.com/watch?v=example');
    if (!parsed) throw new Error('The test URL was expected to be valid.');
    const metadata = await fetchOfficialMetadata(parsed);
    expect(metadata).toEqual({
      title: 'Example title',
      author: 'Example author',
      thumbnailUrl: 'https://i.ytimg.com/vi/example/hqdefault.jpg',
    });
  });

  it('does not expose metadata thumbnails from unrelated hosts', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            title: 'Example title',
            thumbnail_url: 'https://attacker.example/image.jpg',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    const parsed = parseVideoUrl('https://youtu.be/example');
    if (!parsed) throw new Error('The test URL was expected to be valid.');
    const metadata = await fetchOfficialMetadata(parsed);
    expect(metadata?.thumbnailUrl).toBeUndefined();
  });
});
