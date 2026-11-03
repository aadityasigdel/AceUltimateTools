import {
  ArrowDown,
  ArrowUp,
  Brush,
  Circle,
  Copy,
  Crop,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  Minus,
  Maximize2,
  MousePointer2,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Square,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react';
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
  addEditorElement,
  addEditorLayer,
  clamp,
  createEditorLayer,
  createInitialState,
  defaultFilters,
  duplicateEditorLayer,
  editorBlendModes,
  filterString,
  getRotatedDimensions,
  isEditorBlendMode,
  moveEditorLayer,
  outputFileName,
  removeEditorLayer,
  removeEditorElement,
  updateEditorLayer,
  updateEditorElement,
  updateEditorText,
  type EditorElement,
  type EditorImage,
  type EditorLayer,
  type EditorPoint,
  type EditorTool,
  type ImageEditorState,
  type ImageFormat,
} from '../../utils/imageEditor';

const MAX_HISTORY_ENTRIES = 50;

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

interface AnnotationPreview {
  layerId: string;
  element: EditorElement;
  replaceTextId?: string;
  replaceElementIndex?: number;
}

interface TextDraft {
  layerId: string;
  element: Extract<EditorElement, { type: 'text' }>;
  replaceTextId?: string;
}

interface TextGesture {
  layerId: string;
  element: Extract<EditorElement, { type: 'text' }>;
  startPoint: EditorPoint;
  startNormalized: EditorPoint;
  mode: 'move' | 'resize';
}

interface SelectedElement {
  layerId: string;
  index: number;
}

const editorPanels = ['Transform', 'View', 'Layers', 'Draw', 'Adjust', 'Export'] as const;
type EditorPanel = (typeof editorPanels)[number];

const textFontOptions = [
  { label: 'Aptos / Segoe UI', value: 'Aptos, Segoe UI, sans-serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Verdana', value: 'Verdana, sans-serif' },
  { label: 'Trebuchet MS', value: '"Trebuchet MS", sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'Courier New', value: '"Courier New", monospace' },
] as const;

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
  previewElement: AnnotationPreview | null = null,
  imageAssets: Map<string, HTMLImageElement> = new Map(),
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
    context.filter = 'none';
    const layers = previewElement
      ? state.layers.map((layer) =>
          layer.id === previewElement.layerId
            ? {
                ...layer,
                elements:
                  previewElement.replaceElementIndex !== undefined
                    ? layer.elements.map((element, index) =>
                        index === previewElement.replaceElementIndex
                          ? previewElement.element
                          : element,
                      )
                    : previewElement.replaceTextId
                      ? layer.elements.map((element) =>
                          element.type === 'text' &&
                          previewElement.element.type === 'text' &&
                          element.id === previewElement.replaceTextId
                            ? previewElement.element
                            : element,
                        )
                      : [...layer.elements, previewElement.element],
              }
            : layer,
        )
      : state.layers;
    for (const layer of layers) {
      if (!layer.visible || layer.opacity <= 0) continue;
      context.save();
      context.globalAlpha = layer.opacity;
      context.globalCompositeOperation = layer.blendMode;
      context.beginPath();
      context.rect(-crop.width / 2, -crop.height / 2, crop.width, crop.height);
      context.clip();
      for (const element of layer.elements) {
        drawEditorElement(context, element, crop, scale, imageAssets);
      }
      context.restore();
    }
  } finally {
    context.restore();
  }
}

function drawEditorElement(
  context: CanvasRenderingContext2D,
  element: EditorElement,
  crop: ImageEditorState['crop'],
  scale: number,
  imageAssets: Map<string, HTMLImageElement>,
): void {
  const toCanvas = (point: EditorPoint) => ({
    x: (point.x - crop.x - crop.width / 2) * scale,
    y: (point.y - crop.y - crop.height / 2) * scale,
  });
  context.save();
  try {
    if (element.type === 'stroke') {
      if (element.points.length === 0) return;
      context.strokeStyle = element.color;
      context.fillStyle = element.color;
      context.lineWidth = element.width * scale;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      const first = toCanvas(element.points[0]);
      if (element.points.length === 1) {
        context.beginPath();
        context.arc(first.x, first.y, Math.max(0.5, (element.width * scale) / 2), 0, Math.PI * 2);
        context.fill();
      } else {
        context.beginPath();
        context.moveTo(first.x, first.y);
        for (const point of element.points.slice(1)) {
          const next = toCanvas(point);
          context.lineTo(next.x, next.y);
        }
        context.stroke();
      }
      return;
    }

    if (element.type === 'text') {
      const point = toCanvas(element);
      context.fillStyle = element.color;
      context.font = `${element.bold ? '700' : '400'} ${Math.max(1, element.fontSize * scale)}px ${element.fontFamily}`;
      context.textBaseline = 'top';
      context.fillText(element.text, point.x, point.y);
      return;
    }

    if (element.type === 'image') {
      const image = imageAssets.get(element.source);
      if (!image) return;
      const point = toCanvas({ x: element.x, y: element.y });
      context.drawImage(image, point.x, point.y, element.width * scale, element.height * scale);
      return;
    }

    const start = toCanvas({ x: element.x, y: element.y });
    const width = element.width * scale;
    const height = element.height * scale;
    context.strokeStyle = element.strokeColor;
    context.lineWidth = Math.max(1, element.strokeWidth * scale);
    if (element.shape === 'line') {
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(start.x + width, start.y + height);
    } else if (element.shape === 'ellipse') {
      context.beginPath();
      context.ellipse(
        start.x + width / 2,
        start.y + height / 2,
        Math.abs(width / 2),
        Math.abs(height / 2),
        0,
        0,
        Math.PI * 2,
      );
    } else {
      context.beginPath();
      context.rect(start.x, start.y, width, height);
    }
    if (element.fillColor) {
      context.fillStyle = element.fillColor;
      context.fill();
    }
    context.stroke();
  } finally {
    context.restore();
  }
}

function getTextBounds(
  context: CanvasRenderingContext2D,
  element: Extract<EditorElement, { type: 'text' }>,
) {
  context.save();
  context.font = `${element.bold ? '700' : '400'} ${element.fontSize}px ${element.fontFamily}`;
  const width = context.measureText(element.text).width;
  context.restore();
  return {
    x: element.x,
    y: element.y,
    width: Math.max(width, element.fontSize * 0.35),
    height: element.fontSize * 1.25,
  };
}

