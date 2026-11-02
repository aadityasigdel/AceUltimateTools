import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Download, X } from 'lucide-react';
import { downloadBlob } from '../../core/files/download';
import { recordHistory } from '../../utils/history';
import {
  downloadDirectVideo,
  isPlatformPageUrl,
  VideoDownloadError,
  type DownloadedVideo,
  type DownloadProgress,
} from '../../utils/directVideo';
import { buildHelperDownloadUrl, checkHelper } from '../../utils/videoHelper';
import { assessUrlSafety } from '../../utils/urlSafety';
import UrlSafetySummary from './UrlSafetySummary';

type Status = 'idle' | 'downloading' | 'done' | 'error' | 'cancelled';

const helperMissingMessage = (origin: string) =>
  `This link needs the local helper, but this page could not reach it. Install yt-dlp (and ffmpeg for higher quality), then start the helper on this computer with the page's address allowed: $env:ULT_HELPER_ORIGINS="${origin}"; npm run helper (PowerShell). Also check that the browser allows local network access for this site.`;
const ytDlpMissingMessage =
  'The local helper is running, but yt-dlp was not found. Install yt-dlp or set YT_DLP_PATH, then restart the helper.';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unit]}`;
}

export default function DirectVideoDownloader() {
  const [value, setValue] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [usingHelper, setUsingHelper] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
    },
    [],
  );

  const isDownloading = status === 'downloading';
  const safetyAssessment = value.trim() ? assessUrlSafety(value) : null;

  const startDownload = async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setStatus('downloading');
    setProgress(null);
    setMessage(null);
    setUsingHelper(false);

    const options = {
      signal: controller.signal,
      pageProtocol: window.location.protocol,
      onProgress: (next: DownloadProgress) => {
        if (controllerRef.current === controller) setProgress(next);
      },
    };

    const downloadThroughHelper = async (): Promise<DownloadedVideo> => {
      const helper = await checkHelper(controller.signal);
      if (controller.signal.aborted) {
        throw new VideoDownloadError('cancelled', 'The download was cancelled.');
      }
      if (!helper) {
        throw new VideoDownloadError('network', helperMissingMessage(window.location.origin));
      }
      if (!helper.ytDlp) throw new VideoDownloadError('network', ytDlpMissingMessage);
      if (controllerRef.current === controller) setUsingHelper(true);
      return downloadDirectVideo(buildHelperDownloadUrl(value), options);
    };

    try {
      let result: DownloadedVideo;
      if (isPlatformPageUrl(value)) {
        result = await downloadThroughHelper();
      } else {
        try {
          result = await downloadDirectVideo(value, options);
        } catch (error) {
          const canFallBack =
            error instanceof VideoDownloadError &&
            (error.code === 'not-video' || error.code === 'network');
          if (!canFallBack) throw error;
          const helper = await checkHelper(controller.signal);
          if (controller.signal.aborted) {
            throw new VideoDownloadError('cancelled', 'The download was cancelled.');
          }
          if (!helper || !helper.ytDlp) {
            throw new VideoDownloadError(
              error.code,
              `${error.message} For pages and hosts the browser cannot fetch, run the local helper with “npm run helper”.`,
            );
          }
          result = await downloadThroughHelper();
        }
      }
      if (controllerRef.current !== controller) return;
      downloadBlob(result.blob, result.fileName);
      recordHistory({
        type: 'tool-used',
        toolId: 'video-downloader',
        label: 'Downloaded a video',
      });
      setStatus('done');
      setMessage(`Saved ${result.fileName} (${formatBytes(result.blob.size)}).`);
    } catch (error) {
      if (controllerRef.current !== controller) return;
      if (error instanceof VideoDownloadError && error.code === 'cancelled') {
        setStatus('cancelled');
        setMessage('Download cancelled. Nothing was saved.');
        return;
      }
      setStatus('error');
      setMessage(
        error instanceof VideoDownloadError
          ? error.message
          : 'The download failed unexpectedly. Try again.',
      );
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void startDownload();
  };

  const percent =
    progress && progress.totalBytes
      ? Math.min(100, Math.floor((progress.receivedBytes / progress.totalBytes) * 100))
      : null;

  return (
    <section className="video-direct" aria-labelledby="direct-video-heading">
      <h3 id="direct-video-heading">Download a video</h3>
      <p className="video-note">
        Paste a direct link to a video file (MP4, WebM, or Ogg), or a YouTube, TikTok, Instagram, or
        other video page link. Page links need the local helper. Download only content you own or
        have permission to save.
      </p>
      <form
        className="video-inspector"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={isDownloading}
      >
        <label htmlFor="direct-video-url">Direct video URL</label>
        <div className="video-url-row">
          <input
            id="direct-video-url"
            value={value}
            disabled={isDownloading}
            aria-invalid={status === 'error' ? 'true' : undefined}
            aria-describedby={status === 'error' ? 'direct-video-message' : undefined}
            onChange={(event) => {
              setValue(event.target.value);
              if (status !== 'idle') {
                setStatus('idle');
                setMessage(null);
                setProgress(null);
              }
            }}
            placeholder="https://example.com/video.mp4 or https://www.youtube.com/watch?v=…"
          />
          {isDownloading ? (
            <button
              className="button button-secondary"
              type="button"
              onClick={() => controllerRef.current?.abort()}
            >
              <X size={16} aria-hidden="true" /> Cancel
            </button>
          ) : (
            <button className="button button-primary" type="submit" disabled={value.trim() === ''}>
              <Download size={16} aria-hidden="true" /> Download
            </button>
          )}
        </div>
        {safetyAssessment && <UrlSafetySummary assessment={safetyAssessment} />}

        {isDownloading && (
          <div role="status" aria-live="polite">
            {percent !== null ? (
              <progress max={100} value={percent} aria-label="Download progress" />
            ) : (
              <progress aria-label="Download progress" />
            )}
            <p className="video-note">
              {progress
                ? `${formatBytes(progress.receivedBytes)}${
                    progress.totalBytes ? ` of ${formatBytes(progress.totalBytes)}` : ''
                  }${percent !== null ? ` (${percent}%)` : ''}`
                : usingHelper
                  ? 'Preparing the video on your computer. Large videos can take a while before saving starts.'
                  : 'Connecting…'}
            </p>
          </div>
        )}

        {message && status === 'error' && (
          <p className="field-error" id="direct-video-message" role="alert">
            {message}
          </p>
        )}
        {message && (status === 'done' || status === 'cancelled') && (
          <p className="video-note" role="status">
            {message}
          </p>
        )}

        <p className="video-note">
          Direct file links are requested straight from their host by your browser; the host can see
          your IP address. Page links are handled by the helper on your own computer (127.0.0.1),
          where yt-dlp contacts the site; nothing is sent to this app’s server. Files are held in
          memory until saved, so very large videos may fail on low-memory devices.
        </p>
      </form>
    </section>
  );
}
