import http from 'node:http';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  buildContentDisposition,
  clientIpFrom,
  createRateLimiter,
  extractYtDlpError,
  isAllowedHost,
  isAllowedOrigin,
  mimeTypeForFile,
  parseAllowedOrigins,
  parseTargetUrl,
} from './lib.mjs';

function readNumber(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

const HOSTED = process.env.ULT_HOSTED === '1';
const HOST = HOSTED ? '0.0.0.0' : '127.0.0.1';
const PORT = HOSTED
  ? readNumber('PORT', readNumber('ULT_HELPER_PORT', 8080))
  : readNumber('ULT_HELPER_PORT', 8787);
const YT_DLP = process.env.YT_DLP_PATH || 'yt-dlp';
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const ALLOWED_ORIGINS = parseAllowedOrigins(process.env.ULT_HELPER_ORIGINS);
const TRUST_PROXY = HOSTED && process.env.ULT_TRUST_PROXY !== '0';
const MAX_CONCURRENT_DOWNLOADS = readNumber('ULT_MAX_CONCURRENT', HOSTED ? 3 : 2);
const DOWNLOAD_TIMEOUT_MS = readNumber('ULT_TIMEOUT_MINUTES', HOSTED ? 8 : 20) * 60 * 1000;
const MAX_FILE_MB = readNumber('ULT_MAX_FILE_MB', HOSTED ? 300 : 0);
const MAX_DURATION_MINUTES = readNumber('ULT_MAX_DURATION_MINUTES', HOSTED ? 60 : 0);
const RATE_MAX = readNumber('ULT_RATE_MAX_DOWNLOADS', HOSTED ? 5 : 0);
const RATE_WINDOW_MS = readNumber('ULT_RATE_WINDOW_MINUTES', 10) * 60 * 1000;
const PROBE_TIMEOUT_MS = 8000;
const TEMP_PREFIX = 'ult-helper-';
const STALE_TEMP_MS = 30 * 60 * 1000;

if (HOSTED && !process.env.ULT_HELPER_ORIGINS) {
  console.error(
    'ULT_HELPER_ORIGINS must be set in hosted mode (for example https://tools.yourdomain.com).',
  );
  process.exit(1);
}

const rateLimiter =
  RATE_MAX > 0 && RATE_WINDOW_MS > 0
    ? createRateLimiter({ max: RATE_MAX, windowMs: RATE_WINDOW_MS })
    : null;

let activeDownloads = 0;

function runProbe(command, args) {
  return new Promise((resolve) => {
    let output = '';
    let settled = false;
    let timer = null;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(value);
    };
    let child;
    try {
      child = spawn(command, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      resolve(null);
      return;
    }
    timer = setTimeout(() => {
      child.kill();
      finish(null);
    }, PROBE_TIMEOUT_MS);
    child.stdout.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.on('error', () => finish(null));
    child.on('close', (code) => finish(code === 0 ? output.trim().split(/\r?\n/)[0] : null));
  });
}

async function detectTools() {
  const [ytDlp, ffmpeg] = await Promise.all([
    runProbe(YT_DLP, ['--version']),
    runProbe(FFMPEG, ['-version']),
  ]);
  return { ytDlp, ffmpeg: ffmpeg !== null };
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Expose-Headers': 'Content-Disposition, Content-Length',
    Vary: 'Origin',
  };
}

function sendJson(res, status, body, origin, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    ...extraHeaders,
    ...(origin ? corsHeaders(origin) : {}),
  });
  res.end(payload);
}

async function findOutputFile(directory) {
  const entries = await readdir(directory);
  let best = null;
  for (const entry of entries) {
    if (/\.(part|ytdl|temp)$/i.test(entry)) continue;
    const fullPath = path.join(directory, entry);
    const info = await stat(fullPath);
    if (!info.isFile() || info.size === 0) continue;
    if (!best || info.size > best.size) best = { name: entry, fullPath, size: info.size };
  }
  return best;
}