function getElementBounds(
  context: CanvasRenderingContext2D,
  element: EditorElement,
): { x: number; y: number; width: number; height: number } {
  if (element.type === 'text') return getTextBounds(context, element);
  if (element.type === 'image') {
    return { x: element.x, y: element.y, width: element.width, height: element.height };
  }
  if (element.type === 'shape') {
    return {
      x: Math.min(element.x, element.x + element.width),
      y: Math.min(element.y, element.y + element.height),
      width: Math.abs(element.width),
      height: Math.abs(element.height),
    };
  }
  if (element.points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  const xs = element.points.map((point) => point.x);
  const ys = element.points.map((point) => point.y);
  const padding = element.width / 2;
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return {
    x: left - padding,
    y: top - padding,
    width: right - left + padding * 2,
    height: bottom - top + padding * 2,
  };
}

function sourcePointToPreview(
  point: EditorPoint,
  crop: ImageEditorState['crop'],
  state: ImageEditorState,
): EditorPoint {
  const sourceX = (point.x - crop.x - crop.width / 2) * (state.flipX ? -1 : 1);
  const sourceY = (point.y - crop.y - crop.height / 2) * (state.flipY ? -1 : 1);
  const radians = (state.rotation * Math.PI) / 180;
  const rotated = getRotatedDimensions(crop.width, crop.height, state.rotation);
  return {
    x:
      (sourceX * Math.cos(radians) - sourceY * Math.sin(radians) + rotated.width / 2) /
      rotated.width,
    y:
      (sourceX * Math.sin(radians) + sourceY * Math.cos(radians) + rotated.height / 2) /
      rotated.height,
  };
}

export default function ImageEditorTool() {
  const { setUnsavedWork } = useOutletContext<UnsavedWorkContext>();
  const [canvasCapabilities] = useState(getCanvasCapabilities);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const imageAssetsRef = useRef(new Map<string, HTMLImageElement>());
  const addImagesInputRef = useRef<HTMLInputElement>(null);
  const imageLoadId = useRef(0);
  const [previewSize, setPreviewSize] = useState({ width: 0, height: 0 });
  const [fileName, setFileName] = useState('');
  const [exportName, setExportName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [imageUrl, setImageUrl] = useState('');
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [history, setHistory] = useState<HistoryState | null>(null);
  const [selectedCropRatio, setSelectedCropRatio] = useState('');
  const [selectedTool, setSelectedTool] = useState<EditorTool>('crop');
  const [activePanel, setActivePanel] = useState<EditorPanel>('Transform');
  const [selectedLayerId, setSelectedLayerId] = useState('layer-1');
  const [cropSelection, setCropSelection] = useState<CropSelection | null>(null);
  const [annotationPreview, setAnnotationPreview] = useState<AnnotationPreview | null>(null);
  const annotationPreviewRef = useRef<AnnotationPreview | null>(null);
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);
  const textDraftRef = useRef<TextDraft | null>(null);
  const [textSelection, setTextSelection] = useState<{ layerId: string; textId: string } | null>(
    null,
  );
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
  const textGestureRef = useRef<TextGesture | null>(null);
  const [brushColor, setBrushColor] = useState('#f4efff');
  const [brushSize, setBrushSize] = useState(12);
  const [layerNameDraft, setLayerNameDraft] = useState('Layer 1');
  const [shapeFill, setShapeFill] = useState(false);
  const [textSize, setTextSize] = useState(48);
  const [textFontFamily, setTextFontFamily] = useState<string>(textFontOptions[0].value);
  const [preset, setPreset] = useState('');
  const [format, setFormat] = useState<ImageFormat>('png');
  const [quality, setQuality] = useState(0.9);
  const [lockAspect, setLockAspect] = useState(true);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [isAddingImages, setIsAddingImages] = useState(false);
  const [hasUnexportedChanges, setHasUnexportedChanges] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const { showToast, toasts, dismiss } = useToast();

  const state = history?.present;
  const crop = state?.crop;
  const activeLayer =
    state?.layers.find((layer) => layer.id === selectedLayerId) ?? state?.layers.at(-1);
  const selectedOverlayElement =
    state?.layers.find((layer) => layer.id === selectedElement?.layerId)?.elements[
      selectedElement?.index ?? -1
    ] ?? null;
  const selectedText =
    (selectedOverlayElement?.type === 'text' ? selectedOverlayElement : null) ??
    state?.layers
      .find((layer) => layer.id === textSelection?.layerId)
      ?.elements.find(
        (element): element is Extract<EditorElement, { type: 'text' }> =>
          element.type === 'text' && element.id === textSelection?.textId,
      ) ??
    null;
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
      state.filters.hue !== defaultFilters.hue ||
      state.filters.blur !== defaultFilters.blur ||
      state.filters.invert !== defaultFilters.invert ||
      state.layers.some(
        (layer) =>
          !layer.visible ||
          layer.opacity !== 1 ||
          layer.blendMode !== 'source-over' ||
          layer.elements.length > 0,
      ) ||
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
    const stage = canvasRef.current.closest('.canvas-stage');
    const availableWidth = stage?.clientWidth ?? window.innerWidth - 420;
    const maxPreviewWidth = Math.max(1, Math.min(1200, availableWidth - 36));
    const maxPreviewHeight = Math.max(1, Math.min(820, window.innerHeight * 0.68 - 110));
    const scale = Math.min(1, maxPreviewWidth / rotated.width, maxPreviewHeight / rotated.height);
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
        annotationPreview,
        imageAssetsRef.current,
      );
      canvasRef.current.style.width = `${previewWidth}px`;
      canvasRef.current.style.height = `${previewHeight}px`;
      setPreviewError(null);
    } catch {
      setPreviewError(
        'The preview could not be rendered. Try choosing a smaller image or another browser.',
      );
    }
  }, [annotationPreview, crop, state]);

  useEffect(() => {
    render();
  }, [render]);

  useEffect(() => {
    window.addEventListener('resize', render);
    return () => window.removeEventListener('resize', render);
  }, [render]);

  useEffect(
    () => () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      imageAssetsRef.current.forEach((_, url) => URL.revokeObjectURL(url));
      imageAssetsRef.current.clear();
    },
    [imageUrl],
  );

  const updateState = useCallback(
    (next: ImageEditorState) => {
      setHasUnexportedChanges(true);
      setUnsavedWork(true);
      setHistory((current) =>
        current
          ? {
              past: [...current.past, current.present].slice(-MAX_HISTORY_ENTRIES),
              present: next,
              future: [],
            }
          : current,
      );
    },
    [setUnsavedWork],
  );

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
      setSelectedLayerId('layer-1');
      setLayerNameDraft('Layer 1');
      setSelectedTool('crop');
      setActivePanel('Transform');
      setAnnotationPreview(null);
      annotationPreviewRef.current = null;
      setTextDraft(null);
      textDraftRef.current = null;
      setTextSelection(null);
      textGestureRef.current = null;
      setPreset('');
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

  const addOverlayImages = async (files: File[]) => {
    if (!state || files.length === 0) return;
    const sessionId = imageLoadId.current;
    setIsAddingImages(true);
    let added = 0;
    const failures: string[] = [];
    for (const file of files) {
      let url: string | null = null;
      try {
        const validation = await validateFile(file, { formats: imageFormats });
        if (!validation.valid) {
          throw new Error(validation.issues.map((issue) => issue.message).join(' '));
        }
        const objectUrl = URL.createObjectURL(file);
        url = objectUrl;
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error('The image could not be decoded.'));
          image.src = objectUrl;
        });
        if (sessionId !== imageLoadId.current) {
          throw new Error('The editing session changed before this image could be added.');
        }
        if (image.naturalWidth === 0 || image.naturalHeight === 0) {
          throw new Error('The image has invalid dimensions.');
        }
        const fit = Math.min(
          1,
          (imageSize.width * 0.7) / image.naturalWidth,
          (imageSize.height * 0.7) / image.naturalHeight,
        );
        const width = Math.max(1, Math.round(image.naturalWidth * fit));
        const height = Math.max(1, Math.round(image.naturalHeight * fit));
        const element: EditorImage = {
          type: 'image',
          source: url,
          x: Math.round((imageSize.width - width) / 2),
          y: Math.round((imageSize.height - height) / 2),
          width,
          height,
        };
        const layerId = `image-layer-${Date.now()}-${added}`;
        const layer = {
          ...createEditorLayer(layerId, file.name.replace(/\.[^/.]+$/, '') || 'Image'),
          elements: [element],
        };
        imageAssetsRef.current.set(url, image);
        setHasUnexportedChanges(true);
        setUnsavedWork(true);
        setHistory((current) =>
          current
            ? {
                past: [...current.past, current.present].slice(-MAX_HISTORY_ENTRIES),
                present: {
                  ...current.present,
                  layers: addEditorLayer(current.present.layers, layer),
                },
                future: [],
              }
            : current,
        );
        setSelectedLayerId(layerId);
        setSelectedElement({ layerId, index: 0 });
        setActivePanel('Layers');
        added += 1;
        url = null;
      } catch (error) {
        if (url) URL.revokeObjectURL(url);
        failures.push(
          `${file.name}: ${error instanceof Error ? error.message : 'The image could not be added.'}`,
        );
      }
    }
    setIsAddingImages(false);
    if (added > 0) showToast(`${added} image layer${added === 1 ? '' : 's'} added.`, 'success');
    if (failures.length > 0) showToast(failures.join(' '), 'error');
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
    setSelectedLayerId('layer-1');
    setLayerNameDraft('Layer 1');
    setSelectedTool('crop');
    setActivePanel('Transform');
    setAnnotationPreview(null);
    annotationPreviewRef.current = null;
    setTextDraft(null);
    textDraftRef.current = null;
    setTextSelection(null);
    textGestureRef.current = null;
    setPreset('');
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

  const getSourcePoint = (
    normalizedX: number,
    normalizedY: number,
    sourceCrop: ImageEditorState['crop'],
    editorState: ImageEditorState,
  ): EditorPoint => {
    const point = getCropSelectionPoint(normalizedX, normalizedY, sourceCrop, editorState);
    return { x: point.x + sourceCrop.x, y: point.y + sourceCrop.y };
  };

  const setAnnotationDraft = (preview: AnnotationPreview | null) => {
    annotationPreviewRef.current = preview;
    setAnnotationPreview(preview);
  };

  const setTextDraftState = (draft: TextDraft | null) => {
    textDraftRef.current = draft;
    setTextDraft(draft);
  };

  const commitTextDraft = () => {
    const draft = textDraftRef.current;
    if (!draft) return;
    setTextDraftState(null);
    setAnnotationDraft(null);
    const text = draft.element.text.trim();
    if (!state || !text || !state.layers.some((layer) => layer.id === draft.layerId)) return;
    const element = { ...draft.element, text };
    updateState({
      ...state,
      layers: draft.replaceTextId
        ? updateEditorText(state.layers, draft.layerId, draft.replaceTextId, element)
        : addEditorElement(state.layers, draft.layerId, element),
    });
    setTextSelection({ layerId: draft.layerId, textId: element.id });
    setSelectedLayerId(draft.layerId);
  };

  const editTextOnCanvas = (layerId: string, element: Extract<EditorElement, { type: 'text' }>) => {
    setTextSelection({ layerId, textId: element.id });
    setSelectedLayerId(layerId);
    setActivePanel('Draw');
    setTextDraftState({ layerId, element, replaceTextId: element.id });
    setAnnotationDraft({ layerId, element, replaceTextId: element.id });
  };

  const cancelTextDraft = () => {
    setTextDraftState(null);
    setAnnotationDraft(null);
  };

  const startTextGesture = (
    event: PointerEvent<HTMLDivElement>,
    element: Extract<EditorElement, { type: 'text' }>,
    layerId: string,
    mode: TextGesture['mode'],
  ) => {
    if (!crop || !state) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const normalized = getPreviewPointerPosition(event);
    textGestureRef.current = {
      layerId,
      element,
      startPoint: getSourcePoint(normalized.x, normalized.y, crop, state),
      startNormalized: normalized,
      mode,
    };
    setTextSelection({ layerId, textId: element.id });
    setSelectedLayerId(layerId);
    setActivePanel('Draw');
  };

  const findTextAtPoint = (point: EditorPoint) => {
    const context = canvasRef.current?.getContext('2d');
    if (!context || !state) return null;
    for (const layer of [...state.layers].reverse()) {
      if (!layer.visible || layer.opacity <= 0) continue;
      for (const element of [...layer.elements].reverse()) {
        if (element.type !== 'text') continue;
        const bounds = getTextBounds(context, element);
        const padding = Math.max(6, element.fontSize * 0.15);
        if (
          point.x >= bounds.x - padding &&
          point.x <= bounds.x + bounds.width + padding &&
          point.y >= bounds.y - padding &&
          point.y <= bounds.y + bounds.height + padding
        ) {
          return { layerId: layer.id, element };
        }
      }
    }
    return null;
  };

  const findElementAtPoint = (point: EditorPoint): SelectedElement | null => {
    const context = canvasRef.current?.getContext('2d');
    if (!context || !state) return null;
    for (const layer of [...state.layers].reverse()) {
      if (!layer.visible || layer.opacity <= 0) continue;
      for (let index = layer.elements.length - 1; index >= 0; index -= 1) {
        const element = layer.elements[index];
        const bounds = getElementBounds(context, element);
        const padding = element.type === 'stroke' ? 0 : 6;
        if (
          point.x >= bounds.x - padding &&
          point.x <= bounds.x + bounds.width + padding &&
          point.y >= bounds.y - padding &&
          point.y <= bounds.y + bounds.height + padding
        ) {
          return { layerId: layer.id, index };
        }
      }
    }
    return null;
  };

  const startCanvasInteraction = (event: PointerEvent<HTMLDivElement>) => {
    if (!crop || !state || event.button !== 0) return;
    if (textDraftRef.current) {
      event.preventDefault();
      commitTextDraft();
      return;
    }
    if (selectedTool === 'crop') {
      startCropSelection(event);
      return;
    }

    const point = getPreviewPointerPosition(event);
    const sourcePoint = getSourcePoint(point.x, point.y, crop, state);

    if (selectedTool === 'select' || selectedTool === 'eraser') {
      event.preventDefault();
      const found =
        selectedTool === 'eraser' && selectedElement
          ? selectedElement
          : findElementAtPoint(sourcePoint);
      if (!found) {
        setTextSelection(null);
        setSelectedElement(null);
        return;
      }
      const foundElement = state.layers.find((layer) => layer.id === found.layerId)?.elements[
        found.index
      ];
      setTextSelection(
        foundElement?.type === 'text' ? { layerId: found.layerId, textId: foundElement.id } : null,
      );
      setSelectedElement(found);
      if (found) {
        setSelectedLayerId(found.layerId);
        if (selectedTool === 'eraser') {
          updateState({
            ...state,
            layers: removeEditorElement(state.layers, found.layerId, found.index),
          });
          setSelectedElement(null);
        }
      }
      return;
    }

    if (selectedTool === 'text') {
      event.preventDefault();
      const resizeHandle =
        event.target instanceof HTMLElement ? event.target.closest('[data-text-resize]') : null;
      if (resizeHandle && selectedText && textSelection) {
        startTextGesture(event, selectedText, textSelection.layerId, 'resize');
        return;
      }
      const existing = findTextAtPoint(sourcePoint);
      if (existing) {
        startTextGesture(event, existing.element, existing.layerId, 'move');
        const layer = state.layers.find((item) => item.id === existing.layerId);
        const index = layer?.elements.findIndex((element) => element === existing.element) ?? -1;
        if (index >= 0) setSelectedElement({ layerId: existing.layerId, index });
        return;
      }
      const layer = state.layers.find((item) => item.id === selectedLayerId);
      if (!layer) {
        showToast('Add or select an editable layer before placing content.', 'warning');
        return;
      }
      if (!layer.visible) {
        showToast('Turn on the selected layer before editing it.', 'warning');
        return;
      }
      setTextSelection(null);
      setSelectedElement(null);
      const element: Extract<EditorElement, { type: 'text' }> = {
        type: 'text',
        id: `text-${Date.now()}-${Math.round(sourcePoint.x)}-${Math.round(sourcePoint.y)}`,
        ...sourcePoint,
        text: '',
        color: brushColor,
        fontSize: textSize,
        fontFamily: textFontFamily,
        bold: false,
      };
      setTextDraftState({ layerId: layer.id, element });
      setAnnotationDraft({ layerId: layer.id, element });
      return;
    }

    const layer = state.layers.find((item) => item.id === selectedLayerId);
    if (!layer) {
      showToast('Add or select an editable layer before placing content.', 'warning');
      return;
    }
    if (!layer.visible) {
      showToast('Turn on the selected layer before editing it.', 'warning');
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (selectedTool === 'brush') {
      setAnnotationDraft({
        layerId: layer.id,
        element: { type: 'stroke', points: [sourcePoint], color: brushColor, width: brushSize },
      });
    } else {
      setAnnotationDraft({
        layerId: layer.id,
        element: {
          type: 'shape',
          shape: selectedTool,
          x: sourcePoint.x,
          y: sourcePoint.y,
          width: 0,
          height: 0,
          strokeColor: brushColor,
          strokeWidth: brushSize,
          fillColor: shapeFill ? `${brushColor}55` : null,
        },
      });
    }
  };

  const editCanvasTextOnDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (selectedTool !== 'text' || textDraftRef.current || !crop || !state) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const normalizedX = clamp((event.clientX - bounds.left) / Math.max(1, bounds.width), 0, 1);
    const normalizedY = clamp((event.clientY - bounds.top) / Math.max(1, bounds.height), 0, 1);
    const sourcePoint = getSourcePoint(normalizedX, normalizedY, crop, state);
    const existing = findTextAtPoint(sourcePoint);
    if (!existing) return;
    event.preventDefault();
    editTextOnCanvas(existing.layerId, existing.element);
  };

  const moveCanvasInteraction = (event: PointerEvent<HTMLDivElement>) => {
    if (textDraftRef.current) return;
    if (selectedTool === 'crop') {
      moveCropSelection(event);
      return;
    }
    const textGesture = textGestureRef.current;
    if (textGesture && crop && state) {
      const normalized = getPreviewPointerPosition(event);
      const sourcePoint = getSourcePoint(normalized.x, normalized.y, crop, state);
      const textContext = canvasRef.current?.getContext('2d');
      const textWidth = textContext
        ? getTextBounds(textContext, textGesture.element).width
        : textGesture.element.fontSize;
      const rotated = getRotatedDimensions(crop.width, crop.height, state.rotation);
      const element =
        textGesture.mode === 'move'
          ? {
              ...textGesture.element,
              x: clamp(
                textGesture.element.x + sourcePoint.x - textGesture.startPoint.x,
                crop.x,
                Math.max(crop.x, crop.x + crop.width - textWidth),
              ),
              y: clamp(
                textGesture.element.y + sourcePoint.y - textGesture.startPoint.y,
                crop.y,
                Math.max(crop.y, crop.y + crop.height - textGesture.element.fontSize * 1.25),
              ),
            }
          : {
              ...textGesture.element,
              fontSize: clamp(
                textGesture.element.fontSize +
                  ((normalized.x - textGesture.startNormalized.x) * rotated.width +
                    (normalized.y - textGesture.startNormalized.y) * rotated.height) /
                    2,
                8,
                320,
              ),
            };
      setAnnotationDraft({
        layerId: textGesture.layerId,
        element,
        replaceTextId: textGesture.element.id,
      });
      return;
    }
    const draft = annotationPreviewRef.current;
    if (!draft || !crop || !state) return;
    const point = getPreviewPointerPosition(event);
    const sourcePoint = getSourcePoint(point.x, point.y, crop, state);
    let element: EditorElement;
    if (draft.element.type === 'stroke') {
      if (draft.element.points.length >= 5000) return;
      const last = draft.element.points[draft.element.points.length - 1];
      if (Math.hypot(sourcePoint.x - last.x, sourcePoint.y - last.y) < 1) return;
      element = { ...draft.element, points: [...draft.element.points, sourcePoint] };
    } else if (draft.element.type === 'shape') {
      element = {
        ...draft.element,
        width: sourcePoint.x - draft.element.x,
        height: sourcePoint.y - draft.element.y,
      };
    } else {
      return;
    }
    setAnnotationDraft({ ...draft, element });
  };

  const finishCanvasInteraction = (event: PointerEvent<HTMLDivElement>) => {
    if (textDraftRef.current) return;
    if (selectedTool === 'crop') {
      finishCropSelection(event);
      return;
    }
    const textGesture = textGestureRef.current;
    if (textGesture && state) {
      const preview = annotationPreviewRef.current;
      textGestureRef.current = null;
      setAnnotationDraft(null);
      if (preview?.element.type !== 'text' || !preview.replaceTextId) return;
      const updated = preview.element;
      if (
        updated.x === textGesture.element.x &&
        updated.y === textGesture.element.y &&
        updated.fontSize === textGesture.element.fontSize
      ) {
        return;
      }
      updateState({
        ...state,
        layers: updateEditorText(state.layers, textGesture.layerId, textGesture.element.id, {
          x: updated.x,
          y: updated.y,
          fontSize: updated.fontSize,
        }),
      });
      return;
    }
    const draft = annotationPreviewRef.current;
    setAnnotationDraft(null);
    if (!state || !draft) return;
    if (draft.element.type === 'text') return;
    if (draft.element.type === 'shape' && draft.element.width === 0 && draft.element.height === 0)
      return;
    updateState({
      ...state,
      layers: addEditorElement(state.layers, draft.layerId, draft.element),
    });
  };

  const addLayer = () => {
    if (!state) return;
    const id = `layer-${Date.now()}-${state.layers.length + 1}`;
    const layer = createEditorLayer(id, `Layer ${state.layers.length + 1}`);
    updateState({ ...state, layers: addEditorLayer(state.layers, layer) });
    setSelectedLayerId(id);
    setActivePanel('Layers');
  };

  const deleteSelectedElement = useCallback(() => {
    if (!state || !selectedElement) return;
    updateState({
      ...state,
      layers: removeEditorElement(state.layers, selectedElement.layerId, selectedElement.index),
    });
    setSelectedElement(null);
    setTextSelection(null);
  }, [selectedElement, setTextSelection, setSelectedElement, state, updateState]);

  const duplicateActiveLayer = () => {
    if (!state || !activeLayer) return;
    const id = `layer-${Date.now()}-${state.layers.length + 1}`;
    const layers = duplicateEditorLayer(state.layers, activeLayer.id, id);
    if (layers === state.layers) return;
    updateState({ ...state, layers });
    setSelectedLayerId(id);
    setActivePanel('Layers');
  };

  const removeActiveLayer = () => {
    if (!state || !activeLayer) return;
    if (state.layers.length === 1) {
      showToast('Keep at least one editable layer in the document.', 'warning');
      return;
    }
    const layers = removeEditorLayer(state.layers, activeLayer.id);
    updateState({ ...state, layers });
    setSelectedLayerId(layers[layers.length - 1].id);
  };

  const updateActiveLayer = (update: Partial<Omit<EditorLayer, 'id' | 'elements'>>) => {
    if (!state || !activeLayer) return;
    updateState({
      ...state,
      layers: updateEditorLayer(state.layers, activeLayer.id, update),
    });
  };

  const changeFilter = (key: keyof typeof defaultFilters, value: number) => {
    if (!state) return;
    updateState({ ...state, filters: { ...state.filters, [key]: value } });
    setPreset('');
  };

  const rotate = (amount: number) => {
    if (!state) return;
    updateState({ ...state, rotation: state.rotation + amount });
  };

  const chooseEditorTool = useCallback((tool: EditorTool) => {
    setSelectedTool(tool);
    setActivePanel(tool === 'crop' ? 'Transform' : 'Draw');
  }, []);

  const undo = useCallback(() => {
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
  }, [history, setUnsavedWork]);

  const redo = useCallback(() => {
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
  }, [history, setUnsavedWork]);

  const resetEdits = () => {
    if (!state || !canResetEdits) return;
    updateState(createInitialState(imageSize.width, imageSize.height));
    setSelectedLayerId('layer-1');
    chooseEditorTool('crop');
    setTextSelection(null);
    setTextDraftState(null);
    setAnnotationDraft(null);
    setLockAspect(true);
    setSelectedCropRatio('');
  };

  const applyAdjustmentPreset = (value: string) => {
    if (!state) return;
    const presets: Record<string, typeof defaultFilters> = {
      clean: { ...defaultFilters },
      vivid: { ...defaultFilters, contrast: 112, saturation: 138 },
      warm: { ...defaultFilters, sepia: 24, hue: -8, saturation: 112 },
      monochrome: { ...defaultFilters, grayscale: 100, contrast: 108 },
      vintage: { ...defaultFilters, sepia: 38, saturation: 78, contrast: 92 },
    };
    const filters = presets[value];
    if (!filters) return;
    updateState({ ...state, filters });
    setPreset(value);
  };

  useEffect(() => {
    if (!state || state.layers.some((layer) => layer.id === selectedLayerId)) return;
    setSelectedLayerId(state.layers[state.layers.length - 1]?.id ?? '');
  }, [selectedLayerId, state]);

  useEffect(() => {
    if (activeLayer) setLayerNameDraft(activeLayer.name);
  }, [activeLayer]);

  useEffect(() => {
    if (!state || !crop) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const key = event.key.toLowerCase();
      if (
        target instanceof HTMLElement &&
        target.getAttribute('role') === 'tab' &&
        (key === 'arrowright' || key === 'arrowleft')
      ) {
        const currentIndex = editorPanels.indexOf(activePanel);
        const nextIndex =
          key === 'arrowright'
            ? (currentIndex + 1) % editorPanels.length
            : (currentIndex - 1 + editorPanels.length) % editorPanels.length;
        event.preventDefault();
        setActivePanel(editorPanels[nextIndex]);
        const tabs = target.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
        tabs?.item(nextIndex).focus();
        return;
      }
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.matches('input, textarea, select, button'))
      ) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if ((event.ctrlKey || event.metaKey) && key === 'y') {
        event.preventDefault();
        redo();
      } else if (key === 'escape') {
        chooseEditorTool('crop');
        setAnnotationDraft(null);
      } else if (key === 'c') {
        chooseEditorTool('crop');
      } else if (key === 'v') {
        chooseEditorTool('select');
      } else if (key === 'b') {
        chooseEditorTool('brush');
      } else if (key === 'e') {
        chooseEditorTool('eraser');
      } else if (key === 't') {
        chooseEditorTool('text');
      } else if (key === 'r') {
        chooseEditorTool('rectangle');
      } else if (key === 'o') {
        chooseEditorTool('ellipse');
      } else if (key === 'l') {
        chooseEditorTool('line');
      } else if ((key === 'delete' || key === 'backspace') && selectedElement) {
        event.preventDefault();
        deleteSelectedElement();
      } else if (key === '0') {
        event.preventDefault();
        updateState({ ...state, zoom: 1, panX: 0, panY: 0 });
      } else if (key === '1' && previewSize.width > 0) {
        event.preventDefault();
        const dimensions = getRotatedDimensions(crop.width, crop.height, state.rotation);
        updateState({
          ...state,
          zoom: clamp(dimensions.width / previewSize.width, 0.1, 8),
          panX: 0,
          panY: 0,
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePanel,
    chooseEditorTool,
    crop,
    history,
    selectedElement,
    previewSize.width,
    redo,
    state,
    undo,
    updateState,
    deleteSelectedElement,
  ]);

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
      drawImage(
        output,
        imageRef.current,
        state,
        outputWidth,
        outputHeight,
        null,
        imageAssetsRef.current,
      );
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

  const textDraftPreviewPoint =
    textDraft && crop && state ? sourcePointToPreview(textDraft.element, crop, state) : null;
  const selectedTextPreview =
    selectedText &&
    annotationPreview?.replaceTextId === selectedText.id &&
    annotationPreview.element.type === 'text'
      ? annotationPreview.element
      : selectedText;
  const selectedElementPreview =
    selectedElement && annotationPreview?.replaceElementIndex === selectedElement.index
      ? annotationPreview.element
      : (selectedTextPreview ?? selectedOverlayElement);
  const selectedElementSelection =
    selectedElementPreview && crop && state && previewSize.width > 0 && previewSize.height > 0
      ? (() => {
          const context = canvasRef.current?.getContext('2d');
          if (!context) return null;
          const bounds = getElementBounds(context, selectedElementPreview);
          const corners = [
            { x: bounds.x, y: bounds.y },
            { x: bounds.x + bounds.width, y: bounds.y },
            { x: bounds.x, y: bounds.y + bounds.height },
            { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
          ].map((point) => sourcePointToPreview(point, crop, state));
          const horizontalPadding = 6 / previewSize.width;
          const verticalPadding = 6 / previewSize.height;
          const left = Math.max(
            0,
            Math.min(...corners.map((point) => point.x)) - horizontalPadding,
          );
          const top = Math.max(0, Math.min(...corners.map((point) => point.y)) - verticalPadding);
          const right = Math.min(
            1,
            Math.max(...corners.map((point) => point.x)) + horizontalPadding,
          );
          const bottom = Math.min(
            1,
            Math.max(...corners.map((point) => point.y)) + verticalPadding,
          );
          return {
            left: `${left * 100}%`,
            top: `${top * 100}%`,
            width: `${(right - left) * 100}%`,
            height: `${(bottom - top) * 100}%`,
          };
        })()
      : null;
  const textPreviewScale =
    crop && state
      ? previewSize.width / getRotatedDimensions(crop.width, crop.height, state.rotation).width
      : 1;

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
                    'Choose one starting image, then add additional images from the Layers panel.',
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
            <div className="editor-toolbar" role="toolbar" aria-label="Image editor actions">
              <div className="editor-toolset" role="group" aria-label="Editing tools">
                {(
                  [
                    { id: 'select', label: 'Select', shortcut: 'V', icon: MousePointer2 },
                    { id: 'crop', label: 'Crop', shortcut: 'C', icon: Crop },
                    { id: 'brush', label: 'Brush', shortcut: 'B', icon: Brush },
                    { id: 'eraser', label: 'Erase object', shortcut: 'E', icon: Eraser },
                    { id: 'text', label: 'Text', shortcut: 'T', icon: Type },
                    { id: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: Square },
                    { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: Circle },
                    { id: 'line', label: 'Line', shortcut: 'L', icon: Minus },
                  ] as const
                ).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      className={`icon-button editor-tool-button${selectedTool === tool.id ? ' is-active' : ''}`}
                      key={tool.id}
                      type="button"
                      title={`${tool.label} (${tool.shortcut})`}
                      aria-label={`${tool.label} tool`}
                      aria-pressed={selectedTool === tool.id}
                      onClick={() => chooseEditorTool(tool.id)}
                    >
                      <Icon size={18} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
              <span className="editor-toolbar-divider" aria-hidden="true" />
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
                className="button button-secondary editor-view-button"
                type="button"
                onClick={() => {
                  const dimensions = getRotatedDimensions(crop.width, crop.height, state.rotation);
                  updateState({
                    ...state,
                    zoom: clamp(dimensions.width / Math.max(1, previewSize.width), 0.1, 8),
                    panX: 0,
                    panY: 0,
                  });
                }}
              >
                Actual size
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
                className={`canvas-interaction canvas-interaction-${selectedTool}`}
                role="group"
                aria-label={`Image preview. ${selectedTool === 'crop' ? 'Drag to crop.' : selectedTool === 'text' ? 'Click to place text.' : selectedTool === 'select' ? 'Click an overlay object to select it.' : selectedTool === 'eraser' ? 'Click an overlay object to erase it.' : `Drag to use the ${selectedTool} tool.`}`}
                onPointerDown={startCanvasInteraction}
                onDoubleClick={editCanvasTextOnDoubleClick}
                onPointerMove={moveCanvasInteraction}
                onPointerUp={finishCanvasInteraction}
                onPointerCancel={() => {
                  setCropSelection(null);
                  textGestureRef.current = null;
                  setAnnotationDraft(null);
                }}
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
                {textDraft && textDraftPreviewPoint && (
                  <input
                    className="editor-text-input"
                    type="text"
                    aria-label="Text on image"
                    placeholder="Type on your photo"
                    value={textDraft.element.text}
                    autoFocus
                    style={{
                      left: `${textDraftPreviewPoint.x * 100}%`,
                      top: `${textDraftPreviewPoint.y * 100}%`,
                      fontSize: `${Math.max(12, textDraft.element.fontSize * textPreviewScale)}px`,
                      color: textDraft.element.color,
                    }}
                    onPointerDown={(pointerEvent) => pointerEvent.stopPropagation()}
                    onChange={(changeEvent) => {
                      const nextDraft = {
                        ...textDraft,
                        element: { ...textDraft.element, text: changeEvent.target.value },
                      };
                      setTextDraftState(nextDraft);
                      setAnnotationDraft({
                        layerId: nextDraft.layerId,
                        element: nextDraft.element,
                        replaceTextId: nextDraft.replaceTextId,
                      });
                    }}
                    onBlur={commitTextDraft}
                    onKeyDown={(keyEvent) => {
                      if (keyEvent.key === 'Enter') {
                        keyEvent.preventDefault();
                        commitTextDraft();
                      } else if (keyEvent.key === 'Escape') {
                        keyEvent.preventDefault();
                        cancelTextDraft();
                      }
                    }}
                  />
                )}
                {selectedElementSelection && selectedElementPreview && (
                  <div
                    className="editor-text-selection"
                    style={selectedElementSelection}
                    aria-label={selectedText ? 'Selected text' : 'Selected object'}
                  >
                    {selectedText && (
                      <button
                        className="editor-text-resize"
                        type="button"
                        data-text-resize
                        aria-label="Resize selected text"
                        title="Drag to resize text"
                        onKeyDown={(keyEvent) => {
                          if (
                            (keyEvent.key === 'ArrowUp' || keyEvent.key === 'ArrowDown') &&
                            state &&
                            textSelection
                          ) {
                            keyEvent.preventDefault();
                            const delta = keyEvent.key === 'ArrowUp' ? 2 : -2;
                            updateState({
                              ...state,
                              layers: updateEditorText(
                                state.layers,
                                textSelection.layerId,
                                selectedText.id,
                                { fontSize: clamp(selectedText.fontSize + delta, 8, 320) },
                              ),
                            });
                          }
                        }}
                      />
                    )}
                  </div>
                )}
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
              <div className="editor-panel-tabs" role="tablist" aria-label="Editor panels">
                {editorPanels.map((panel) => (
                  <button
                    className={`editor-panel-tab${activePanel === panel ? ' is-active' : ''}`}
                    key={panel}
                    type="button"
                    role="tab"
                    id={`editor-tab-${panel.toLowerCase()}`}
                    aria-selected={activePanel === panel}
                    aria-controls="editor-panel-content"
                    tabIndex={activePanel === panel ? 0 : -1}
                    onClick={() => setActivePanel(panel)}
                  >
                    {panel}
                  </button>
                ))}
              </div>
              <div
                className="editor-panel-content"
                id="editor-panel-content"
                role="tabpanel"
                aria-labelledby={`editor-tab-${activePanel.toLowerCase()}`}
                tabIndex={0}
              >
                <fieldset id="editor-panel-transform" hidden={activePanel !== 'Transform'}>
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
                <fieldset id="editor-panel-view" hidden={activePanel !== 'View'}>
                  <legend>View</legend>
                  <label className="range-label">
                    Zoom <output>{Math.round(state.zoom * 100)}%</output>
                    <input
                      type="range"
                      min="0.1"
                      max="8"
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
                <fieldset
                  className="editor-layer-panel"
                  id="editor-panel-layers"
                  hidden={activePanel !== 'Layers'}
                >
                  <legend>Layers</legend>
                  <div className="editor-layer-actions">
                    <button className="button button-secondary" type="button" onClick={addLayer}>
                      <Plus size={16} aria-hidden="true" /> Add layer
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={isAddingImages}
                      onClick={() => addImagesInputRef.current?.click()}
                    >
                      <Plus size={16} aria-hidden="true" /> Add images
                    </button>
                    <input
                      ref={addImagesInputRef}
                      className="visually-hidden"
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif"
                      multiple
                      aria-label="Choose image files to add as layers"
                      onChange={(event) => {
                        const files = Array.from(event.target.files ?? []);
                        event.target.value = '';
                        void addOverlayImages(files);
                      }}
                    />
                    <button
                      className="icon-button"
                      type="button"
                      aria-label="Duplicate selected layer"
                      disabled={!activeLayer}
                      onClick={duplicateActiveLayer}
                    >
                      <Copy size={17} aria-hidden="true" />
                    </button>
                    <button
                      className="icon-button"
                      type="button"
                      aria-label="Delete selected layer"
                      disabled={state.layers.length <= 1}
                      onClick={removeActiveLayer}
                    >
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="editor-layer-list" role="list" aria-label="Document layers">
                    <div className="editor-layer-row editor-source-layer" role="listitem">
                      <span>Original image</span>
                      <span className="editor-layer-lock">Source</span>
                    </div>
                    {[...state.layers].reverse().map((layer) => {
                      const index = state.layers.findIndex((item) => item.id === layer.id);
                      return (
                        <div className="editor-layer-row" key={layer.id} role="listitem">
                          <button
                            className={`editor-layer-select${activeLayer?.id === layer.id ? ' is-selected' : ''}`}
                            type="button"
                            aria-label={`Select layer ${layer.name}`}
                            aria-pressed={activeLayer?.id === layer.id}
                            onClick={() => {
                              setSelectedLayerId(layer.id);
                              const elementIndex = layer.elements.length > 0 ? 0 : -1;
                              const element =
                                elementIndex >= 0 ? layer.elements[elementIndex] : null;
                              setSelectedElement(
                                element ? { layerId: layer.id, index: elementIndex } : null,
                              );
                              setTextSelection(
                                element?.type === 'text'
                                  ? { layerId: layer.id, textId: element.id }
                                  : null,
                              );
                              setActivePanel('Layers');
                            }}
                          >
                            <span>{layer.name}</span>
                            <span className="editor-layer-count">{layer.elements.length}</span>
                          </button>
                          <button
                            className="icon-button editor-layer-icon"
                            type="button"
                            aria-label={`${layer.visible ? 'Hide' : 'Show'} layer ${layer.name}`}
                            onClick={() =>
                              updateState({
                                ...state,
                                layers: updateEditorLayer(state.layers, layer.id, {
                                  visible: !layer.visible,
                                }),
                              })
                            }
                          >
                            {layer.visible ? (
                              <Eye size={16} aria-hidden="true" />
                            ) : (
                              <EyeOff size={16} aria-hidden="true" />
                            )}
                          </button>
                          <button
                            className="icon-button editor-layer-icon"
                            type="button"
                            aria-label={`Move layer ${layer.name} up`}
                            disabled={index === state.layers.length - 1}
                            onClick={() =>
                              updateState({
                                ...state,
                                layers: moveEditorLayer(state.layers, layer.id, 1),
                              })
                            }
                          >
                            <ArrowUp size={16} aria-hidden="true" />
                          </button>
                          <button
                            className="icon-button editor-layer-icon"
                            type="button"
                            aria-label={`Move layer ${layer.name} down`}
                            disabled={index === 0}
                            onClick={() =>
                              updateState({
                                ...state,
                                layers: moveEditorLayer(state.layers, layer.id, -1),
                              })
                            }
                          >
                            <ArrowDown size={16} aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {isAddingImages && <p role="status">Validating and adding image layers…</p>}
                  {selectedElement && (
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={deleteSelectedElement}
                    >
                      <Trash2 size={16} aria-hidden="true" /> Delete selected object
                    </button>
                  )}
                  {selectedOverlayElement?.type === 'image' && selectedElement && state && (
                    <fieldset>
                      <legend>Selected image placement</legend>
                      {(
                        [
                          ['x', 'Position X'],
                          ['y', 'Position Y'],
                          ['width', 'Width'],
                          ['height', 'Height'],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key}>
                          {label} (px)
                          <input
                            type="number"
                            min={key === 'x' || key === 'y' ? '0' : '1'}
                            value={selectedOverlayElement[key]}
                            onChange={(event) => {
                              const value = Number(event.target.value);
                              if (
                                !Number.isFinite(value) ||
                                (key === 'width' || key === 'height' ? value <= 0 : value < 0)
                              ) {
                                return;
                              }
                              updateState({
                                ...state,
                                layers: updateEditorElement(
                                  state.layers,
                                  selectedElement.layerId,
                                  selectedElement.index,
                                  {
                                    ...selectedOverlayElement,
                                    [key]: Math.round(value),
                                  },
                                ),
                              });
                            }}
                          />
                        </label>
                      ))}
                    </fieldset>
                  )}
                  {activeLayer && (
                    <>
                      <label>
                        Layer name
                        <input
                          type="text"
                          value={layerNameDraft}
                          maxLength={40}
                          onChange={(event) => setLayerNameDraft(event.target.value)}
                          onBlur={() => {
                            const name = layerNameDraft.trim();
                            if (name && name !== activeLayer.name) updateActiveLayer({ name });
                            else setLayerNameDraft(activeLayer.name);
                          }}
                        />
                      </label>
                      <label className="range-label">
                        Opacity <output>{Math.round(activeLayer.opacity * 100)}%</output>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={activeLayer.opacity}
                          onChange={(event) =>
                            updateActiveLayer({ opacity: Number(event.target.value) })
                          }
                        />
                      </label>
                      <label>
                        Blend mode
                        <select
                          value={activeLayer.blendMode}
                          onChange={(event) => {
                            if (isEditorBlendMode(event.target.value)) {
                              updateActiveLayer({ blendMode: event.target.value });
                            }
                          }}
                        >
                          {editorBlendModes.map((mode) => (
                            <option key={mode} value={mode}>
                              {mode === 'source-over'
                                ? 'Normal'
                                : mode === 'lighter'
                                  ? 'Linear Dodge (Add)'
                                  : mode
                                      .split('-')
                                      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
                                      .join(' ')}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                </fieldset>
                <fieldset id="editor-panel-draw" hidden={activePanel !== 'Draw'}>
                  <legend>Brush, shapes, and text</legend>
                  <label>
                    Color
                    <input
                      type="color"
                      aria-label="Text and drawing color"
                      value={selectedText?.color ?? brushColor}
                      onChange={(event) => {
                        const color = event.target.value;
                        setBrushColor(color);
                        if (state && selectedText && textSelection) {
                          updateState({
                            ...state,
                            layers: updateEditorText(
                              state.layers,
                              textSelection.layerId,
                              selectedText.id,
                              { color },
                            ),
                          });
                        } else if (
                          state &&
                          selectedOverlayElement?.type === 'text' &&
                          selectedElement
                        ) {
                          updateState({
                            ...state,
                            layers: updateEditorElement(
                              state.layers,
                              selectedElement.layerId,
                              selectedElement.index,
                              {
                                ...selectedOverlayElement,
                                color,
                              },
                            ),
                          });
                        }
                      }}
                    />
                  </label>
                  <label className="range-label">
                    Brush and line size <output>{brushSize} px</output>
                    <input
                      type="range"
                      min="1"
                      max="160"
                      value={brushSize}
                      onChange={(event) => setBrushSize(Number(event.target.value))}
                    />
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={shapeFill}
                      onChange={(event) => setShapeFill(event.target.checked)}
                    />{' '}
                    Fill shapes
                  </label>
                  <label>
                    Font
                    <select
                      aria-label="Text font family"
                      value={selectedText?.fontFamily ?? textFontFamily}
                      onChange={(event) => {
                        setTextFontFamily(event.target.value);
                        if (state && selectedText && textSelection) {
                          updateState({
                            ...state,
                            layers: updateEditorText(
                              state.layers,
                              textSelection.layerId,
                              selectedText.id,
                              { fontFamily: event.target.value },
                            ),
                          });
                        }
                      }}
                    >
                      {textFontOptions.map((font) => (
                        <option key={font.value} value={font.value}>
                          {font.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="range-label">
                    Font size <output>{selectedText?.fontSize ?? textSize} px</output>
                    <input
                      aria-label="Text font size"
                      type="range"
                      min="8"
                      max="320"
                      value={selectedText?.fontSize ?? textSize}
                      onChange={(event) => {
                        const fontSize = Number(event.target.value);
                        setTextSize(fontSize);
                        if (state && selectedText && textSelection) {
                          updateState({
                            ...state,
                            layers: updateEditorText(
                              state.layers,
                              textSelection.layerId,
                              selectedText.id,
                              { fontSize },
                            ),
                          });
                        }
                      }}
                    />
                  </label>
                  <p className="field-note">
                    Choose a font and size before placing new text, or select existing text to
                    change its font and size. Click the photo to type; press Enter to place text,
                    drag to move it, or use its lower-right handle to resize.
                  </p>
                </fieldset>
                <fieldset id="editor-panel-adjust" hidden={activePanel !== 'Adjust'}>
                  <legend>Adjustments</legend>
                  <label>
                    Preset
                    <select
                      value={preset}
                      onChange={(event) => applyAdjustmentPreset(event.target.value)}
                    >
                      <option value="">Choose a preset</option>
                      <option value="clean">Clean</option>
                      <option value="vivid">Vivid</option>
                      <option value="warm">Warm</option>
                      <option value="monochrome">Monochrome</option>
                      <option value="vintage">Vintage</option>
                    </select>
                  </label>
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
                      ['hue', 'Hue', -180, 180],
                      ['blur', 'Blur', 0, 20],
                      ['invert', 'Invert', 0, 100],
                    ] as const
                  ).map(([key, label, min, max]) => (
                    <label className="range-label" key={key}>
                      {label}{' '}
                      <output>
                        {state.filters[key]}
                        {key === 'hue' ? '°' : key === 'blur' ? ' px' : '%'}
                      </output>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={key === 'blur' ? 0.5 : 1}
                        value={state.filters[key]}
                        disabled={!canvasCapabilities.supportsFilters}
                        onChange={(event) => changeFilter(key, Number(event.target.value))}
                      />
                    </label>
                  ))}
                </fieldset>
                <fieldset id="editor-panel-export" hidden={activePanel !== 'Export'}>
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
