import { useCallback, useMemo, useState } from 'react';
import { Archive, Download, FileText, RefreshCw } from 'lucide-react';
import JSZip from 'jszip';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import FileDropzone from '../../core/components/FileDropzone';
import ToolTemplate from '../../core/components/ToolTemplate';
import { useToast } from '../../core/hooks/useToast';
import { convertWordToPdf } from '../../utils/wordToPdf';
import { isWordFile, outputFileName } from '../../utils/wordToPdfHelpers';

type FileStatus = 'queued' | 'converting' | 'completed' | 'error';

interface QueueItem {
  id: string;
  file: File;
  status: FileStatus;
  percent: number;
  error?: string;
  output?: Blob;
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function WordToPdfTool() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toasts, showToast, dismiss } = useToast();
  const completed = useMemo(() => items.filter((item) => item.status === 'completed'), [items]);
  const overallPercent =
    items.length === 0
      ? 0
      : Math.round(items.reduce((sum, item) => sum + item.percent, 0) / items.length);

  const addFiles = useCallback(
    (files: File[]) => {
      const accepted = files.filter(isWordFile);
      const rejected = files.length - accepted.length;
      if (rejected > 0) showToast(`${rejected} unsupported file(s) were skipped.`, 'error');
      setItems((current) => [
        ...current,
        ...accepted.map((file) => ({
          id: `${file.name}-${file.lastModified}-${Math.random()}`,
          file,
          status: 'queued' as const,
          percent: 0,
        })),
      ]);
    },
    [showToast],
  );

  const updateItem = (id: string, update: Partial<QueueItem>) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...update } : item)));
  };

  const processItem = async (item: QueueItem) => {
    updateItem(item.id, { status: 'converting', percent: 1, error: undefined });
    try {
      const output = await convertWordToPdf(item.file, (progress) => {
        updateItem(item.id, { status: progress.status, percent: progress.percent });
      });
      updateItem(item.id, { status: 'completed', percent: 100, output });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Conversion failed.';
      updateItem(item.id, { status: 'error', error: message, percent: 0 });
    }
  };

  const processQueue = async (retryOnly = false) => {
    if (isProcessing) return;
    setIsProcessing(true);
    const pending = items.filter((item) =>
      retryOnly ? item.status === 'error' : item.status === 'queued',
    );
    for (const item of pending) await processItem(item);
    setIsProcessing(false);
    if (pending.length > 0) showToast('Queue processing finished.', 'success');
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    completed.forEach((item) => {
      if (item.output) zip.file(outputFileName(item.file.name), item.output);
    });
    downloadBlob(await zip.generateAsync({ type: 'blob' }), 'ultimate-web-tools-pdfs.zip');
  };

  return (
    <ErrorBoundary>
      <ToolTemplate
        eyebrow="Document converter"
        title="Word to PDF"
        description="Convert DOCX documents locally. Files stay in this browser and never leave your device."
      >
        <FileDropzone
          accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          disabled={isProcessing}
          onFiles={addFiles}
        />
        {items.length > 0 && (
          <section className="conversion-panel" aria-labelledby="queue-heading">
            <div className="queue-header">
              <div>
                <h3 id="queue-heading">Conversion queue</h3>
                <p>
                  {completed.length} of {items.length} completed · {overallPercent}% overall
                </p>
              </div>
              <div className="button-row">
                <button
                  className="button button-primary"
                  type="button"
                  disabled={isProcessing || !items.some((item) => item.status === 'queued')}
                  onClick={() => processQueue()}
                >
                  {isProcessing ? 'Converting…' : 'Convert files'}
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={completed.length === 0}
                  onClick={downloadZip}
                >
                  <Archive size={16} aria-hidden="true" /> Download ZIP
                </button>
              </div>
            </div>
            <div
              className="overall-progress"
              aria-label={`Overall progress ${overallPercent}%`}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={overallPercent}
            >
              <span style={{ width: `${overallPercent}%` }} />
            </div>
            <ul className="queue-list">
              {items.map((item) => (
                <li className="queue-item" key={item.id}>
                  <FileText size={20} aria-hidden="true" />
                  <div className="queue-file">
                    <strong>{item.file.name}</strong>
                    <span>{item.error ?? item.status}</span>
                    <div
                      className="file-progress"
                      role="progressbar"
                      aria-label={`${item.file.name} ${item.percent}%`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.percent}
                    >
                      <span style={{ width: `${item.percent}%` }} />
                    </div>
                  </div>
                  {item.status === 'completed' && item.output && (
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`Download ${outputFileName(item.file.name)}`}
                      onClick={() => downloadBlob(item.output!, outputFileName(item.file.name))}
                    >
                      <Download size={18} aria-hidden="true" />
                    </button>
                  )}
                  {item.status === 'error' && (
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`Retry ${item.file.name}`}
                      onClick={() => processItem(item)}
                      disabled={isProcessing}
                    >
                      <RefreshCw size={18} aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {items.some((item) => item.status === 'error') && (
              <button
                className="text-link retry-all"
                type="button"
                onClick={() => processQueue(true)}
                disabled={isProcessing}
              >
                Retry failed files
              </button>
            )}
          </section>
        )}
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
