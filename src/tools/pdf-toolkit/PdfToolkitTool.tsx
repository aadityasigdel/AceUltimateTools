import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { PDFDocument } from 'pdf-lib';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import FileDropzone from '../../core/components/FileDropzone';
import ToastRegion from '../../core/components/ToastRegion';
import ToolTemplate from '../../core/components/ToolTemplate';
import { downloadBlob, sanitizeDownloadFileName, uniqueFileName } from '../../core/files/download';
import { validateOutputBlob } from '../../core/files/integrity';
import {
  formatFileSize,
  validateFile,
  type SupportedFileFormat,
} from '../../core/files/validation';
import { useToast } from '../../core/hooks/useToast';
import type { UnsavedWorkContext } from '../../core/unsavedWork';
import { recordHistory } from '../../utils/history';
import { parsePageOrder, parsePageRanges } from '../../utils/pdfToolkit';

type PdfOperation =
  | 'merge'
  | 'split'
  | 'extract'
  | 'remove'
  | 'rotate'
  | 'reorder'
  | 'watermark'
  | 'page-numbers'
  | 'crop'
  | 'optimize';

interface PdfInput {
  id: string;
  file: File;
  pageCount: number | null;
  error?: string;
}

interface PdfOutput {
  id: string;
  name: string;
  blob: Blob;
  pageCount: number;
  sourceSize: number;
}

const pdfFormat: SupportedFileFormat = {
  extension: '.pdf',
  mimeTypes: ['application/pdf', 'application/octet-stream'],
  matchesSignature: (bytes) => new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-',
};

const operationOptions: Array<{ value: PdfOperation; label: string }> = [
  { value: 'merge', label: 'Merge PDFs' },
  { value: 'split', label: 'Split into one PDF per page' },
  { value: 'extract', label: 'Extract pages' },
  { value: 'remove', label: 'Remove pages' },
  { value: 'rotate', label: 'Rotate all pages' },
  { value: 'reorder', label: 'Reorder pages' },
  { value: 'watermark', label: 'Add a text watermark' },
  { value: 'page-numbers', label: 'Add page numbers' },
  { value: 'crop', label: 'Crop visible page area' },
  { value: 'optimize', label: 'Rewrite PDF structure' },
];

const operationDescriptions: Record<PdfOperation, string> = {
  merge: 'Combine the valid PDFs in the order shown below.',
  split: 'Create a ZIP containing one PDF for each page.',
  extract: 'Create a PDF containing the selected pages in the entered order.',
  remove: 'Remove the selected pages and keep the remaining pages in order.',
  rotate: 'Rotate every page by the selected angle.',
  reorder: 'Enter every page number exactly once in the new order.',
  watermark: 'Draw text on each page. This does not secure or redact document content.',
  'page-numbers': 'Add a page number at the bottom center of every page.',
  crop: 'Change the visible crop box. Content outside the box remains in the PDF.',
  optimize: 'Rewrite the PDF structure using object streams. This may not reduce file size.',
};

async function loadPdfDocument(file: File): Promise<PDFDocument> {
  const { PDFDocument } = await import('pdf-lib');
  return PDFDocument.load(await file.arrayBuffer(), {
    updateMetadata: false,
  });
}

function createPdfBlob(bytes: Uint8Array): Blob {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: 'application/pdf' });
}

async function saveAndValidatePdf(
  document: PDFDocument,
): Promise<{ blob: Blob; pageCount: number }> {
  const bytes = await document.save({ useObjectStreams: true });
  const blob = createPdfBlob(bytes);
  const integrity = await validateOutputBlob(blob, {
    expectedMimeType: 'application/pdf',
    signature: (header, tail) =>
      new TextDecoder().decode(header.subarray(0, 5)) === '%PDF-' &&
      new TextDecoder().decode(tail).includes('%%EOF'),
  });
  if (!integrity.valid) throw new Error(integrity.message);

  const { PDFDocument } = await import('pdf-lib');
  const checked = await PDFDocument.load(await blob.arrayBuffer(), {
    updateMetadata: false,
  });
  const pageCount = checked.getPageCount();
  if (pageCount < 1) throw new Error('The generated PDF has no pages.');
  return { blob, pageCount };
}

