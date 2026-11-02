import { useState, type FormEvent } from 'react';
import { ExternalLink, Link2, Search } from 'lucide-react';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import ToastRegion from '../../core/components/ToastRegion';
import ToolTemplate from '../../core/components/ToolTemplate';
import DirectVideoDownloader from './DirectVideoDownloader';
import { useToast } from '../../core/hooks/useToast';
import { recordHistory } from '../../utils/history';
import { parseVideoUrl, type ParsedVideoUrl } from '../../utils/videoParser';
import { assessUrlSafety, type UrlSafetyAssessment } from '../../utils/urlSafety';
import UrlSafetySummary from './UrlSafetySummary';

const platformNames: Record<ParsedVideoUrl['platform'], string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
};

export default function VideoDownloaderTool() {
  const [value, setValue] = useState('');
  const [parsed, setParsed] = useState<ParsedVideoUrl | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [safetyAssessment, setSafetyAssessment] = useState<UrlSafetyAssessment | null>(null);
  const { showToast, toasts, dismiss } = useToast();

  const inspect = () => {
    const assessment = assessUrlSafety(value);
    const result = parseVideoUrl(value);
    setUrlError(null);
    setSafetyAssessment(assessment);
    setParsed(result);
    if (!assessment) {
      setUrlError('Enter an absolute website or video link beginning with http:// or https://.');
      return;
    }
    if (!result) return;
    const historyResult = recordHistory({
      type: 'tool-used',
      toolId: 'video-downloader',
      label: `Inspected ${platformNames[result.platform]} link`,
    });
    if (historyResult.error) showToast(historyResult.error, 'error');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void inspect();
  };

  return (
    <ErrorBoundary>
      <ToolTemplate
        label="Authorized media workflow"
        title="Inspect a link"
        description="Check website and video links for local warning signs, then use official sharing or download permissions for media you own or may access. This tool does not bypass access controls or remove watermarks."
      >
        <form className="video-inspector" onSubmit={handleSubmit} noValidate>
          <label htmlFor="video-url">Website or video URL</label>
          <div className="video-url-row">
            <input
              id="video-url"
              value={value}
              aria-invalid={urlError ? 'true' : undefined}
              aria-describedby={urlError ? 'video-url-error' : undefined}
              onChange={(event) => {
                setValue(event.target.value);
                setParsed(null);
                setSafetyAssessment(null);
                setUrlError(null);
              }}
              placeholder="https://www.roblox.com/ or a supported video link"
            />
            <button className="button button-primary" type="submit" disabled={value.trim() === ''}>
              <Search size={16} aria-hidden="true" /> Inspect link
            </button>
          </div>
          {urlError && (
            <p className="field-error" id="video-url-error" role="alert">
              {urlError}
            </p>
          )}
          {safetyAssessment && <UrlSafetySummary assessment={safetyAssessment} announce />}
          {parsed && (
            <section className="video-result" aria-live="polite">
              <div>
                <p className="eyebrow">
                  {platformNames[parsed.platform]} · {parsed.kind}
                </p>
                <h3>Link validated</h3>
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
            <span>
              URL checks run locally in your browser. This tool does not contact a reputation
              service, follow redirects, or scan files; a clean result is not a safety guarantee. No
              link is sent to YouTube for metadata.
            </span>
          </div>
        </form>
        <DirectVideoDownloader />
        <ToastRegion toasts={toasts} onDismiss={dismiss} />
      </ToolTemplate>
    </ErrorBoundary>
  );
}
