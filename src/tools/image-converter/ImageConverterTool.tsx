import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import FileDropzone from '../../core/components/FileDropzone';
import ToastRegion from '../../core/components/ToastRegion';
import { downloadBlob, sanitizeDownloadFileName, uniqueFileName } from '../../core/files/download';
import { validateOutputBlob } from '../../core/files/integrity';
import { formatFileSize, validateFile } from '../../core/files/validation';
import { useToast } from '../../core/hooks/useToast';
import type { UnsavedWorkContext } from '../../core/unsavedWork';
import { recordHistory } from '../../utils/history';
import {
  fitImageWithinBounds,
  getImageOutputDimensions,
  getImageOutputFileName,
  imageInputFormats,
  imageOptimizationPresets,
  imageOutputMimeTypes,
  imageOutputSignature,
  removeBackgroundColor,
  traceImageToSvg,
  type ImageOptimizationPreset,
  type ImageOutputFormat,
} from '../../utils/imageConversion';

type ImageInputStatus = 'ready' | 'invalid' | 'processing' | 'complete' | 'failed';

interface ImageInput {
  id: string;
  file: File;
  status: ImageInputStatus;
  error?: string;
}

interface ImageOutput {
  id: string;
  name: string;
  blob: Blob;
  sourceSize: number;
  width: number;
  height: number;
}

interface ConversionSettings {
  format: ImageOutputFormat;
  quality: number;
  width: string;
  height: string;
  keepAspectRatio: boolean;
  preset: ImageOptimizationPreset | 'custom';
  jpegBackground: string;
  removeBackground: boolean;
  backgroundColor: string;
  backgroundTolerance: number;
  backgroundSoftness: number;
  vectorMaxSide: number;
  vectorColors: number;
}

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('The browser could not encode this image in the selected format.'));
        },
        mimeType,
        quality,
      );
    } catch (error) {
      reject(error instanceof Error ? error : new Error('The image could not be encoded.'));
    }
  });
}

