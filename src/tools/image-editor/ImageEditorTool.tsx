import {
  Download,
  FlipHorizontal,
  FlipVertical,
  Maximize2,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import FileDropzone from '../../core/components/FileDropzone';
import ToastRegion from '../../core/components/ToastRegion';
import ToolTemplate from '../../core/components/ToolTemplate';
import { downloadBlob } from '../../core/files/download';
import { validateOutputBlob } from '../../core/files/integrity';
import {
  formatFileSize,
  validateFile,
  type SupportedFileFormat,
} from '../../core/files/validation';
import { useToast } from '../../core/hooks/useToast';
import type { UnsavedWorkContext } from '../../core/unsavedWork';
import { recordHistory } from '../../utils/history';
import {
  clamp,
  createInitialState,
  defaultFilters,
  filterString,
  getRotatedDimensions,
  outputFileName,
  type ImageEditorState,
  type ImageFormat,
} from '../../utils/imageEditor';

interface HistoryState {
  past: ImageEditorState[];
  present: ImageEditorState;
  future: ImageEditorState[];
}

interface CanvasCapabilities {
  error: string | null;
  supportsFilters: boolean;
}

interface CropSelection {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

function getCanvasCapabilities(): CanvasCapabilities {
  const canvas = document.createElement('canvas');
  try {
    const context = canvas.getContext('2d');
    if (!context) {
      return {
        error:
          'This browser does not support Canvas 2D, which the image editor needs to preview images.',
        supportsFilters: false,
      };
    }
    if (typeof canvas.toBlob !== 'function') {
      return {
        error:
          'This browser does not support image export. Use a current version of a supported browser.',
        supportsFilters: 'filter' in context,
      };
    }
    if (typeof URL.createObjectURL !== 'function') {
      return {
        error: 'This browser cannot create a temporary local image preview.',
        supportsFilters: 'filter' in context,
      };
    }
    return { error: null, supportsFilters: 'filter' in context };
  } catch {
    return {
      error: 'Canvas image editing is unavailable in this browser session.',
      supportsFilters: false,
    };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

const imageFormats: readonly SupportedFileFormat[] = [
  {
    extension: '.png',
    mimeTypes: ['image/png'],
    matchesSignature: (bytes) =>
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a,
  },
  {
    extension: '.jpg',
    mimeTypes: ['image/jpeg'],
    matchesSignature: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    extension: '.jpeg',
    mimeTypes: ['image/jpeg'],
    matchesSignature: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    extension: '.webp',
    mimeTypes: ['image/webp'],
    matchesSignature: (bytes) =>
      new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF' &&
      new TextDecoder().decode(bytes.subarray(8, 12)) === 'WEBP',
  },
  {
    extension: '.gif',
    mimeTypes: ['image/gif'],
    matchesSignature: (bytes) => {
      const signature = new TextDecoder().decode(bytes.subarray(0, 6));
      return signature === 'GIF87a' || signature === 'GIF89a';
    },
  },
];

const imageOutputMimeTypes = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
} as const;

const imageOutputSignature = (format: ImageFormat) => (header: Uint8Array) => {
  if (format === 'png') {
    return (
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a
    );
  }
  if (format === 'jpeg') {
    return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  return (
    new TextDecoder().decode(header.subarray(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(header.subarray(8, 12)) === 'WEBP'
  );
};

async function getImageBlobDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    try {
      return { width: bitmap.width, height: bitmap.height };
    } finally {
      bitmap.close();
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error('The exported image could not be decoded to verify its dimensions.'));
      image.src = url;
    });
    return { width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawImage(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  state: ImageEditorState,
  outputWidth: number,
  outputHeight: number,
) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas rendering is unavailable in this browser.');
  const { crop } = state;
  const rotated = getRotatedDimensions(crop.width, crop.height, state.rotation);
  canvas.width = outputWidth;
  canvas.height = outputHeight;
  context.clearRect(0, 0, outputWidth, outputHeight);
  context.save();
  try {
    context.filter = filterString(state.filters);
    context.translate(outputWidth / 2, outputHeight / 2);
    context.rotate((state.rotation * Math.PI) / 180);
    context.scale(state.flipX ? -1 : 1, state.flipY ? -1 : 1);
    const scale = Math.min(outputWidth / rotated.width, outputHeight / rotated.height);
    context.drawImage(
      image,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      (-crop.width * scale) / 2,
      (-crop.height * scale) / 2,
      crop.width * scale,
      crop.height * scale,
    );
  } finally {
    context.restore();
  }
}

export default function ImageEditorTool() {
  const { setUnsavedWork } = useOutletContext<UnsavedWorkContext>();
  const [canvasCapabilities] = useState(getCanvasCapabilities);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const imageLoadId = useRef(0);
  const [previewSize, setPreviewSize] = useState({ width: 0, height: 0 });
  const [fileName, setFileName] = useState('');
  const [exportName, setExportName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [imageUrl, setImageUrl] = useState('');
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [history, setHistory] = useState<HistoryState | null>(null);
  const [selectedCropRatio, setSelectedCropRatio] = useState('');
  const [cropSelection, setCropSelection] = useState<CropSelection | null>(null);
  const [format, setFormat] = useState<ImageFormat>('png');
  const [quality, setQuality] = useState(0.9);
  const [lockAspect, setLockAspect] = useState(true);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [hasUnexportedChanges, setHasUnexportedChanges] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const { showToast, toasts, dismiss } = useToast();

  const state = history?.present;
  const crop = state?.crop;
  const outputDimensions =
    crop && state ? getRotatedDimensions(crop.width, crop.height, state.rotation) : null;
  const resizedOutputDimensions =
    outputDimensions && state
      ? {
          width: Math.max(1, Math.round((outputDimensions.width * state.resizeWidthPercent) / 100)),
          height: Math.max(
            1,
            Math.round((outputDimensions.height * state.resizeHeightPercent) / 100),
          ),
        }
      : null;
  const canResetEdits =
    state !== undefined &&
    (state.crop.x !== 0 ||
      state.crop.y !== 0 ||
      state.crop.width !== imageSize.width ||
      state.crop.height !== imageSize.height ||
      state.filters.brightness !== defaultFilters.brightness ||
      state.filters.contrast !== defaultFilters.contrast ||
      state.filters.saturation !== defaultFilters.saturation ||
      state.filters.grayscale !== defaultFilters.grayscale ||
      state.filters.sepia !== defaultFilters.sepia ||
      state.flipX ||
      state.flipY ||
      state.panX !== 0 ||
      state.panY !== 0 ||
      state.rotation !== 0 ||
      state.resizeWidthPercent !== 100 ||
      state.resizeHeightPercent !== 100 ||
      !state.lockResizeAspect ||
      state.zoom !== 1);

  const render = useCallback(() => {
    if (!canvasRef.current || !imageRef.current || !state || !crop) return;
    const rotated = getRotatedDimensions(crop.width, crop.height, state.rotation);
    const scale = Math.min(1, 900 / rotated.width, 620 / rotated.height);
    const previewWidth = Math.max(1, Math.round(rotated.width * scale));
    const previewHeight = Math.max(1, Math.round(rotated.height * scale));
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    setPreviewSize((current) =>
      current.width === previewWidth && current.height === previewHeight
        ? current
        : { width: previewWidth, height: previewHeight },
    );
    try {
      drawImage(
        canvasRef.current,
        imageRef.current,
        state,
        Math.max(1, Math.round(previewWidth * pixelRatio)),
        Math.max(1, Math.round(previewHeight * pixelRatio)),
      );
      canvasRef.current.style.width = `${previewWidth}px`;
      canvasRef.current.style.height = `${previewHeight}px`;
      setPreviewError(null);
    } catch {
      setPreviewError(
        'The preview could not be rendered. Try choosing a smaller image or another browser.',
      );
    }
  }, [crop, state]);

  useEffect(() => {
    render();
  }, [render]);

  useEffect(
    () => () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    },
    [imageUrl],
  );

  const updateState = (next: ImageEditorState) => {
    setHasUnexportedChanges(true);
    setUnsavedWork(true);
    setHistory((current) =>
      current ? { past: [...current.past, current.present], present: next, future: [] } : current,
    );
  };

  const loadImage = async (file: File) => {
    const requestId = ++imageLoadId.current;
    setIsLoadingImage(true);
    let validation;
    try {
      validation = await validateFile(file, { formats: imageFormats });
    } catch (error) {
      if (requestId !== imageLoadId.current) return;
      setIsLoadingImage(false);
      showToast(
        error instanceof Error
          ? `The image could not be validated: ${error.message}`
          : 'The image could not be validated.',
        'error',
      );
      return;
    }
    if (requestId !== imageLoadId.current) return;
    if (!validation.valid) {
      setIsLoadingImage(false);
      showToast(validation.issues.map((issue) => issue.message).join(' '), 'error');
      return;
    }
    let url: string;
    try {
      url = URL.createObjectURL(file);
    } catch (error) {
      setIsLoadingImage(false);
      showToast(
        error instanceof Error ? error.message : 'The image preview could not be created.',
        'error',
      );
      return;
    }
    const image = new Image();
    image.onload = () => {
      if (requestId !== imageLoadId.current) {
        URL.revokeObjectURL(url);
        return;
      }
      if (image.naturalWidth === 0 || image.naturalHeight === 0) {
        URL.revokeObjectURL(url);
        setIsLoadingImage(false);
        showToast('This image has invalid dimensions and could not be decoded.', 'error');
        return;
      }
      imageRef.current = image;
      setIsLoadingImage(false);
      setImageUrl(url);
      setFileName(file.name);
      setExportName('');
      setFileSize(file.size);
      setImageSize({ width: image.naturalWidth, height: image.naturalHeight });
      setPreviewError(null);
      setHistory({
        past: [],
        present: createInitialState(image.naturalWidth, image.naturalHeight),
        future: [],
      });
      setHasUnexportedChanges(false);
      setUnsavedWork(false);
      showToast('Image loaded locally.', 'success');
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (requestId !== imageLoadId.current) return;
      setIsLoadingImage(false);
      showToast('This image could not be decoded.', 'error');
    };
    image.src = url;
  };

  const clearImage = () => {
    imageLoadId.current += 1;
    imageRef.current = null;
    setImageUrl('');
    setFileName('');
    setExportName('');
    setCropSelection(null);
    setFileSize(0);
    setImageSize({ width: 0, height: 0 });
    setHistory(null);
    setPreviewError(null);
    setIsLoadingImage(false);
    setHasUnexportedChanges(false);
    setUnsavedWork(false);
  };

  const updateCrop = (key: 'width' | 'height', value: number) => {
    if (!state || !crop) return;
    const ratio = crop.width / crop.height;
    const nextValue = Math.max(1, Math.round(value));
    const next = { ...crop, [key]: nextValue };
    if (lockAspect) {
      if (key === 'width')
        next.height = clamp(Math.round(nextValue / ratio), 1, imageSize.height - crop.y);
      else next.width = clamp(Math.round(nextValue * ratio), 1, imageSize.width - crop.x);
    }
    next.width = clamp(next.width, 1, imageSize.width - next.x);
    next.height = clamp(next.height, 1, imageSize.height - next.y);
    updateState({ ...state, crop: next });
  };

  const applyCropAspectRatio = (ratio: number) => {
    if (!state || !crop) return;
    let width = crop.width;
    let height = crop.height;
    if (width / height > ratio) width = Math.max(1, Math.floor(height * ratio));
    else height = Math.max(1, Math.floor(width / ratio));
    const nextCrop = {
      x: crop.x + Math.floor((crop.width - width) / 2),
      y: crop.y + Math.floor((crop.height - height) / 2),
      width,
      height,
    };
    updateState({ ...state, crop: nextCrop });
    setLockAspect(true);
  };

  const cropAspectOptions = [
    { value: '1:1', ratio: 1 },
    { value: '4:3', ratio: 4 / 3 },
    { value: '3:2', ratio: 3 / 2 },
    { value: '16:9', ratio: 16 / 9 },
    ...(imageSize.width > 0 && imageSize.height > 0
      ? [{ value: 'Original', ratio: imageSize.width / imageSize.height }]
      : []),
  ];

  const updateCropPosition = (key: 'x' | 'y', value: number) => {
    if (!state || !crop) return;
    const next = {
      ...crop,
      [key]: clamp(
        Math.round(value),
        0,
        key === 'x' ? imageSize.width - crop.width : imageSize.height - crop.height,
      ),
    };
    updateState({ ...state, crop: next });
  };

  const getCropSelectionPoint = (
    normalizedX: number,
    normalizedY: number,
    sourceCrop: ImageEditorState['crop'],
    editorState: ImageEditorState,
  ) => {
    const rotated = getRotatedDimensions(sourceCrop.width, sourceCrop.height, editorState.rotation);
    const x = normalizedX * rotated.width - rotated.width / 2;
    const y = normalizedY * rotated.height - rotated.height / 2;
    const radians = (editorState.rotation * Math.PI) / 180;
    let sourceX = x * Math.cos(radians) + y * Math.sin(radians);
    let sourceY = -x * Math.sin(radians) + y * Math.cos(radians);
    if (editorState.flipX) sourceX = -sourceX;
    if (editorState.flipY) sourceY = -sourceY;

    return {
      x: clamp(Math.round(sourceX + sourceCrop.width / 2), 0, sourceCrop.width),
      y: clamp(Math.round(sourceY + sourceCrop.height / 2), 0, sourceCrop.height),
    };
  };

  const getPreviewPointerPosition = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp((event.clientX - bounds.left) / Math.max(1, bounds.width), 0, 1),
      y: clamp((event.clientY - bounds.top) / Math.max(1, bounds.height), 0, 1),
    };
  };

  const startCropSelection = (event: PointerEvent<HTMLDivElement>) => {
    if (!crop || !state || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getPreviewPointerPosition(event);
    setCropSelection({
      startX: point.x,
      startY: point.y,
      currentX: point.x,
      currentY: point.y,
    });
  };

  const moveCropSelection = (event: PointerEvent<HTMLDivElement>) => {
    if (!cropSelection) return;
    const point = getPreviewPointerPosition(event);
    setCropSelection((selection) =>
      selection ? { ...selection, currentX: point.x, currentY: point.y } : selection,
    );
  };

  const finishCropSelection = (event: PointerEvent<HTMLDivElement>) => {
    if (!cropSelection || !crop || !state) return;
    const point = getPreviewPointerPosition(event);
    const start = getCropSelectionPoint(cropSelection.startX, cropSelection.startY, crop, state);
    const end = getCropSelectionPoint(point.x, point.y, crop, state);
    const left = Math.min(start.x, end.x);
    const top = Math.min(start.y, end.y);
    const width = Math.abs(end.x - start.x);
    const height = Math.abs(end.y - start.y);
    setCropSelection(null);
    if (width < 1 || height < 1) return;
    updateState({
      ...state,
      crop: {
        x: crop.x + left,
        y: crop.y + top,
        width,
        height,
      },
    });
  };

  const changeFilter = (key: keyof typeof defaultFilters, value: number) => {
    if (!state) return;
    updateState({ ...state, filters: { ...state.filters, [key]: value } });
  };

  const rotate = (amount: number) => {
    if (!state) return;
    updateState({ ...state, rotation: state.rotation + amount });
  };

  const undo = () => {
    if (!history || history.past.length === 0) return;
    setHasUnexportedChanges(true);
    setUnsavedWork(true);
    setHistory((current) =>
      current && current.past.length > 0
        ? {
            past: current.past.slice(0, -1),
            present: current.past[current.past.length - 1],
            future: [current.present, ...current.future],
          }
        : current,
    );
  };

  const redo = () => {
    if (!history || history.future.length === 0) return;
    setHasUnexportedChanges(true);
    setUnsavedWork(true);
    setHistory((current) =>
      current && current.future.length > 0
        ? {
            past: [...current.past, current.present],
            present: current.future[0],
            future: current.future.slice(1),
          }
        : current,
    );
  };

  const resetEdits = () => {
    if (!state || !canResetEdits) return;
    updateState(createInitialState(imageSize.width, imageSize.height));
    setLockAspect(true);
    setSelectedCropRatio('');
  };

  const exportImage = () => {
    if (!imageRef.current || !state || !crop) return;
    const dimensions = getRotatedDimensions(crop.width, crop.height, state.rotation);
    const outputWidth = Math.max(
      1,
      Math.round((dimensions.width * state.resizeWidthPercent) / 100),
    );
    const outputHeight = Math.max(
      1,
      Math.round((dimensions.height * state.resizeHeightPercent) / 100),
    );
    const output = document.createElement('canvas');
    try {
      if (typeof output.toBlob !== 'function') {
        throw new Error('This browser does not support image export. Try a current browser.');
      }
      drawImage(output, imageRef.current, state, outputWidth, outputHeight);
      output.toBlob(
        (blob) => {
          void (async () => {
            try {
              if (!blob) throw new Error('The image could not be exported.');
              const integrity = await validateOutputBlob(blob, {
                expectedMimeType: imageOutputMimeTypes[format],
                signature: imageOutputSignature(format),
              });
              if (!integrity.valid) throw new Error(integrity.message);
              const actualDimensions = await getImageBlobDimensions(blob);
              if (
                actualDimensions.width !== outputWidth ||
                actualDimensions.height !== outputHeight
              ) {
                throw new Error(
                  `The exported image dimensions are ${actualDimensions.width} × ${actualDimensions.height} px, but ${outputWidth} × ${outputHeight} px were requested.`,
                );
              }
              downloadBlob(blob, outputFileName(exportName.trim() || fileName, format));
              setHasUnexportedChanges(false);
              setUnsavedWork(false);
              const historyResult = recordHistory({
                type: 'image-export',
                toolId: 'image-editor',
                label: 'Exported an image',
              });
              if (historyResult.error) showToast(historyResult.error, 'warning');
              showToast('Image download requested. Check your browser’s downloads.', 'success');
            } catch (error) {
              showToast(
                error instanceof Error ? error.message : 'The image could not be exported.',
                'error',
              );
            } finally {
              output.width = 0;
              output.height = 0;
            }
          })();
        },
        imageOutputMimeTypes[format],
        format === 'png' ? undefined : quality,
      );
    } catch (error) {
      output.width = 0;
      output.height = 0;
      showToast(
        error instanceof Error ? error.message : 'The image could not be exported.',
        'error',
      );
    }
  };

  return (
    <ErrorBoundary>
      <ToolTemplate
        label="Image editor"
        title="Edit images privately"
        description="Everything runs locally in your browser. Upload an image to begin."
      >
        {!state && (
          <>
            {canvasCapabilities.error && (
              <div className="status-panel status-panel-error" role="alert">
                <p>{canvasCapabilities.error}</p>
                <p>Other tools remain available. Try this editor in a current desktop browser.</p>
              </div>
            )}
            <FileDropzone
              accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif"
              title="Drop an image here"
              description="PNG, JPEG, WebP, and GIF files are supported."
              disabled={isLoadingImage || Boolean(canvasCapabilities.error)}
              onFiles={(files) => {
                if (files.length > 1) {
                  showToast(
                    'The editor loads one image at a time. Only the first selected file was checked.',
                    'warning',
                  );
                }
                if (files[0]) void loadImage(files[0]);
              }}
            />
            {isLoadingImage && <p role="status">Validating and decoding image…</p>}
          </>
        )}
        {state && crop && (
          <div className="image-editor">
            <div className="editor-toolbar" aria-label="Image actions">
              <button
                className="icon-button"
                type="button"
                aria-label="Undo"
                disabled={!history?.past.length}
                onClick={undo}
              >
                <Undo2 size={18} />
              </button>
              <button
                className="icon-button"
                type="button"
                aria-label="Redo"
                disabled={!history?.future.length}
                onClick={redo}
              >
                <Redo2 size={18} />
              </button>
              <button
                className="icon-button"
                type="button"
                aria-label="Fit image to screen"
                onClick={() => updateState({ ...state, zoom: 1, panX: 0, panY: 0 })}
              >
                <Maximize2 size={18} />
              </button>
              <button
                className="icon-button"
                type="button"
                aria-label="Rotate left"
                onClick={() => rotate(-90)}
              >
                <RotateCcw size={18} />
              </button>
              <button
                className="icon-button"
                type="button"
                aria-label="Rotate right"
                onClick={() => rotate(90)}
              >
                <RotateCw size={18} />
              </button>
              <button
                className="icon-button"
                type="button"
                aria-label="Flip horizontally"
                onClick={() => updateState({ ...state, flipX: !state.flipX })}
              >
                <FlipHorizontal size={18} />
              </button>
              <button
                className="icon-button"
                type="button"
                aria-label="Flip vertically"
                onClick={() => updateState({ ...state, flipY: !state.flipY })}
              >
                <FlipVertical size={18} />
              </button>
              <button
                className="button button-secondary"
                type="button"
                disabled={!canResetEdits}
                onClick={resetEdits}
              >
                <RefreshCw size={16} aria-hidden="true" /> Reset edits
              </button>
              <button
                className="button button-secondary editor-replace"
                type="button"
                onClick={() => {
                  if (hasUnexportedChanges) setConfirmReplace(true);
                  else clearImage();
                }}
              >
                Choose another image
              </button>
            </div>
            <div className="canvas-stage">
              {previewError && (
                <p className="status-panel status-panel-error" role="alert">
                  {previewError}
                </p>
              )}
              <p>
                {imageSize.width} × {imageSize.height} px · {formatFileSize(fileSize)}
              </p>
              <p className="field-note">
                Drag on the preview to select a crop. Use the crop fields below for precise or
                keyboard-accessible adjustments.
              </p>
              <div
                className="canvas-interaction"
                role="group"
                aria-label="Image preview. Drag to select a crop."
                onPointerDown={startCropSelection}
                onPointerMove={moveCropSelection}
                onPointerUp={finishCropSelection}
                onPointerCancel={() => setCropSelection(null)}
                style={{
                  width: previewSize.width || undefined,
                  height: previewSize.height || undefined,
                  transform: `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`,
                }}
              >
                <canvas
                  ref={canvasRef}
                  aria-label={`Preview of ${fileName}`}
                  aria-description="Checkerboard areas indicate transparency."
                  role="img"
                />
                {cropSelection && (
                  <span
                    className="crop-selection"
                    aria-hidden="true"
                    style={{
                      left: `${Math.min(cropSelection.startX, cropSelection.currentX) * 100}%`,
                      top: `${Math.min(cropSelection.startY, cropSelection.currentY) * 100}%`,
                      width: `${Math.abs(cropSelection.currentX - cropSelection.startX) * 100}%`,
                      height: `${Math.abs(cropSelection.currentY - cropSelection.startY) * 100}%`,
                    }}
                  />
                )}
              </div>
            </div>
            <div className="editor-controls">
              <fieldset>
                <legend>Crop and resize</legend>
                <label>
                  Crop aspect ratio
                  <select
                    value={selectedCropRatio}
                    onChange={(event) => {
                      const selected = cropAspectOptions.find(
                        (option) => option.value === event.target.value,
                      );
                      if (selected) applyCropAspectRatio(selected.ratio);
                      setSelectedCropRatio('');
                    }}
                  >
                    <option value="">Choose a ratio</option>
                    {cropAspectOptions.map((option, index) => {
                      if (
                        option.value === 'Original' &&
                        cropAspectOptions
                          .slice(0, index)
                          .some((preset) => Math.abs(preset.ratio - option.ratio) < 0.002)
                      ) {
                        return null;
                      }
                      return (
                        <option value={option.value} key={option.value}>
                          {option.value}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <label>
                  X position{' '}
                  <input
                    type="number"
                    min="0"
                    max={imageSize.width - crop.width}
                    value={crop.x}
                    onChange={(event) => updateCropPosition('x', Number(event.target.value))}
                  />
                </label>
                <label>
                  Y position{' '}
                  <input
                    type="number"
                    min="0"
                    max={imageSize.height - crop.height}
                    value={crop.y}
                    onChange={(event) => updateCropPosition('y', Number(event.target.value))}
                  />
                </label>
                <label>
                  Width{' '}
                  <input
                    type="number"
                    min="1"
                    max={imageSize.width}
                    value={crop.width}
                    onChange={(event) => updateCrop('width', Number(event.target.value))}
                  />
                </label>
                <label>
                  Height{' '}
                  <input
                    type="number"
                    min="1"
                    max={imageSize.height}
                    value={crop.height}
                    onChange={(event) => updateCrop('height', Number(event.target.value))}
                  />
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={lockAspect}
                    onChange={(event) => setLockAspect(event.target.checked)}
                  />{' '}
                  Lock aspect ratio
                </label>
              </fieldset>
              <fieldset>
                <legend>View</legend>
                <label className="range-label">
                  Zoom <output>{Math.round(state.zoom * 100)}%</output>
                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.05"
                    value={state.zoom}
                    onChange={(event) =>
                      updateState({ ...state, zoom: Number(event.target.value) })
                    }
                  />
                </label>
                <label className="range-label">
                  Pan horizontal <output>{state.panX}px</output>
                  <input
                    type="range"
                    min="-200"
                    max="200"
                    value={state.panX}
                    onChange={(event) =>
                      updateState({ ...state, panX: Number(event.target.value) })
                    }
                  />
                </label>
                <label className="range-label">
                  Pan vertical <output>{state.panY}px</output>
                  <input
                    type="range"
                    min="-200"
                    max="200"
                    value={state.panY}
                    onChange={(event) =>
                      updateState({ ...state, panY: Number(event.target.value) })
                    }
                  />
                </label>
              </fieldset>
              <fieldset>
                <legend>Adjustments</legend>
                {!canvasCapabilities.supportsFilters && (
                  <p className="field-note" role="status">
                    Canvas filters are unavailable in this browser; adjustment controls are
                    disabled.
                  </p>
                )}
                {(
                  [
                    ['brightness', 'Brightness', 0, 200],
                    ['contrast', 'Contrast', 0, 200],
                    ['saturation', 'Saturation', 0, 200],
                    ['grayscale', 'Grayscale', 0, 100],
                    ['sepia', 'Sepia', 0, 100],
                  ] as const
                ).map(([key, label, min, max]) => (
                  <label className="range-label" key={key}>
                    {label} <output>{state.filters[key]}%</output>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={state.filters[key]}
                      disabled={!canvasCapabilities.supportsFilters}
                      onChange={(event) => changeFilter(key, Number(event.target.value))}
                    />
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>Export</legend>
                <label>
                  File name (without extension)
                  <input
                    type="text"
                    value={exportName || fileName.replace(/\.[^/.]+$/, '')}
                    maxLength={120}
                    onChange={(event) => setExportName(event.target.value)}
                  />
                </label>
                <label>
                  Output width (px)
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={resizedOutputDimensions?.width ?? ''}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      if (outputDimensions && Number.isFinite(value) && value > 0) {
                        const resizeWidthPercent =
                          (Math.max(1, Math.round(value)) / outputDimensions.width) * 100;
                        updateState({
                          ...state,
                          resizeWidthPercent,
                          resizeHeightPercent: state.lockResizeAspect
                            ? resizeWidthPercent
                            : state.resizeHeightPercent,
                        });
                      }
                    }}
                  />
                </label>
                <label>
                  Output height (px)
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={resizedOutputDimensions?.height ?? ''}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      if (outputDimensions && Number.isFinite(value) && value > 0) {
                        const resizeHeightPercent =
                          (Math.max(1, Math.round(value)) / outputDimensions.height) * 100;
                        updateState({
                          ...state,
                          resizeHeightPercent,
                          resizeWidthPercent: state.lockResizeAspect
                            ? resizeHeightPercent
                            : state.resizeWidthPercent,
                        });
                      }
                    }}
                  />
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={state.lockResizeAspect}
                    onChange={(event) =>
                      updateState({ ...state, lockResizeAspect: event.target.checked })
                    }
                  />{' '}
                  Lock output aspect ratio
                </label>
                <label>
                  Scale both dimensions (%)
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={
                      state.resizeWidthPercent === state.resizeHeightPercent
                        ? Math.round(state.resizeWidthPercent)
                        : ''
                    }
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      if (Number.isFinite(value) && value > 0) {
                        const resizePercent = Math.max(1, Math.round(value));
                        updateState({
                          ...state,
                          resizeWidthPercent: resizePercent,
                          resizeHeightPercent: resizePercent,
                        });
                      }
                    }}
                  />
                </label>
                <p className="field-note" aria-live="polite">
                  Output dimensions: {resizedOutputDimensions?.width} ×{' '}
                  {resizedOutputDimensions?.height} px
                </p>
                <label>
                  Format{' '}
                  <select
                    value={format}
                    onChange={(event) => setFormat(event.target.value as ImageFormat)}
                  >
                    <option value="png">PNG</option>
                    <option value="jpeg">JPEG</option>
                    <option value="webp">WebP</option>
                  </select>
                </label>
                {format !== 'png' && (
                  <label className="range-label">
                    Quality <output>{Math.round(quality * 100)}%</output>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={quality}
                      onChange={(event) => setQuality(Number(event.target.value))}
                    />
                  </label>
                )}
                <button className="button button-primary" type="button" onClick={exportImage}>
                  <Download size={16} /> Export image
                </button>
              </fieldset>
            </div>
          </div>
        )}
        <ToastRegion toasts={toasts} onDismiss={dismiss} />
        <ConfirmDialog
          open={confirmReplace}
          title="Discard image edits?"
          description="Choosing another image removes the current edits from this page. Export them first if you want to keep a copy."
          confirmLabel="Discard edits"
          onCancel={() => setConfirmReplace(false)}
          onConfirm={() => {
            clearImage();
            setConfirmReplace(false);
          }}
        />
      </ToolTemplate>
    </ErrorBoundary>
  );
}
