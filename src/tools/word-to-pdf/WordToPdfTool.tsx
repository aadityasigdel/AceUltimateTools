import { useCallback, useMemo, useState } from 'react';
import { Archive, Download, FileText, RefreshCw, Trash2 } from 'lucide-react';
import JSZip from 'jszip';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import FileDropzone from '../../core/components/FileDropzone';
import ToastRegion from '../../core/components/ToastRegion';
import { downloadBlob, uniqueFileName } from '../../core/files/download';
import { validateOutputBlob } from '../../core/files/integrity';
import {
  formatFileSize,
  validateFile,
  type SupportedFileFormat,
} from '../../core/files/validation';
import ToolTemplate from '../../core/components/ToolTemplate';
import { useToast } from '../../core/hooks/useToast';
import { convertWordToPdf, type ConversionStage } from '../../utils/wordToPdf';
import { outputFileName } from '../../utils/wordToPdfHelpers';

type FileStatus = 'validating' | 'queued' | 'converting' | 'completed' | 'error' | 'rejected';
type FileProgressStage = ConversionStage | 'checking-output';

interface QueueItem {
  id: string;
  file: File;
  status: FileStatus;
  stage?: FileProgressStage;
  error?: string;
  output?: Blob;
}

const progressStageLabels: Record<FileProgressStage, string> = {
  reading: 'Reading DOCX file',
  parsing: 'Parsing DOCX document',
  'generating-pdf': 'Generating PDF',
  'checking-output': 'Checking generated PDF',
};

const DOCX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const docxFormat: SupportedFileFormat = {
  extension: '.docx',
  mimeTypes: [DOCX_MIME_TYPE, 'application/zip'],
  matchesSignature: (bytes) =>
    bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04,
};
const pdfIntegrityRules = {
  expectedMimeType: 'application/pdf',
  signature: (header: Uint8Array, tail: Uint8Array) =>
    new TextDecoder().decode(header.subarray(0, 5)) === '%PDF-' &&
    new TextDecoder().decode(tail).includes('%%EOF'),
};
const zipIntegrityRules = {
  expectedMimeType: 'application/zip',
  signature: (header: Uint8Array) =>
    header[0] === 0x50 &&
    header[1] === 0x4b &&
    ((header[2] === 0x03 && header[3] === 0x04) || (header[2] === 0x05 && header[3] === 0x06)),
};

