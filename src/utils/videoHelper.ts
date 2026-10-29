export const HELPER_BASE_URL = 'http://127.0.0.1:8787';

const HEALTH_TIMEOUT_MS = 2500;

export interface HelperStatus {
  ytDlp: string | null;
  ffmpeg: boolean;
}

export function buildHelperDownloadUrl(link: string, baseUrl: string = HELPER_BASE_URL): string {
  return `${baseUrl}/download?url=${encodeURIComponent(link.trim())}`;
}

export async function checkHelper(
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
  baseUrl: string = HELPER_BASE_URL,
): Promise<HelperStatus | null> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), HEALTH_TIMEOUT_MS);
  const forwardAbort = () => timeout.abort();
  signal?.addEventListener('abort', forwardAbort, { once: true });
  try {
    const response = await fetchImpl(`${baseUrl}/health`, {
      signal: timeout.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object') return null;
    const value = body as { ok?: unknown; ytDlp?: unknown; ffmpeg?: unknown };
    if (value.ok !== true) return null;
    return {
      ytDlp: typeof value.ytDlp === 'string' && value.ytDlp !== '' ? value.ytDlp : null,
      ffmpeg: value.ffmpeg === true,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}
