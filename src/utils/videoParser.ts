export type VideoPlatform = 'youtube' | 'tiktok' | 'instagram';

export interface ParsedVideoUrl {
  platform: VideoPlatform;
  url: string;
  id: string;
  kind: 'watch' | 'short' | 'live' | 'video' | 'reel' | 'post';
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