export default function WordToPdfTool() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPreparingZip, setIsPreparingZip] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const { toasts, showToast, dismiss } = useToast();
  const completed = useMemo(() => items.filter((item) => item.status === 'completed'), [items]);
  const processableCount = items.filter(
    (item) => item.status !== 'rejected' && item.status !== 'validating',
  ).length;
  const failedCount = items.filter((item) => item.status === 'error').length;
  const isValidating = items.some((item) => item.status === 'validating');
  const isBusy = isProcessing || isPreparingZip;
  const activeItem = items.find((item) => item.status === 'converting');
  const activityLabel = isPreparingZip
    ? 'Preparing ZIP archive'
    : activeItem?.stage
      ? progressStageLabels[activeItem.stage]
      : isProcessing
        ? 'Starting conversion'
        : 'Validating selected files';

  const addFiles = useCallback(
    async (files: File[]) => {
      const seenFiles = new Set(
        items.map((item) => `${item.file.name}:${item.file.size}:${item.file.lastModified}`),
      );
      const candidates = files.flatMap((file) => {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (seenFiles.has(key)) return [];
        seenFiles.add(key);
        return [{ id: `${file.name}-${file.lastModified}-${Math.random()}`, file }];
      });
      if (candidates.length !== files.length) {
        showToast(
          'Duplicate file selections were skipped; existing queue entries were kept.',
          'warning',
        );
      }
      if (candidates.length === 0) return;
      setItems((current) => [
        ...current,
        ...candidates.map(({ id, file }) => ({ id, file, status: 'validating' as const })),
      ]);

      const checkedFiles = await Promise.all(
        candidates.map(async ({ id, file }) => {
          try {
            const validation = await validateFile(file, { formats: [docxFormat] });
            return {
              id,
              status: validation.valid ? ('queued' as const) : ('rejected' as const),
              ...(validation.valid
                ? {}
                : { error: validation.issues.map((issue) => issue.message).join(' ') }),
            };
          } catch (error) {
            return {
              id,
              status: 'rejected' as const,
              error:
                error instanceof Error
                  ? `The file could not be validated: ${error.message}`
                  : 'The file could not be validated. Choose it again and retry.',
            };
          }
        }),
      );
      const updates = new Map(checkedFiles.map(({ id, ...update }) => [id, update]));
      setItems((current) =>
        current.map((item) => {
          const update = updates.get(item.id);
          return update ? { ...item, ...update } : item;
        }),
      );
    },
    [items, showToast],
  );

  const updateItem = (id: string, update: Partial<QueueItem>) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...update } : item)));
  };

  const processItem = async (item: QueueItem): Promise<boolean> => {
    updateItem(item.id, {
      status: 'converting',
      stage: 'reading',
      error: undefined,
      output: undefined,
    });
    try {
      const output = await convertWordToPdf(item.file, ({ stage }) => {
        updateItem(item.id, { status: 'converting', stage });
      });
      updateItem(item.id, { stage: 'checking-output' });
      const integrity = await validateOutputBlob(output, pdfIntegrityRules);
      if (!integrity.valid) throw new Error(integrity.message);
      updateItem(item.id, { status: 'completed', stage: undefined, output });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Conversion failed.';
      updateItem(item.id, { status: 'error', stage: undefined, error: message, output: undefined });
      return false;
    }
  };

  const processQueue = async (retryOnly = false, onlyId?: string) => {
    if (isBusy || isValidating) return;
    setIsProcessing(true);
    const pending = items.filter(
      (item) =>
        (!onlyId || item.id === onlyId) &&
        (retryOnly ? item.status === 'error' : item.status === 'queued'),
    );
    let successful = 0;
    let failed = 0;
    try {
      for (const item of pending) {
        if (await processItem(item)) successful += 1;
        else failed += 1;
      }
    } finally {
      setIsProcessing(false);
    }
    if (pending.length > 0) {
      showToast(
        `Processing finished: ${successful} completed, ${failed} failed.`,
        failed > 0 ? 'error' : 'success',
      );
    }
  };

  const downloadZip = async () => {
    if (isBusy || completed.length === 0) return;
    setIsPreparingZip(true);
    try {
      const zip = new JSZip();
      const usedNames = new Set<string>();
      completed.forEach((item) => {
        if (!item.output) return;
        const name = uniqueFileName(outputFileName(item.file.name), usedNames);
        usedNames.add(name.toLowerCase());
        zip.file(name, item.output);
      });
      const output = await zip.generateAsync({ type: 'blob' });
      const integrity = await validateOutputBlob(output, zipIntegrityRules);
      if (!integrity.valid) throw new Error(integrity.message);
      downloadBlob(output, 'ultimate-web-tools-pdfs.zip');
      showToast('ZIP download requested. Check your browser’s downloads.', 'success');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'The ZIP file could not be created.',
        'error',
      );
    } finally {
      setIsPreparingZip(false);
    }
  };

  return (
    <ErrorBoundary>
      <ToolTemplate
        eyebrow="Document converter"
        title="Word to PDF"
        description="Convert DOCX files locally. Basic text styling, headings, lists, tables, and hyperlinks are tested; complex layouts, headers and footers, and exact pagination may differ. Files never leave your device."
      >
        <FileDropzone
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          disabled={isBusy}
          onFiles={addFiles}
        />
        {items.length > 0 && (
          <section className="conversion-panel" aria-labelledby="queue-heading">
            <div className="queue-header">
              <div>
                <h3 id="queue-heading">Conversion queue</h3>
                <p aria-live="polite">
                  {completed.length} of {processableCount} eligible completed
                  {failedCount > 0 ? ` · ${failedCount} failed` : ''}
                  {isBusy
                    ? ` · ${activityLabel}`
                    : isValidating
                      ? ' · Validating selected files'
                      : ''}
                </p>
              </div>
              <div className="button-row">
                <button
                  className="button button-primary"
                  type="button"
                  disabled={
                    isBusy || isValidating || !items.some((item) => item.status === 'queued')
                  }
                  onClick={() => processQueue()}
                >
                  {isProcessing ? 'Converting…' : 'Convert files'}
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={isBusy || completed.length === 0}
                  onClick={downloadZip}
                >
                  <Archive size={16} aria-hidden="true" />
                  {isPreparingZip ? 'Preparing ZIP…' : 'Download ZIP'}
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmClear(true)}
                >
                  Clear selection
                </button>
              </div>
            </div>
            {(isBusy || isValidating) && (
              <div
                className="overall-progress indeterminate-progress"
                role="progressbar"
                aria-label="Word to PDF processing"
                aria-valuetext={activityLabel}
              >
                <span />
              </div>
            )}
            <ul className="queue-list">
              {items.map((item) => (
                <li className="queue-item" key={item.id}>
                  <FileText size={20} aria-hidden="true" />
                  <div className="queue-file">
                    <strong>{item.file.name}</strong>
                    <span>{formatFileSize(item.file.size)}</span>
                    <span aria-live={item.status === 'converting' ? 'polite' : undefined}>
                      {item.error ??
                        (item.status === 'validating'
                          ? 'Validating file'
                          : item.status === 'queued'
                            ? 'Ready to convert'
                            : item.status === 'converting'
                              ? item.stage
                                ? progressStageLabels[item.stage]
                                : 'Starting conversion'
                              : item.status === 'completed'
                                ? 'Conversion complete'
                                : item.status === 'error'
                                  ? 'Conversion failed'
                                  : 'Not accepted')}
                    </span>
                    {(item.status === 'validating' || item.status === 'converting') && (
                      <div
                        className="file-progress indeterminate-progress"
                        role="progressbar"
                        aria-label={`${item.file.name}: ${
                          item.status === 'validating'
                            ? 'Validating file'
                            : item.stage
                              ? progressStageLabels[item.stage]
                              : 'Starting conversion'
                        }`}
                        aria-valuetext={
                          item.status === 'validating'
                            ? 'Validating file'
                            : item.stage
                              ? progressStageLabels[item.stage]
                              : 'Starting conversion'
                        }
                      >
                        <span />
                      </div>
                    )}
                  </div>
                  {item.status === 'completed' && item.output && (
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`Download ${outputFileName(item.file.name)}`}
                      onClick={() => {
                        const output = item.output;
                        if (!output) {
                          showToast(
                            'The PDF output is no longer available. Convert the file again.',
                            'error',
                          );
                          return;
                        }
                        try {
                          downloadBlob(output, outputFileName(item.file.name));
                          showToast(
                            'PDF download requested. Check your browser’s downloads.',
                            'success',
                          );
                        } catch (error) {
                          showToast(
                            error instanceof Error
                              ? error.message
                              : 'The PDF could not be downloaded.',
                            'error',
                          );
                        }
                      }}
                    >
                      <Download size={18} aria-hidden="true" />
                    </button>
                  )}
                  {item.status === 'error' && (
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`Retry ${item.file.name}`}
                      onClick={() => processQueue(true, item.id)}
                      disabled={isBusy}
                    >
                      <RefreshCw size={18} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Remove ${item.file.name}`}
                    title="Remove file"
                    disabled={isBusy}
                    onClick={() =>
                      setItems((current) => current.filter(({ id }) => id !== item.id))
                    }
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            {items.some((item) => item.status === 'error') && (
              <button
                className="text-link retry-all"
                type="button"
                onClick={() => processQueue(true)}
                disabled={isBusy || isValidating}
              >
                Retry failed files
              </button>
            )}
          </section>
        )}
        <ToastRegion toasts={toasts} onDismiss={dismiss} />
        <ConfirmDialog
          open={confirmClear}
          title="Clear the conversion queue?"
          description="This removes selected files and any generated PDFs from this page. Original files on your device are unchanged."
          confirmLabel="Clear selection"
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => {
            setItems([]);
            setConfirmClear(false);
            showToast('Selected files and generated PDFs were cleared from this page.', 'success');
          }}
        />
      </ToolTemplate>
    </ErrorBoundary>
  );
}