export default function PdfToolkitTool() {
  const { setUnsavedWork } = useOutletContext<UnsavedWorkContext>();
  const [inputs, setInputs] = useState<PdfInput[]>([]);
  const [operation, setOperation] = useState<PdfOperation>('merge');
  const [pages, setPages] = useState('1');
  const [pageOrder, setPageOrder] = useState('');
  const [rotation, setRotation] = useState(90);
  const [watermarkText, setWatermarkText] = useState('DRAFT');
  const [cropMargin, setCropMargin] = useState(24);
  const [outputs, setOutputs] = useState<PdfOutput[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [message, setMessage] = useState('');
  const { showToast, toasts, dismiss } = useToast();

  const validInputs = inputs.filter((input) => input.pageCount !== null && !input.error);
  const totalPages = validInputs.reduce((total, input) => total + (input.pageCount ?? 0), 0);

  const addFiles = async (files: File[]) => {
    setIsLoading(true);
    setOutputs([]);
    setMessage('');
    const additions: PdfInput[] = [];
    for (const file of files) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const validation = await validateFile(file, { formats: [pdfFormat] });
      if (!validation.valid) {
        additions.push({
          id,
          file,
          pageCount: null,
          error: validation.issues.map((issue) => issue.message).join(' '),
        });
        continue;
      }
      try {
        const document = await loadPdfDocument(file);
        const pageCount = document.getPageCount();
        if (pageCount < 1) throw new Error('The PDF contains no pages.');
        additions.push({ id, file, pageCount });
      } catch (error) {
        additions.push({
          id,
          file,
          pageCount: null,
          error:
            error instanceof Error
              ? `This PDF could not be opened: ${error.message}`
              : 'This PDF could not be opened.',
        });
      }
    }
    setInputs((current) => [...current, ...additions]);
    setIsLoading(false);
    if (additions.length > 0) setUnsavedWork(true);
  };

  const reorderInput = (index: number, direction: -1 | 1) => {
    setInputs((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const reordered = [...current];
      [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
      return reordered;
    });
    setOutputs([]);
  };

  const clearInputs = () => {
    setInputs([]);
    setOutputs([]);
    setMessage('');
    setUnsavedWork(false);
    setConfirmClear(false);
  };

  const createPageOutput = async (
    source: PdfInput,
    pageIndices: number[],
    outputName: string,
  ): Promise<PdfOutput> => {
    const { PDFDocument } = await import('pdf-lib');
    const inputDocument = await loadPdfDocument(source.file);
    const outputDocument = await PDFDocument.create();
    const copiedPages = await outputDocument.copyPages(inputDocument, pageIndices);
    copiedPages.forEach((page) => outputDocument.addPage(page));
    const output = await saveAndValidatePdf(outputDocument);
    return {
      id: `${source.id}-${outputName}-${Math.random().toString(36).slice(2)}`,
      name: outputName,
      blob: output.blob,
      pageCount: output.pageCount,
      sourceSize: source.file.size,
    };
  };

  const processOne = async (source: PdfInput): Promise<PdfOutput[]> => {
    const document = await loadPdfDocument(source.file);
    const pageCount = document.getPageCount();
    let outputDocument = document;

    if (operation === 'split') {
      const outputsForPages: PdfOutput[] = [];
      for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        const outputName = `${source.file.name.replace(/\.pdf$/i, '')}-page-${pageIndex + 1}.pdf`;
        outputsForPages.push(await createPageOutput(source, [pageIndex], outputName));
      }
      return outputsForPages;
    }

    if (operation === 'extract' || operation === 'remove') {
      const selectedPages = parsePageRanges(pages, pageCount);
      const selectedPageSet = new Set(selectedPages);
      const pageIndices =
        operation === 'extract'
          ? selectedPages
          : Array.from({ length: pageCount }, (_, index) => index).filter(
              (index) => !selectedPageSet.has(index),
            );
      if (pageIndices.length === 0) {
        throw new Error('The operation would leave the PDF with no pages.');
      }
      const { PDFDocument } = await import('pdf-lib');
      const extracted = await PDFDocument.create();
      const copiedPages = await extracted.copyPages(document, pageIndices);
      copiedPages.forEach((page) => extracted.addPage(page));
      outputDocument = extracted;
    } else if (operation === 'reorder') {
      const order = parsePageOrder(pageOrder, pageCount);
      const { PDFDocument } = await import('pdf-lib');
      const reordered = await PDFDocument.create();
      const copiedPages = await reordered.copyPages(document, order);
      copiedPages.forEach((page) => reordered.addPage(page));
      outputDocument = reordered;
    } else if (operation === 'rotate') {
      const { degrees } = await import('pdf-lib');
      document.getPages().forEach((page) => {
        page.setRotation(degrees((page.getRotation().angle + rotation) % 360));
      });
    } else if (operation === 'watermark' || operation === 'page-numbers') {
      const { StandardFonts, degrees, rgb } = await import('pdf-lib');
      const font = await document.embedFont(StandardFonts.Helvetica);
      document.getPages().forEach((page, index) => {
        const { width, height } = page.getSize();
        const text =
          operation === 'watermark' ? watermarkText.trim() : `${index + 1} / ${pageCount}`;
        if (!text) throw new Error('Enter watermark text before processing.');
        const fontSize = operation === 'watermark' ? Math.min(42, width / 8) : 10;
        const textWidth = font.widthOfTextAtSize(text, fontSize);
        page.drawText(text, {
          x: Math.max(12, (width - textWidth) / 2),
          y: operation === 'watermark' ? height / 2 : 18,
          size: fontSize,
          font,
          color: rgb(0.45, 0.45, 0.45),
          opacity: operation === 'watermark' ? 0.35 : 1,
          rotate: operation === 'watermark' ? degrees(45) : degrees(0),
        });
      });
    } else if (operation === 'crop') {
      if (!Number.isFinite(cropMargin) || cropMargin < 0) {
        throw new Error('Crop margin must be zero or a positive number of points.');
      }
      document.getPages().forEach((page) => {
        const box = page.getCropBox();
        const width = box.width - cropMargin * 2;
        const height = box.height - cropMargin * 2;
        if (width <= 0 || height <= 0) {
          throw new Error('Crop margin is too large for at least one page.');
        }
        page.setCropBox(box.x + cropMargin, box.y + cropMargin, width, height);
      });
    }

    const output = await saveAndValidatePdf(outputDocument);
    return [
      {
        id: `${source.id}-${Math.random().toString(36).slice(2)}`,
        name: `${source.file.name.replace(/\.pdf$/i, '')}-${operation}.pdf`,
        blob: output.blob,
        pageCount: output.pageCount,
        sourceSize: source.file.size,
      },
    ];
  };

  const processFiles = async () => {
    if (validInputs.length === 0 || isProcessing) return;
    if (operation === 'merge' && validInputs.length < 2) {
      setMessage('Select at least two valid PDFs to merge.');
      return;
    }
    setIsProcessing(true);
    setOutputs([]);
    setMessage('Processing PDFs locally…');
    const completed: PdfOutput[] = [];
    const failures: string[] = [];
    try {
      if (operation === 'merge') {
        const { PDFDocument } = await import('pdf-lib');
        const merged = await PDFDocument.create();
        for (const input of validInputs) {
          const document = await loadPdfDocument(input.file);
          const pagesToCopy = await merged.copyPages(document, document.getPageIndices());
          pagesToCopy.forEach((page) => merged.addPage(page));
        }
        const output = await saveAndValidatePdf(merged);
        completed.push({
          id: `merged-${Date.now()}`,
          name: 'merged.pdf',
          blob: output.blob,
          pageCount: output.pageCount,
          sourceSize: validInputs.reduce((sum, input) => sum + input.file.size, 0),
        });
      } else {
        for (const input of validInputs) {
          try {
            completed.push(...(await processOne(input)));
          } catch (error) {
            failures.push(
              `${input.file.name}: ${
                error instanceof Error ? error.message : 'Processing failed.'
              }`,
            );
          }
        }
      }

      const seenNames = new Set<string>();
      const safeOutputs = completed.map((output) => ({
        ...output,
        name: uniqueFileName(sanitizeDownloadFileName(output.name), seenNames),
      }));
      safeOutputs.forEach((output) => seenNames.add(output.name.toLowerCase()));
      setOutputs(safeOutputs);

      const invalidCount = inputs.filter((input) => input.error).length;
      const historyResult = recordHistory({
        type: 'conversion',
        toolId: 'pdf-toolkit',
        label: `Processed ${safeOutputs.length} PDF output${safeOutputs.length === 1 ? '' : 's'}`,
        status:
          failures.length === 0 && invalidCount === 0
            ? 'completed'
            : safeOutputs.length > 0
              ? 'partial'
              : 'failed',
        metadata: {
          operation,
          inputCount: validInputs.length + invalidCount,
          outputCount: safeOutputs.length,
        },
      });
      if (historyResult.error) showToast(historyResult.error, 'warning');
      if (safeOutputs.length > 0) setUnsavedWork(false);

      const summary = [
        `${safeOutputs.length} output${safeOutputs.length === 1 ? '' : 's'} created.`,
        failures.length
          ? `${failures.length} input${failures.length === 1 ? '' : 's'} failed.`
          : '',
        inputs.some((input) => input.error) ? 'Invalid inputs were skipped.' : '',
      ]
        .filter(Boolean)
        .join(' ');
      setMessage(summary);
      if (failures.length > 0) showToast(failures.join(' '), 'error');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'The PDF operation failed.';
      const historyResult = recordHistory({
        type: 'conversion',
        toolId: 'pdf-toolkit',
        label: 'PDF operation failed',
        status: 'failed',
        metadata: { operation, inputCount: inputs.length, outputCount: 0 },
      });
      if (historyResult.error) showToast(historyResult.error, 'warning');
      setMessage(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadAll = async () => {
    if (outputs.length === 0) return;
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      outputs.forEach((output) => zip.file(output.name, output.blob));
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, 'pdf-toolkit-results.zip');
      showToast('ZIP download requested. Check your browser’s downloads.', 'success');
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'The output ZIP could not be created.';
      showToast(errorMessage, 'error');
    }
  };

  const canProcess =
    validInputs.length > 0 &&
    (operation !== 'merge' || validInputs.length > 1) &&
    (operation !== 'reorder' || validInputs.length === 1) &&
    (operation !== 'watermark' || watermarkText.trim().length > 0);

  return (
    <ErrorBoundary>
      <ToolTemplate
        label="PDF toolkit"
        title="Work with PDF pages privately"
        description="PDF files are processed locally in your browser."
      >
        <div className="pdf-tool">
          <FileDropzone
            accept=".pdf,application/pdf"
            title="Drop PDF files here"
            description="PDF files are checked and processed on this device."
            disabled={isLoading || isProcessing}
            onFiles={(files) => void addFiles(files)}
          />
          {isLoading && <p role="status">Validating and reading PDF page counts…</p>}
          {inputs.length > 0 && (
            <section className="conversion-panel" aria-label="PDF selection">
              <div className="queue-header">
                <p>
                  {validInputs.length} valid PDF{validInputs.length === 1 ? '' : 's'} · {totalPages}{' '}
                  page{totalPages === 1 ? '' : 's'}
                </p>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={isProcessing}
                  onClick={() => setConfirmClear(true)}
                >
                  Clear selection
                </button>
              </div>
              <ul className="queue-list">
                {inputs.map((input, index) => (
                  <li className="queue-item" key={input.id}>
                    <div className="queue-file">
                      <strong>{input.file.name}</strong>
                      <span>
                        {formatFileSize(input.file.size)}
                        {input.pageCount !== null ? ` · ${input.pageCount} pages` : ''}
                      </span>
                      {input.error && (
                        <p className="status-panel status-panel-error" role="alert">
                          {input.error}
                        </p>
                      )}
                    </div>
                    {operation === 'merge' && !input.error && (
                      <div className="button-row">
                        <button
                          type="button"
                          className="button button-secondary"
                          aria-label={`Move ${input.file.name} up`}
                          disabled={index === 0 || isProcessing}
                          onClick={() => reorderInput(index, -1)}
                        >
                          Move up
                        </button>
                        <button
                          type="button"
                          className="button button-secondary"
                          aria-label={`Move ${input.file.name} down`}
                          disabled={index === inputs.length - 1 || isProcessing}
                          onClick={() => reorderInput(index, 1)}
                        >
                          Move down
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className="button button-secondary"
                      disabled={isProcessing}
                      onClick={() => {
                        setInputs((current) => current.filter((entry) => entry.id !== input.id));
                        setOutputs([]);
                        setUnsavedWork(true);
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {validInputs.length > 0 && (
            <div className="conversion-panel">
              <fieldset>
                <legend>PDF operation</legend>
                <label>
                  Operation
                  <select
                    value={operation}
                    onChange={(event) => {
                      setOperation(event.target.value as PdfOperation);
                      setOutputs([]);
                      setMessage('');
                    }}
                    disabled={isProcessing}
                  >
                    {operationOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="field-note">{operationDescriptions[operation]}</p>
                {(operation === 'extract' || operation === 'remove') && (
                  <label>
                    Page numbers or ranges
                    <input
                      type="text"
                      value={pages}
                      placeholder="1, 3-5"
                      onChange={(event) => setPages(event.target.value)}
                    />
                  </label>
                )}
                {operation === 'reorder' && validInputs.length === 1 && (
                  <label>
                    Page order
                    <input
                      type="text"
                      value={pageOrder}
                      placeholder={`1, 2, …, ${validInputs[0].pageCount}`}
                      onChange={(event) => setPageOrder(event.target.value)}
                    />
                  </label>
                )}
                {operation === 'reorder' && validInputs.length > 1 && (
                  <p className="field-note" role="status">
                    Reordering applies to one PDF at a time. Remove other PDFs to continue.
                  </p>
                )}
                {operation === 'rotate' && (
                  <label>
                    Rotation
                    <select
                      value={rotation}
                      onChange={(event) => setRotation(Number(event.target.value))}
                    >
                      <option value="90">90° clockwise</option>
                      <option value="180">180°</option>
                      <option value="270">270° clockwise</option>
                    </select>
                  </label>
                )}
                {operation === 'watermark' && (
                  <label>
                    Watermark text
                    <input
                      type="text"
                      maxLength={80}
                      value={watermarkText}
                      onChange={(event) => setWatermarkText(event.target.value)}
                    />
                  </label>
                )}
                {operation === 'crop' && (
                  <label>
                    Margin to crop from each edge (points)
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={cropMargin}
                      onChange={(event) => setCropMargin(Number(event.target.value))}
                    />
                  </label>
                )}
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => void processFiles()}
                  disabled={!canProcess || isLoading || isProcessing}
                >
                  {isProcessing ? 'Processing…' : 'Process PDFs'}
                </button>
              </fieldset>
            </div>
          )}
          {message && (
            <p className="status-panel" role="status">
              {message}
            </p>
          )}
          {outputs.length > 0 && (
            <section className="conversion-panel" aria-label="PDF outputs">
              <div className="queue-header">
                <h2>Generated files</h2>
                {outputs.length > 1 && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => void downloadAll()}
                  >
                    Download all as ZIP
                  </button>
                )}
              </div>
              <ul className="queue-list">
                {outputs.map((output) => (
                  <li className="queue-item" key={output.id}>
                    <div className="queue-file">
                      <strong>{output.name}</strong>
                      <span>
                        {output.pageCount} page{output.pageCount === 1 ? '' : 's'} ·{' '}
                        {formatFileSize(output.blob.size)}
                        {operation === 'optimize' &&
                          ` · source ${formatFileSize(output.sourceSize)}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => {
                        try {
                          downloadBlob(output.blob, output.name);
                        } catch (error) {
                          showToast(
                            error instanceof Error
                              ? error.message
                              : 'The PDF download could not be started.',
                            'error',
                          );
                        }
                      }}
                    >
                      Download PDF
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ToastRegion toasts={toasts} onDismiss={dismiss} />
          <ConfirmDialog
            open={confirmClear}
            title="Clear selected PDFs?"
            description="This removes the selected PDF files and generated outputs from this page."
            confirmLabel="Clear selection"
            onCancel={() => setConfirmClear(false)}
            onConfirm={clearInputs}
          />
        </div>
      </ToolTemplate>
    </ErrorBoundary>
  );
}
