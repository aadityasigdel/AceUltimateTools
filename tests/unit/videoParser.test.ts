import { describe, expect, it } from 'vitest';
import { parseVideoUrl } from '../../src/utils/videoParser';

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
});
