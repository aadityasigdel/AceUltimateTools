export const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

export function parseAllowedOrigins(value) {
  if (typeof value !== 'string' || value.trim() === '') return [...DEFAULT_ALLOWED_ORIGINS];
  const origins = value
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter((entry) => entry !== '');
  return origins.length > 0 ? origins : [...DEFAULT_ALLOWED_ORIGINS];
}

export function isAllowedOrigin(origin, allowedOrigins) {
  return typeof origin === 'string' && allowedOrigins.includes(origin);
}

export function isAllowedHost(hostHeader, port) {
  if (typeof hostHeader !== 'string') return false;
  const allowed = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
  return allowed.has(hostHeader.toLowerCase());
}

export function parseTargetUrl(value, options = {}) {
  const { allowPrivateHosts = true } = options;
  if (typeof value !== 'string' || value.trim() === '') return null;
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (!allowPrivateHosts && isPrivateHost(url.hostname)) return null;
  return url.toString();
}

export function isPrivateHost(hostname) {
  const host = String(hostname)
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
  if (host === '') return true;
  if (host.includes(':')) {
    if (host === '::' || host === '::1') return true;
    if (/^f[cd]/.test(host)) return true;
    if (/^fe[89ab]/.test(host)) return true;
    const mapped = host.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateHost(mapped[1]);
    const hex = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const high = parseInt(hex[1], 16);
      const low = parseInt(hex[2], 16);
      return isPrivateHost(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
    }
    return false;
  }
  if (!host.includes('.')) return true;
  if (/\.(localhost|local|internal|lan|home|corp|intranet)$/.test(host)) return true;
  const parts = host.split('.');
  if (parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part))) {
    const [a, b] = parts.map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }
  return false;
}

export function createRateLimiter({ max, windowMs, now = Date.now }) {
  const hits = new Map();
  return {
    check(key) {
      const current = now();
      const recent = (hits.get(key) ?? []).filter((time) => current - time < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((recent[0] + windowMs - current) / 1000)),
        };
      }
      recent.push(current);
      hits.set(key, recent);
      return { allowed: true, retryAfterSeconds: 0 };
    },
    sweep() {
      const current = now();
      for (const [key, list] of hits) {
        const recent = list.filter((time) => current - time < windowMs);
        if (recent.length === 0) hits.delete(key);
        else hits.set(key, recent);
      }
    },
  };
}

export function clientIpFrom(forwardedFor, remoteAddress, trustProxy) {
  if (trustProxy && typeof forwardedFor === 'string' && forwardedFor.trim() !== '') {
    const parts = forwardedFor
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part !== '');
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return remoteAddress || 'unknown';
}

export function sanitizeFileName(name) {
  const cleaned = String(name)
    .replace(/[<>:"/\\|?*]/g, '_')
    .split('')
    .filter((character) => character.charCodeAt(0) >= 32)
    .join('')
    .replace(/[. ]+$/g, '')
    .trim();
  return cleaned && cleaned !== '.' && cleaned !== '..' ? cleaned : 'video';
}

export function buildContentDisposition(fileName) {
  const safe = sanitizeFileName(fileName);
  const asciiFallback = safe.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

export function mimeTypeForFile(fileName) {
  const lower = String(fileName).toLowerCase();
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.ogv') || lower.endsWith('.ogg')) return 'video/ogg';
  return 'application/octet-stream';
}

export function extractYtDlpError(stderr) {
  const lines = String(stderr)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const errorLine = [...lines].reverse().find((line) => line.startsWith('ERROR:'));
  const message = (errorLine ?? lines[lines.length - 1] ?? '').replace(/^ERROR:\s*/, '');
  if (!message) return 'yt-dlp could not download this link.';
  return message.length > 300 ? `${message.slice(0, 297)}...` : message;
}