async function convertImage(
  file: File,
  settings: ConversionSettings,
): Promise<{ blob: Blob; width: number; height: number }> {
  const source = await createImageBitmap(file);
  let canvas: HTMLCanvasElement | null = null;

  try {
    if (settings.format === 'svg') {
      const dimensions = fitImageWithinBounds(
        source.width,
        source.height,
        settings.vectorMaxSide,
        settings.vectorMaxSide,
      );
      canvas = document.createElement('canvas');
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Canvas rendering is unavailable in this browser.');
      context.drawImage(source, 0, 0, dimensions.width, dimensions.height);
      const raster = context.getImageData(0, 0, dimensions.width, dimensions.height);
      if (settings.removeBackground) {
        removeBackgroundColor(
          raster.data,
          settings.backgroundColor,
          settings.backgroundTolerance,
          settings.backgroundSoftness,
        );
      }
      const svg = traceImageToSvg(
        { width: dimensions.width, height: dimensions.height, data: raster.data },
        settings.vectorColors,
      );
      const blob = new Blob([svg], { type: imageOutputMimeTypes.svg });
      const integrity = await validateOutputBlob(blob, {
        expectedMimeType: imageOutputMimeTypes.svg,
        signature: (header) => imageOutputSignature('svg', header),
      });
      if (!integrity.valid) throw new Error(integrity.message);
      return { blob, width: dimensions.width, height: dimensions.height };
    }

    const preset = settings.preset === 'custom' ? null : imageOptimizationPresets[settings.preset];
    const dimensions = preset
      ? fitImageWithinBounds(source.width, source.height, preset.width, preset.height)
      : getImageOutputDimensions(
          source.width,
          source.height,
          settings.width,
          settings.height,
          settings.keepAspectRatio,
        );
    canvas = document.createElement('canvas');
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable in this browser.');

    if (settings.format === 'jpeg') {
      context.fillStyle = settings.jpegBackground;
      context.fillRect(0, 0, dimensions.width, dimensions.height);
    }
    context.drawImage(source, 0, 0, dimensions.width, dimensions.height);
    if (settings.removeBackground && settings.format !== 'jpeg') {
      const pixels = context.getImageData(0, 0, dimensions.width, dimensions.height);
      removeBackgroundColor(
        pixels.data,
        settings.backgroundColor,
        settings.backgroundTolerance,
        settings.backgroundSoftness,
      );
      context.putImageData(pixels, 0, 0);
    }

    const blob = await canvasToBlob(
      canvas,
      imageOutputMimeTypes[settings.format],
      settings.quality,
    );
    const integrity = await validateOutputBlob(blob, {
      expectedMimeType: imageOutputMimeTypes[settings.format],
      signature: (header) => imageOutputSignature(settings.format, header),
    });
    if (!integrity.valid) throw new Error(integrity.message);

    const decoded = await createImageBitmap(blob);
    try {
      if (decoded.width !== dimensions.width || decoded.height !== dimensions.height) {
        throw new Error('The exported image dimensions do not match the requested output.');
      }
    } finally {
      decoded.close();
    }
    return { blob, width: dimensions.width, height: dimensions.height };
  } finally {
    source.close();
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

function formatDifference(sourceSize: number, outputSize: number): string {
  const difference = sourceSize - outputSize;
  if (difference > 0) return `${formatFileSize(difference)} smaller`;
  if (difference < 0) return `${formatFileSize(Math.abs(difference))} larger`;
  return 'Same file size';
}

export default function ImageConverterTool() {
  const { setUnsavedWork } = useOutletContext<UnsavedWorkContext>();
  const [inputs, setInputs] = useState<ImageInput[]>([]);
  const [outputs, setOutputs] = useState<ImageOutput[]>([]);
  const [format, setFormat] = useState<ImageOutputFormat>('webp');
  const [quality, setQuality] = useState(85);
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [keepAspectRatio, setKeepAspectRatio] = useState(true);
  const [preset, setPreset] = useState<ImageOptimizationPreset | 'custom'>('custom');
  const [jpegBackground, setJpegBackground] = useState('#ffffff');
  const [removeBackground, setRemoveBackground] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [backgroundTolerance, setBackgroundTolerance] = useState(38);
  const [backgroundSoftness, setBackgroundSoftness] = useState(22);
  const [vectorMaxSide, setVectorMaxSide] = useState(256);
  const [vectorColors, setVectorColors] = useState(12);
  const [outputName, setOutputName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [message, setMessage] = useState('');
  const { showToast, toasts, dismiss } = useToast();

  const validInputs = inputs.filter((input) => input.status !== 'invalid');
  const canProcess = validInputs.length > 0 && !isProcessing;

  async function addFiles(files: File[]): Promise<void> {
    setOutputs([]);
    setMessage('');
    const additions: ImageInput[] = [];
    for (const file of files) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const validation = await validateFile(file, { formats: imageInputFormats });
      additions.push(
        validation.valid
          ? { id, file, status: 'ready' }
          : {
              id,
              file,
              status: 'invalid',
              error: validation.issues.map((issue) => issue.message).join(' '),
            },
      );
    }
    setInputs((current) => [
      ...current.map((input) =>
        input.status === 'invalid'
          ? input
          : { ...input, status: 'ready' as const, error: undefined },
      ),
      ...additions,
    ]);
    setUnsavedWork(true);
  }

  function applyPreset(value: string): void {
    if (value === 'custom') {
      setPreset('custom');
      setWidth('');
      setHeight('');
      return;
    }
    if (value === 'web' || value === 'social-square' || value === 'social-landscape') {
      setPreset(value);
      setWidth('');
      setHeight('');
      setKeepAspectRatio(true);
    }
  }

  function clearSelection(): void {
    setInputs([]);
    setOutputs([]);
    setMessage('');
    setUnsavedWork(false);
    setConfirmClear(false);
  }

  async function processFiles(): Promise<void> {
    if (!canProcess) return;
    setIsProcessing(true);
    setOutputs([]);
    setMessage('');
    const completed: ImageOutput[] = [];
    const failures: string[] = [];
    const settings: ConversionSettings = {
      format,
      quality: quality / 100,
      width,
      height,
      keepAspectRatio,
      preset,
      jpegBackground,
      removeBackground,
      backgroundColor,
      backgroundTolerance,
      backgroundSoftness,
      vectorMaxSide,
      vectorColors,
    };

    try {
      for (let index = 0; index < validInputs.length; index += 1) {
        const input = validInputs[index];
        setInputs((current) =>
          current.map((entry) =>
            entry.id === input.id ? { ...entry, status: 'processing', error: undefined } : entry,
          ),
        );
        setMessage(
          `${settings.format === 'svg' ? 'Tracing' : 'Converting'} ${index + 1} of ${validInputs.length}: ${input.file.name}`,
        );
        try {
          const converted = await convertImage(input.file, settings);
          const defaultName = getImageOutputFileName(input.file.name, format);
          const extension = defaultName.slice(defaultName.lastIndexOf('.'));
          const requestedName = outputName.trim()
            ? `${outputName.trim()}${extension}`
            : defaultName;
          completed.push({
            id: input.id,
            name: sanitizeDownloadFileName(requestedName),
            blob: converted.blob,
            sourceSize: input.file.size,
            width: converted.width,
            height: converted.height,
          });
          setInputs((current) =>
            current.map((entry) =>
              entry.id === input.id ? { ...entry, status: 'complete', error: undefined } : entry,
            ),
          );
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : 'This image could not be converted.';
          failures.push(`${input.file.name}: ${errorMessage}`);
          setInputs((current) =>
            current.map((entry) =>
              entry.id === input.id
                ? { ...entry, status: 'failed', error: errorMessage }
                : entry,
            ),
          );
        }
      }

      const names = new Set<string>();
      const safeOutputs = completed.map((output) => {
        const name = uniqueFileName(output.name, names);
        names.add(name.toLowerCase());
        return { ...output, name };
      });
      setOutputs(safeOutputs);

      const skipped = inputs.filter((input) => input.status === 'invalid').length;
      const historyResult = recordHistory({
        type: 'conversion',
        toolId: 'image-converter',
        label: `Converted ${safeOutputs.length} image${safeOutputs.length === 1 ? '' : 's'}`,
        status:
          failures.length === 0 && skipped === 0 && safeOutputs.length > 0
            ? 'completed'
            : safeOutputs.length > 0
              ? 'partial'
              : 'failed',
        metadata: {
          format,
          inputCount: validInputs.length + skipped,
          outputCount: safeOutputs.length,
        },
      });
      if (historyResult.error) showToast(historyResult.error, 'warning');
      setUnsavedWork(inputs.length > 0);

      setMessage(
        `${safeOutputs.length} image${safeOutputs.length === 1 ? '' : 's'} converted.` +
          (failures.length > 0 ? ` ${failures.length} failed.` : '') +
          (skipped > 0 ? ` ${skipped} invalid file${skipped === 1 ? '' : 's'} skipped.` : ''),
      );
      if (failures.length > 0) showToast(failures.join(' '), 'error');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'The image batch failed.';
      const historyResult = recordHistory({
        type: 'conversion',
        toolId: 'image-converter',
        label: 'Image conversion failed',
        status: 'failed',
        metadata: { format, inputCount: inputs.length, outputCount: 0 },
      });
      if (historyResult.error) showToast(historyResult.error, 'warning');
      setMessage(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsProcessing(false);
    }
  }

  async function downloadZip(): Promise<void> {
    if (outputs.length === 0 || isZipping) return;
    setIsZipping(true);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      outputs.forEach((output) => zip.file(output.name, output.blob));
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, 'converted-images.zip');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'The ZIP file could not be created.';
      showToast(errorMessage, 'error');
    } finally {
      setIsZipping(false);
    }
  }

  return (
    <section className="image-converter tool-template" aria-labelledby="image-converter-heading">
      <h2 id="image-converter-heading">Convert and compress images</h2>
      <p className="lede">
        Convert PNG, JPEG, WebP, or GIF images to raster formats or trace them into SVG. Actual
        dimensions and file sizes are checked before download; conversion may increase file size.
      </p>
      <p className="field-note">
        GIF input converts its first frame only. JPEG does not support transparency; transparent
        areas use the selected background color.
      </p>

      <ErrorBoundary
        fallback={
          <div className="status-panel status-panel-error" role="alert">
            The image converter could not recover from an unexpected error. Reload the page and try
            again.
          </div>
        }
      >
        <FileDropzone
          accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif"
          description="PNG, JPEG, WebP, and the first frame of GIF files are processed on this device."
          disabled={isProcessing}
          onFiles={(files) => void addFiles(files)}
          title="Drop images to convert"
        />
        {inputs.length > 0 && (
          <>
            <section className="conversion-panel" aria-label="Image conversion settings">
              <fieldset>
                <legend>Output settings</legend>
                <label>
                  Output format
                  <select
                    value={format}
                    onChange={(event) => {
                      setFormat(event.target.value as ImageOutputFormat);
                      setOutputs([]);
                    }}
                    disabled={isProcessing}
                  >
                    <option value="png">PNG — lossless, transparency supported</option>
                    <option value="jpeg">JPEG — lossy, no transparency</option>
                    <option value="webp">WebP — lossy compression</option>
                    <option value="svg">SVG — pixel-traced vector shapes</option>
                  </select>
                </label>
                {(format === 'jpeg' || format === 'webp') && (
                  <label>
                    Quality: {quality}%
                    <input
                      type="range"
                      min="10"
                      max="100"
                      step="1"
                      value={quality}
                      onChange={(event) => setQuality(Number(event.target.value))}
                      disabled={isProcessing}
                    />
                  </label>
                )}
                {format === 'jpeg' && (
                  <label>
                    Background for transparent areas
                    <input
                      type="color"
                      value={jpegBackground}
                      onChange={(event) => setJpegBackground(event.target.value)}
                      disabled={isProcessing}
                    />
                  </label>
                )}
                {format === 'svg' ? (
                  <>
                    <label className="range-label">
                      Maximum trace size <output>{vectorMaxSide} px</output>
                      <input
                        type="range"
                        min="64"
                        max="512"
                        step="64"
                        value={vectorMaxSide}
                        onChange={(event) => setVectorMaxSide(Number(event.target.value))}
                        disabled={isProcessing}
                      />
                    </label>
                    <label className="range-label">
                      Vector color count <output>{vectorColors}</output>
                      <input
                        type="range"
                        min="2"
                        max="32"
                        step="1"
                        value={vectorColors}
                        onChange={(event) => setVectorColors(Number(event.target.value))}
                        disabled={isProcessing}
                      />
                    </label>
                    <p className="field-note">
                      Creates editable pixel-traced SVG shapes. Best for logos and flat artwork;
                      photos are simplified to the selected colors and trace size.
                    </p>
                  </>
                ) : (
                  <>
                    <label>
                      Optimization preset
                      <select
                        value={preset}
                        onChange={(event) => applyPreset(event.target.value)}
                        disabled={isProcessing}
                      >
                        <option value="custom">Custom dimensions</option>
                        {Object.entries(imageOptimizationPresets).map(([key, option]) => (
                          <option key={key} value={key}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    {preset === 'custom' && (
                      <>
                        <div className="image-converter-dimensions">
                          <label>
                            Width (px)
                            <input
                              type="number"
                              min="1"
                              step="1"
                              inputMode="numeric"
                              value={width}
                              onChange={(event) => setWidth(event.target.value)}
                              placeholder="Original"
                              disabled={isProcessing}
                            />
                          </label>
                          <label>
                            Height (px)
                            <input
                              type="number"
                              min="1"
                              step="1"
                              inputMode="numeric"
                              value={height}
                              onChange={(event) => setHeight(event.target.value)}
                              placeholder="Original"
                              disabled={isProcessing}
                            />
                          </label>
                        </div>
                        <label className="image-converter-aspect">
                          <input
                            type="checkbox"
                            checked={keepAspectRatio}
                            onChange={(event) => setKeepAspectRatio(event.target.checked)}
                            disabled={isProcessing}
                          />
                          Keep aspect ratio
                        </label>
                      </>
                    )}
                    <p className="field-note">
                      Presets fit images within their stated bounds without cropping or enlarging.
                      For custom dimensions, leave both fields blank to keep each original size.
                      When the aspect ratio is locked, width determines height if both values are
                      entered.
                    </p>
                  </>
                )}
                <div className="image-converter-transparency">
                  <label className="image-converter-aspect">
                    <input
                      type="checkbox"
                      checked={removeBackground}
                      onChange={(event) => setRemoveBackground(event.target.checked)}
                      disabled={isProcessing || format === 'jpeg'}
                    />
                    Make a solid-color background transparent
                  </label>
                  {removeBackground && (
                    <>
                      <label>
                        Background color to remove
                        <input
                          type="color"
                          value={backgroundColor}
                          onChange={(event) => setBackgroundColor(event.target.value)}
                          disabled={isProcessing}
                        />
                      </label>
                      <label className="range-label">
                        Color tolerance <output>{backgroundTolerance}</output>
                        <input
                          type="range"
                          min="0"
                          max="160"
                          value={backgroundTolerance}
                          onChange={(event) => setBackgroundTolerance(Number(event.target.value))}
                          disabled={isProcessing}
                        />
                      </label>
                      <label className="range-label">
                        Edge softness <output>{backgroundSoftness}</output>
                        <input
                          type="range"
                          min="0"
                          max="80"
                          value={backgroundSoftness}
                          onChange={(event) => setBackgroundSoftness(Number(event.target.value))}
                          disabled={isProcessing}
                        />
                      </label>
                      <p className="field-note">
                        This removes pixels matching the chosen color across the whole image. Choose
                        PNG, WebP, or SVG to keep the resulting transparency.
                      </p>
                    </>
                  )}
                  {format === 'jpeg' && (
                    <p className="field-note">
                      JPEG cannot store transparency. Choose PNG, WebP, or SVG to remove a
                      background.
                    </p>
                  )}
                </div>
                <label>
                  Output filename (optional)
                  <input
                    type="text"
                    value={outputName}
                    onChange={(event) => setOutputName(event.target.value)}
                    placeholder="Keep each source filename"
                    maxLength={120}
                    disabled={isProcessing}
                  />
                </label>
                <div className="button-row">
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => void processFiles()}
                    disabled={!canProcess}
                  >
                    {isProcessing
                      ? format === 'svg'
                        ? 'Tracing…'
                        : 'Converting…'
                      : format === 'svg'
                        ? `Trace ${validInputs.length} image${validInputs.length === 1 ? '' : 's'} to SVG`
                        : `Convert ${validInputs.length} image${validInputs.length === 1 ? '' : 's'}`}
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setConfirmClear(true)}
                    disabled={isProcessing}
                  >
                    Clear selection
                  </button>
                </div>
              </fieldset>
            </section>

            <section className="conversion-panel image-converter-queue" aria-label="Selected images">
              <h3>Selected images</h3>
              <ul className="queue-list">
                {inputs.map((input) => (
                  <li className="queue-item" key={input.id}>
                    <div className="queue-file">
                      <strong>{input.file.name}</strong>
                      <span>
                        {formatFileSize(input.file.size)} ·{' '}
                        {input.status === 'ready'
                          ? 'Ready'
                          : input.status === 'invalid'
                            ? 'Invalid'
                            : input.status === 'processing'
                              ? 'Converting…'
                              : input.status === 'complete'
                                ? 'Converted'
                                : 'Failed'}
                      </span>
                      {input.error && (
                        <p
                          className={`status-panel${input.status === 'invalid' || input.status === 'failed' ? ' status-panel-error' : ''}`}
                          role={input.status === 'failed' || input.status === 'invalid' ? 'alert' : 'status'}
                        >
                          {input.error}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
        {message && (
          <p className="status-panel" role="status" aria-live="polite">
            {message}
          </p>
        )}
        {outputs.length > 0 && (
          <section className="conversion-panel image-converter-results" aria-label="Converted images">
            <div className="queue-header">
              <h3>Converted files</h3>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => void downloadZip()}
                disabled={isZipping}
              >
                {isZipping ? 'Creating ZIP…' : 'Download all as ZIP'}
              </button>
            </div>
            <ul className="queue-list">
              {outputs.map((output) => (
                <li className="queue-item" key={output.id}>
                  <div className="queue-file">
                    <strong>{output.name}</strong>
                    <span>
                      {output.width} × {output.height} px · {formatFileSize(output.blob.size)} ·{' '}
                      {formatDifference(output.sourceSize, output.blob.size)}
                    </span>
                    <span>Original: {formatFileSize(output.sourceSize)}</span>
                  </div>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      try {
                        downloadBlob(output.blob, output.name);
                      } catch (error) {
                        showToast(
                          error instanceof Error ? error.message : 'The image could not be downloaded.',
                          'error',
                        );
                      }
                    }}
                  >
                    Download
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <ConfirmDialog
          open={confirmClear}
          title="Clear selected images?"
          description="This removes the selected images and generated results from this page. Original files on your device are not changed."
          confirmLabel="Clear selection"
          onCancel={() => setConfirmClear(false)}
          onConfirm={clearSelection}
        />
        <ToastRegion toasts={toasts} onDismiss={dismiss} />
      </ErrorBoundary>
    </section>
  );
}
