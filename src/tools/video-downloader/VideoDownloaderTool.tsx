import { useState } from 'react';
import { ExternalLink, Link2, Search } from 'lucide-react';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import ToolTemplate from '../../core/components/ToolTemplate';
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
  const { showToast, toasts, dismiss } = useToast();

  const inspect = async () => {
    const result = parseVideoUrl(value);
    setMetadata(null);
    setParsed(result);
    if (!result) {
      showToast('Enter a valid YouTube, TikTok, or Instagram video URL.', 'error');
      return;
    }
    setIsLoading(true);
    recordHistory({
      type: 'tool-used',
      toolId: 'video-downloader',
      label: `Inspected ${platformNames[result.platform]} link`,
    });
    try {
      const officialMetadata = await fetchOfficialMetadata(result);
      setMetadata(officialMetadata);
    } catch {
      showToast('The link is valid, but official metadata could not be loaded.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ErrorBoundary>
      <ToolTemplate
        eyebrow="Authorized media workflow"
        title="Inspect a video link"
        description="Validate supported links and continue through the platform’s own sharing or download permissions. This tool does not bypass access controls or remove watermarks."
      >
        <div className="video-inspector">
          <label htmlFor="video-url">Video URL</label>
          <div className="video-url-row">
            <input
              id="video-url"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
            />
            <button
              className="button button-primary"
              type="button"
              onClick={inspect}
              disabled={isLoading || value.trim() === ''}
            >
              <Search size={16} aria-hidden="true" /> {isLoading ? 'Inspecting…' : 'Inspect link'}
            </button>
          </div>
          {parsed && (
            <section className="video-result" aria-live="polite">
              {metadata?.thumbnailUrl && (
                <img src={metadata.thumbnailUrl} alt="" className="video-thumbnail" />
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
            <span>URLs are inspected locally. No media is downloaded or uploaded by this app.</span>
          </div>
        </div>
        <div className="toast-stack" aria-live="polite">
          {toasts.map((toast) => (
            <button
              className={`toast toast-${toast.tone}`}
              key={toast.id}
              type="button"
              onClick={() => dismiss(toast.id)}
            >
              {toast.message}
            </button>
          ))}
        </div>
      </ToolTemplate>
    </ErrorBoundary>
  );
}