async function sweepTempDirectories() {
  try {
    const base = os.tmpdir();
    const entries = await readdir(base);
    const cutoff = Date.now() - STALE_TEMP_MS;
    for (const entry of entries) {
      if (!entry.startsWith(TEMP_PREFIX)) continue;
      const fullPath = path.join(base, entry);
      try {
        const info = await stat(fullPath);
        if (info.isDirectory() && info.mtimeMs < cutoff) {
          await rm(fullPath, { recursive: true, force: true });
        }
      } catch {
        // Ignore entries that disappear while sweeping.
      }
    }
  } catch {
    // Sweeping is best effort.
  }
}

function buildYtDlpArgs(directory, target, tools) {
  const format = tools.ffmpeg ? 'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b' : 'b[ext=mp4]/b';
  const args = [
    '--ignore-config',
    '--no-playlist',
    '--no-warnings',
    '--no-progress',
    '--no-mtime',
    '--windows-filenames',
    '--socket-timeout',
    '20',
    '-f',
    format,
  ];
  if (tools.ffmpeg) args.push('--merge-output-format', 'mp4');
  if (MAX_FILE_MB > 0) args.push('--max-filesize', `${MAX_FILE_MB}M`);
  const filters = [];
  if (HOSTED) filters.push('!is_live');
  if (MAX_DURATION_MINUTES > 0) filters.push(`duration<=?${Math.round(MAX_DURATION_MINUTES * 60)}`);
  if (filters.length > 0) args.push('--match-filters', filters.join(' & '));
  args.push('-o', path.join(directory, '%(title).120B.%(ext)s'), '--', target);
  return args;
}

