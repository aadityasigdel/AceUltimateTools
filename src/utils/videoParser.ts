export type VideoPlatform = 'youtube' | 'tiktok' | 'instagram';

export interface ParsedVideoUrl {
  platform: VideoPlatform;
  url: string;
  id: string;
  kind: 'watch' | 'short' | 'live' | 'video' | 'reel' | 'post';
}

export interface VideoMetadata {
  title: string;
  author?: string;
  thumbnailUrl?: string;
  duration?: string;
}

const hosts = {
  youtube: new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']),
  tiktok: new Set(['tiktok.com', 'www.tiktok.com', 'vm.tiktok.com']),
  instagram: new Set(['instagram.com', 'www.instagram.com']),
};

export function parseVideoUrl(value: string): ParsedVideoUrl | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  const host = url.hostname.toLowerCase();

  if (hosts.youtube.has(host)) {
    const shorts = url.pathname.match(/^\/shorts\/([^/?]+)/);
    const live = url.pathname.match(/^\/live\/([^/?]+)/);
    const watch = url.searchParams.get('v');
    const id =
      shorts?.[1] ?? live?.[1] ?? watch ?? (host === 'youtu.be' ? url.pathname.slice(1) : '');
    if (!id) return null;
    return {
      platform: 'youtube',
      url: url.toString(),
      id,
      kind: shorts ? 'short' : live ? 'live' : 'watch',
    };
  }

  if (hosts.tiktok.has(host)) {
    const match = url.pathname.match(/\/video\/(\d+)/);
    if (!match) return null;
    return { platform: 'tiktok', url: url.toString(), id: match[1], kind: 'video' };
  }

  if (hosts.instagram.has(host)) {
    const match = url.pathname.match(/^\/(reel|reels|p)\/([^/?]+)/);
    if (!match) return null;
    return {
      platform: 'instagram',
      url: url.toString(),
      id: match[2],
      kind: match[1] === 'p' ? 'post' : 'reel',
    };
  }

  return null;
}

export async function fetchOfficialMetadata(parsed: ParsedVideoUrl): Promise<VideoMetadata | null> {
  if (parsed.platform !== 'youtube') return null;
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.url)}&format=json`;
  const response = await fetch(endpoint);
  if (response.status === 429 || response.status >= 500) {
    throw new Error('YouTube metadata is temporarily unavailable.');
  }
  if (!response.ok) return null;
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object') return null;
  const value = data as { title?: unknown; author_name?: unknown; thumbnail_url?: unknown };
  let thumbnailUrl: string | undefined;
  if (typeof value.thumbnail_url === 'string') {
    try {
      const thumbnail = new URL(value.thumbnail_url);
      if (thumbnail.protocol === 'https:' && thumbnail.hostname === 'i.ytimg.com') {
        thumbnailUrl = thumbnail.toString();
      }
    } catch {
      thumbnailUrl = undefined;
    }
  }
  return {
    title: typeof value.title === 'string' ? value.title : 'YouTube video',
    author: typeof value.author_name === 'string' ? value.author_name : undefined,
    thumbnailUrl,
  };
}
