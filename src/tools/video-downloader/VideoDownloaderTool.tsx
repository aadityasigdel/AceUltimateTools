import { useState, type FormEvent } from 'react';
import { ExternalLink, Link2, Search } from 'lucide-react';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import ToastRegion from '../../core/components/ToastRegion';
import ToolTemplate from '../../core/components/ToolTemplate';
import DirectVideoDownloader from './DirectVideoDownloader';
import { useToast } from '../../core/hooks/useToast';
import { recordHistory } from '../../utils/history';
import {
  fetchOfficialMetadata,
  parseVideoUrl,
  type ParsedVideoUrl,
  type VideoMetadata,
} from '../../utils/videoParser';

const platformNames: Record<ParsedVideoUrl['platform'], string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
};

export default function VideoDownloaderTool() {
  const [value, setValue] = useState('');
  const [parsed, setParsed] = useState<ParsedVideoUrl | null>(null);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [canRetryMetadata, setCanRetryMetadata] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const { showToast, toasts, dismiss } = useToast();

  const loadMetadata = async (result: ParsedVideoUrl) => {
    if (result.platform !== 'youtube') {
      setMetadata(null);
      setMetadataError(null);
      return;
    }
    setIsLoading(true);
    setMetadataError(null);
    setCanRetryMetadata(false);
    try {
      const officialMetadata = await fetchOfficialMetadata(result);
      if (!officialMetadata) {
        setMetadataError('YouTube did not provide public metadata for this link.');
        return;
      }
      setMetadata(officialMetadata);
    } catch {
      setCanRetryMetadata(true);
      setMetadataError(
        navigator.onLine
          ? 'YouTube metadata could not be loaded. The URL was validated, but no media was downloaded.'
          : 'You’re offline. Reconnect and retry metadata lookup; local URL validation is still available.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const inspect = async () => {
    const result = parseVideoUrl(value);
    setMetadata(null);
    setMetadataError(null);
    setCanRetryMetadata(false);
    setUrlError(null);
    setParsed(result);
    if (!result) {
      setUrlError('Enter a valid YouTube, TikTok, or Instagram video URL.');
      return;
    }
    const historyResult = recordHistory({
      type: 'tool-used',
      toolId: 'video-downloader',
      label: `Inspected ${platformNames[result.platform]} link`,
    });
    if (historyResult.error) showToast(historyResult.error, 'error');
    await loadMetadata(result);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void inspect();
  };

  return (
    <ErrorBoundary>
      <ToolTemplate
        eyebrow="Authorized media workflow"
        title="Inspect a video link"
        description="Validate supported links and continue through the platform’s own sharing or download permissions. This tool does not bypass access controls or remove watermarks."
      >
        <form className="video-inspector" onSubmit={handleSubmit} noValidate aria-busy={isLoading}>
          <label htmlFor="video-url">Video URL</label>
          <div className="video-url-row">
            <input
              id="video-url"
              value={value}
              disabled={isLoading}
              aria-invalid={urlError ? 'true' : undefined}
              aria-describedby={urlError ? 'video-url-error' : undefined}
              onChange={(event) => {
                setValue(event.target.value);
                setParsed(null);
                setMetadata(null);
                setMetadataError(null);
                setCanRetryMetadata(false);
                setUrlError(null);
              }}
              placeholder="https://www.youtube.com/watch?v=..."
            />
            <button
              className="button button-primary"
              type="submit"
              disabled={isLoading || value.trim() === ''}
            >
              <Search size={16} aria-hidden="true" /> {isLoading ? 'Inspecting…' : 'Inspect link'}
            </button>
          </div>
          {urlError && (
            <p className="field-error" id="video-url-error" role="alert">
              {urlError}
            </p>
          )}
          {isLoading && (
            <p className="sr-only" role="status">
              Looking up public YouTube metadata.
            </p>
          )}
          {parsed && (
            <section className="video-result" aria-live="polite">
              {metadata?.thumbnailUrl && (
                <img
                  src={metadata.thumbnailUrl}
                  alt=""
                  className="video-thumbnail"
                  referrerPolicy="no-referrer"
                />
              )}
              <div>
                <p className="eyebrow">
                  {platformNames[parsed.platform]} · {parsed.kind}
                </p>
                <h3>{metadata?.title ?? 'Link validated'}</h3>
                {metadata?.author && <p>{metadata.author}</p>}
                <p className="video-note">
                  Use the platform’s official controls or an authorized export workflow for content
                  you own or have permission to download.
                </p>
                {metadataError && (
                  <div className="status-panel status-panel-error">
                    <p role="status">{metadataError}</p>
                    {parsed.platform === 'youtube' && navigator.onLine && canRetryMetadata && (
                      <button
                        className="button button-secondary"
                        type="button"
                        disabled={isLoading}
                        onClick={() => void loadMetadata(parsed)}
                      >
                        Retry metadata lookup
                      </button>
                    )}
                  </div>
                )}
                <a
                  className="button button-secondary"
                  href={parsed.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={16} aria-hidden="true" /> Open on{' '}
                  {platformNames[parsed.platform]}
                </a>
              </div>
            </section>
          )}
          <div className="video-privacy-note">
            <Link2 size={18} aria-hidden="true" />
            <span>
              Link format checks run locally. For YouTube, the video URL is sent to YouTube’s oEmbed
              service for public metadata and its thumbnail may be loaded from YouTube. The link
              inspector does not download media or upload files.
            </span>
          </div>
        </form>
        <DirectVideoDownloader />
        <ToastRegion toasts={toasts} onDismiss={dismiss} />
      </ToolTemplate>
    </ErrorBoundary>
  );
}