async function handleDownload(req, res, target, origin) {
  if (activeDownloads >= MAX_CONCURRENT_DOWNLOADS) {
    sendJson(
      res,
      503,
      { error: 'The service is busy right now. Try again in a minute.' },
      origin,
      { 'Retry-After': '60' },
    );
    return;
  }
  const tools = await detectTools();
  if (!tools.ytDlp) {
    sendJson(
      res,
      503,
      {
        error: HOSTED
          ? 'The download service is temporarily unavailable.'
          : 'yt-dlp was not found. Install it, or set YT_DLP_PATH, then restart the helper.',
      },
      origin,
    );
    return;
  }

  activeDownloads += 1;
  let directory = null;
  let child = null;
  let released = false;
  let timedOut = false;
  let timer = null;

  const release = () => {
    if (released) return;
    released = true;
    activeDownloads -= 1;
    if (timer) clearTimeout(timer);
    if (child && child.exitCode === null) child.kill();
    if (directory) rm(directory, { recursive: true, force: true }).catch(() => undefined);
  };
  timer = setTimeout(() => {
    timedOut = true;
    if (child) child.kill();
  }, DOWNLOAD_TIMEOUT_MS);
  res.on('close', release);

  try {
    directory = await mkdtemp(path.join(os.tmpdir(), TEMP_PREFIX));
    const args = buildYtDlpArgs(directory, target, tools);

    const result = await new Promise((resolve) => {
      let stderr = '';
      let stdout = '';
      child = spawn(YT_DLP, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      child.stdout.on('data', (chunk) => {
        stdout = (stdout + chunk.toString()).slice(-4000);
      });
      child.stderr.on('data', (chunk) => {
        stderr = (stderr + chunk.toString()).slice(-4000);
      });
      child.on('error', (error) => resolve({ code: -1, stderr: error.message, stdout }));
      child.on('close', (code) => resolve({ code, stderr, stdout }));
    });

    if (res.destroyed || res.writableEnded) return;
    if (timedOut) {
      sendJson(res, 504, { error: 'The download took too long and was stopped.' }, origin);
      return;
    }
    if (result.code !== 0) {
      sendJson(res, 502, { error: extractYtDlpError(result.stderr) }, origin);
      return;
    }

    const output = await findOutputFile(directory);
    if (!output) {
      const filtered = /does not pass filter|File is larger than max-filesize/i.test(
        `${result.stdout}\n${result.stderr}`,
      );
      sendJson(
        res,
        filtered ? 422 : 502,
        {
          error: filtered
            ? 'This video is a live stream, or longer or larger than this service allows.'
            : 'The download finished but produced no video file.',
        },
        origin,
      );
      return;
    }
    if (MAX_FILE_MB > 0 && output.size > MAX_FILE_MB * 1024 * 1024) {
      sendJson(res, 413, { error: `The video is larger than ${MAX_FILE_MB} MB.` }, origin);
      return;
    }

    res.writeHead(200, {
      'Content-Type': mimeTypeForFile(output.name),
      'Content-Length': output.size,
      'Content-Disposition': buildContentDisposition(output.name),
      'Cache-Control': 'no-store',
      ...corsHeaders(origin),
    });
    const stream = createReadStream(output.fullPath);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  } catch {
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'The service failed while preparing the download.' }, origin);
    } else {
      res.destroy();
    }
  }
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (!HOSTED && !isAllowedHost(req.headers.host, PORT)) {
    sendJson(res, 403, { error: 'Unexpected Host header.' });
    return;
  }
  if (!isAllowedOrigin(origin, ALLOWED_ORIGINS)) {
    sendJson(res, 403, { error: 'This origin is not allowed to use the service.' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, { ...corsHeaders(origin), 'Access-Control-Max-Age': '600' });
    res.end();
    return;
  }
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' }, origin);
    return;
  }

  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);

  if (url.pathname === '/health') {
    const tools = await detectTools();
    sendJson(
      res,
      200,
      { ok: true, ytDlp: HOSTED ? (tools.ytDlp ? 'ready' : null) : tools.ytDlp, ffmpeg: tools.ffmpeg },
      origin,
    );
    return;
  }

  if (url.pathname === '/download') {
    const target = parseTargetUrl(url.searchParams.get('url'), { allowPrivateHosts: !HOSTED });
    if (!target) {
      sendJson(res, 400, { error: 'Provide a valid public http:// or https:// link.' }, origin);
      return;
    }
    if (rateLimiter) {
      const ip = clientIpFrom(req.headers['x-forwarded-for'], req.socket.remoteAddress, TRUST_PROXY);
      const verdict = rateLimiter.check(ip);
      if (!verdict.allowed) {
        sendJson(
          res,
          429,
          {
            error: `Download limit reached. Try again in ${Math.ceil(verdict.retryAfterSeconds / 60)} minute(s).`,
          },
          origin,
          { 'Retry-After': String(verdict.retryAfterSeconds) },
        );
        return;
      }
    }
    await handleDownload(req, res, target, origin);
    return;
  }

  sendJson(res, 404, { error: 'Not found.' }, origin);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Set ULT_HELPER_PORT to another port.`);
  } else {
    console.error(`Server error: ${error.message}`);
  }
  process.exit(1);
});

server.listen(PORT, HOST, async () => {
  const tools = await detectTools();
  console.log(
    `Ultimate Tools ${HOSTED ? 'download service (hosted mode)' : 'helper'} listening on http://${HOST}:${PORT}`,
  );
  console.log(`Allowed origins: ${ALLOWED_ORIGINS.join(', ')}`);
  if (HOSTED) {
    console.log(
      `Limits: ${MAX_CONCURRENT_DOWNLOADS} concurrent, ${RATE_MAX} per ${RATE_WINDOW_MS / 60000} min per IP, ${MAX_FILE_MB} MB, ${MAX_DURATION_MINUTES} min, ${DOWNLOAD_TIMEOUT_MS / 60000} min timeout.`,
    );
  }
  console.log(
    tools.ytDlp
      ? `yt-dlp ${tools.ytDlp} found.`
      : 'yt-dlp NOT found. Install it from https://github.com/yt-dlp/yt-dlp or set YT_DLP_PATH.',
  );
  console.log(
    tools.ffmpeg
      ? 'ffmpeg found: higher-quality merged downloads are enabled.'
      : 'ffmpeg not found: downloads are limited to single-file formats (often lower quality).',
  );
});

sweepTempDirectories();
const sweepTimer = setInterval(sweepTempDirectories, 10 * 60 * 1000);
sweepTimer.unref();
if (rateLimiter) {
  const rateSweepTimer = setInterval(() => rateLimiter.sweep(), 5 * 60 * 1000);
  rateSweepTimer.unref();
}
