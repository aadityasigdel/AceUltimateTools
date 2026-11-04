import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { ArrowDown, ArrowUp, Download, RotateCcw, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import FileDropzone from '../../core/components/FileDropzone';
import { downloadBlob, sanitizeDownloadFileName } from '../../core/files/download';
import { validateOutputBlob } from '../../core/files/integrity';
import {
  formatFileSize,
  validateFile,
  type SupportedFileFormat,
} from '../../core/files/validation';
import { recordHistory } from '../../utils/history';
import {
  collageAspects,
  collageStyles,
  getCoverCrop,
  getCustomCollageDimensions,
  getCustomPreviewDimensions,
  getCollageDimensions,
  getCollagePlacements,
  MAX_IMAGE_CROP_ZOOM,
  panCoverFocus,
  MAX_CUSTOM_CANVAS_PIXELS,
  MAX_CUSTOM_CANVAS_SIDE,
  type CollageAspect,
  type CollageStyle,
} from './collageLayout';

interface CollageImage {
  id: string;
  file: File;
  focusX: number;
  focusY: number;
  zoom: number;
}

interface CropFraming {
  imageId: string;
  focusX: number;
  focusY: number;
  zoom: number;
}

interface CropDrag {
  pointerId: number;
  imageId: string;
  startX: number;
  startY: number;
  frameWidth: number;
  frameHeight: number;
  framing: CropFraming;
}

type CollageFrameStyle = 'none' | 'border' | 'double' | 'rounded' | 'shadow';

const collageFrameStyles: Array<{ value: CollageFrameStyle; label: string }> = [
  { value: 'none', label: 'No frame' },
  { value: 'border', label: 'Solid border' },
  { value: 'double', label: 'Double line' },
  { value: 'rounded', label: 'Rounded edge' },
  { value: 'shadow', label: 'Soft shadow' },
];

const imageFormats: readonly SupportedFileFormat[] = [
  {
    extension: '.png',
    mimeTypes: ['image/png'],
    matchesSignature: (bytes) =>
      bytes.length >= 8 &&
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
    mimeTypes: ['image/jpeg', 'image/jpg'],
    matchesSignature: (bytes) =>
      bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    extension: '.jpeg',
    mimeTypes: ['image/jpeg', 'image/jpg'],
    matchesSignature: (bytes) =>
      bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    extension: '.webp',
    mimeTypes: ['image/webp'],
    matchesSignature: (bytes) =>
      bytes.length >= 12 &&
      new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF' &&
      new TextDecoder().decode(bytes.subarray(8, 12)) === 'WEBP',
  },
];

const pngSignature = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const layoutPreviewTiles: Record<CollageStyle, number> = {
  grid: 4,
  feature: 3,
  masonry: 4,
  filmstrip: 4,
  polaroid: 3,
};

function CollageLayoutPreview({ style }: { style: CollageStyle }) {
  return (
    <span className={`collage-layout-thumb collage-layout-thumb--${style}`} aria-hidden="true">
      {Array.from({ length: layoutPreviewTiles[style] }, (_, index) => (
        <span
          className={`collage-layout-thumb__tile collage-layout-thumb__tile--${index + 1}`}
          key={index}
        />
      ))}
    </span>
  );
}

function CollageFramePreview({ style }: { style: CollageFrameStyle }) {
  return (
    <span className="collage-frame-thumb" aria-hidden="true">
      <span className={`collage-frame-thumb__tile collage-frame-thumb__tile--${style}`} />
    </span>
  );
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The browser could not encode the collage as PNG.'));
      }, 'image/png');
    } catch (error) {
      reject(error instanceof Error ? error : new Error('The collage could not be exported.'));
    }
  });
}

function drawCover(
  context: CanvasRenderingContext2D,
  image: ImageBitmap,
  x: number,
  y: number,
  width: number,
  height: number,
  focusX: number,
  focusY: number,
  zoom: number,
): void {
  const crop = getCoverCrop(image.width, image.height, width, height, focusX, focusY, zoom);
  context.drawImage(
    image,
    crop.sourceX,
    crop.sourceY,
    crop.sourceWidth,
    crop.sourceHeight,
    x,
    y,
    width,
    height,
  );
}

function traceRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const corner = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + corner, y);
  context.lineTo(x + width - corner, y);
  context.quadraticCurveTo(x + width, y, x + width, y + corner);
  context.lineTo(x + width, y + height - corner);
  context.quadraticCurveTo(x + width, y + height, x + width - corner, y + height);
  context.lineTo(x + corner, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - corner);
  context.lineTo(x, y + corner);
  context.quadraticCurveTo(x, y, x + corner, y);
  context.closePath();
}

function drawFramedCover(
  context: CanvasRenderingContext2D,
  image: ImageBitmap,
  x: number,
  y: number,
  width: number,
  height: number,
  item: Pick<CollageImage, 'focusX' | 'focusY' | 'zoom'>,
  frameStyle: CollageFrameStyle,
  frameColor: string,
  frameWidthPercent: number,
  cornerRadiusPercent: number,
): void {
  const lineWidth = (Math.min(width, height) * frameWidthPercent) / 100;
  if (frameStyle === 'border') {
    context.fillStyle = frameColor;
    context.fillRect(x, y, width, height);
    drawCover(
      context,
      image,
      x + lineWidth,
      y + lineWidth,
      width - lineWidth * 2,
      height - lineWidth * 2,
      item.focusX,
      item.focusY,
      item.zoom,
    );
    return;
  }
  if (frameStyle === 'rounded') {
    const radius = (Math.min(width, height) * cornerRadiusPercent) / 100;
    context.save();
    traceRoundedRect(context, x, y, width, height, radius);
    context.clip();
    drawCover(context, image, x, y, width, height, item.focusX, item.focusY, item.zoom);
    context.restore();
    context.save();
    traceRoundedRect(
      context,
      x + lineWidth / 2,
      y + lineWidth / 2,
      width - lineWidth,
      height - lineWidth,
      Math.max(0, radius - lineWidth / 2),
    );
    context.strokeStyle = frameColor;
    context.lineWidth = lineWidth;
    context.stroke();
    context.restore();
    return;
  }
  if (frameStyle === 'double') {
    drawCover(context, image, x, y, width, height, item.focusX, item.focusY, item.zoom);
    context.save();
    context.strokeStyle = frameColor;
    context.lineWidth = lineWidth;
    context.strokeRect(x + lineWidth / 2, y + lineWidth / 2, width - lineWidth, height - lineWidth);
    const innerInset = lineWidth * 2.5;
    context.strokeRect(
      x + innerInset,
      y + innerInset,
      width - innerInset * 2,
      height - innerInset * 2,
    );
    context.restore();
    return;
  }
  if (frameStyle === 'shadow') {
    context.save();
    context.shadowColor = frameColor;
    context.shadowBlur = lineWidth * 2;
    context.shadowOffsetX = 0;
    context.shadowOffsetY = lineWidth / 2;
    drawCover(context, image, x, y, width, height, item.focusX, item.focusY, item.zoom);
    context.restore();
    return;
  }
  drawCover(context, image, x, y, width, height, item.focusX, item.focusY, item.zoom);
}

function drawCropEditor(
  canvas: HTMLCanvasElement,
  bitmap: ImageBitmap,
  frameRatio: number,
  framing: Pick<CollageImage, 'focusX' | 'focusY' | 'zoom'>,
): void {
  const width = frameRatio >= 1 ? 720 : Math.round(720 * frameRatio);
  const height = frameRatio >= 1 ? Math.round(720 / frameRatio) : 720;
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image framing preview is unavailable in this browser.');
  const crop = getCoverCrop(
    bitmap.width,
    bitmap.height,
    canvas.width,
    canvas.height,
    framing.focusX,
    framing.focusY,
    framing.zoom,
  );
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    bitmap,
    crop.sourceX,
    crop.sourceY,
    crop.sourceWidth,
    crop.sourceHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );
}

async function renderCollage(
  context: CanvasRenderingContext2D,
  images: CollageImage[],
  style: CollageStyle,
  width: number,
  height: number,
  gap: number,
  background: string,
  frameStyle: CollageFrameStyle,
  frameColor: string,
  frameWidthPercent: number,
  cornerRadiusPercent: number,
  isCancelled: () => boolean,
): Promise<void> {
  const placements = getCollagePlacements(images.length, style, width, height, gap);
  context.clearRect(0, 0, width, height);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  for (let index = 0; index < images.length; index += 1) {
    if (isCancelled()) return;
    const item = images[index];
    const placement = placements[index];
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(item.file);
    } catch {
      throw new Error(
        `“${item.file.name}” could not be decoded. Remove it or choose another image.`,
      );
    }

    try {
      if (isCancelled()) return;
      if (style === 'polaroid') {
        const frame = Math.max(8, Math.round(Math.min(placement.width, placement.height) * 0.055));
        const tilt = ((index % 3) - 1) * 0.018;
        context.save();
        context.translate(placement.x + placement.width / 2, placement.y + placement.height / 2);
        context.rotate(tilt);
        context.fillStyle = '#ffffff';
        context.fillRect(
          -placement.width / 2,
          -placement.height / 2,
          placement.width,
          placement.height,
        );
        drawFramedCover(
          context,
          bitmap,
          -placement.width / 2 + frame,
          -placement.height / 2 + frame,
          placement.width - frame * 2,
          placement.height - frame * 2.8,
          item,
          frameStyle,
          frameColor,
          frameWidthPercent,
          cornerRadiusPercent,
        );
        context.restore();
      } else {
        drawFramedCover(
          context,
          bitmap,
          placement.x,
          placement.y,
          placement.width,
          placement.height,
          item,
          frameStyle,
          frameColor,
          frameWidthPercent,
          cornerRadiusPercent,
        );
      }
    } finally {
      bitmap.close();
    }
  }
}

export default function ImageCollageTool() {
  const [images, setImages] = useState<CollageImage[]>([]);
  const [inputErrors, setInputErrors] = useState<
    Array<{ id: string; name: string; message: string }>
  >([]);
  const [style, setStyle] = useState<CollageStyle>('grid');
  const [aspect, setAspect] = useState<CollageAspect>('square');
  const [customWidth, setCustomWidth] = useState(1800);
  const [customHeight, setCustomHeight] = useState(1800);
  const [selectedCropId, setSelectedCropId] = useState<string | null>(null);
  const [cropDraft, setCropDraft] = useState<CropFraming | null>(null);
  const [gap, setGap] = useState(12);
  const [background, setBackground] = useState('#111827');
  const [frameStyle, setFrameStyle] = useState<CollageFrameStyle>('none');
  const [frameColor, setFrameColor] = useState('#f8fafc');
  const [frameWidthPercent, setFrameWidthPercent] = useState(3);
  const [cornerRadiusPercent, setCornerRadiusPercent] = useState(18);
  const [maxSide, setMaxSide] = useState(1800);
  const [isValidating, setIsValidating] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [cropError, setCropError] = useState('');
  const [cropBitmapVersion, setCropBitmapVersion] = useState(0);
  const [message, setMessage] = useState('');
  const [exportName, setExportName] = useState('image-collage');
  const previewRef = useRef<HTMLCanvasElement>(null);
  const cropEditorRef = useRef<HTMLCanvasElement>(null);
  const cropBitmapRef = useRef<ImageBitmap | null>(null);
  const cropDraftRef = useRef<CropFraming | null>(null);
  const cropDragRef = useRef<CropDrag | null>(null);
  const cropWheelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedCropImage = images.find((image) => image.id === selectedCropId) ?? images[0];
  const selectedCropFile = selectedCropImage?.file;
  const selectedCropImageId = selectedCropImage?.id;
  const activeCropFraming = useMemo(
    () =>
      selectedCropImage && cropDraft?.imageId === selectedCropImage.id
        ? cropDraft
        : selectedCropImage
          ? {
              imageId: selectedCropImage.id,
              focusX: selectedCropImage.focusX,
              focusY: selectedCropImage.focusY,
              zoom: selectedCropImage.zoom,
            }
          : null,
    [cropDraft, selectedCropImage],
  );

  let cropFrameRatio = 1;
  if (selectedCropImage) {
    try {
      const dimensions =
        aspect === 'custom'
          ? getCustomPreviewDimensions(customWidth, customHeight, 960)
          : getCollageDimensions(aspect, 960);
      const placements = getCollagePlacements(
        images.length,
        style,
        dimensions.width,
        dimensions.height,
        gap,
      );
      const placement = placements[images.indexOf(selectedCropImage)];
      let photoWidth = placement.width;
      let photoHeight = placement.height;
      if (style === 'polaroid') {
        const frame = Math.max(8, Math.round(Math.min(placement.width, placement.height) * 0.055));
        photoWidth -= frame * 2;
        photoHeight -= frame * 2.8;
      }
      if (frameStyle === 'border') {
        const inset = (Math.min(photoWidth, photoHeight) * frameWidthPercent) / 100;
        photoWidth -= inset * 2;
        photoHeight -= inset * 2;
      }
      cropFrameRatio = photoWidth / photoHeight;
    } catch {
      cropFrameRatio = 1;
    }
  }

  useEffect(() => {
    const canvas = previewRef.current;
    let cancelled = false;
    if (!canvas || images.length === 0) {
      setIsRendering(false);
      setPreviewError('');
      return;
    }
    let dimensions: { width: number; height: number };
    try {
      dimensions =
        aspect === 'custom'
          ? getCustomPreviewDimensions(customWidth, customHeight, 960)
          : getCollageDimensions(aspect, 960);
    } catch (error) {
      setIsRendering(false);
      setPreviewError(
        error instanceof Error ? error.message : 'The collage dimensions are invalid.',
      );
      return;
    }
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
    const context = canvas.getContext('2d');
    if (!context) {
      setIsRendering(false);
      setPreviewError('Canvas preview is unavailable in this browser.');
    } else {
      setIsRendering(true);
      setPreviewError('');
      void renderCollage(
        context,
        images,
        style,
        canvas.width,
        canvas.height,
        gap,
        background,
        frameStyle,
        frameColor,
        frameWidthPercent,
        cornerRadiusPercent,
        () => cancelled,
      )
        .then(() => {
          if (!cancelled) setIsRendering(false);
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            setPreviewError(
              error instanceof Error ? error.message : 'The collage preview could not be rendered.',
            );
            setIsRendering(false);
          }
        });
    }
    return () => {
      cancelled = true;
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [
    aspect,
    background,
    cornerRadiusPercent,
    customHeight,
    customWidth,
    frameColor,
    frameStyle,
    frameWidthPercent,
    gap,
    images,
    style,
  ]);

  useEffect(
    () => () => {
      if (cropWheelTimeoutRef.current) clearTimeout(cropWheelTimeoutRef.current);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    let bitmap: ImageBitmap | null = null;
    cropBitmapRef.current?.close();
    cropBitmapRef.current = null;
    setCropError('');
    if (!selectedCropFile) return;

    void createImageBitmap(selectedCropFile)
      .then((decoded) => {
        bitmap = decoded;
        if (cancelled) {
          decoded.close();
          return;
        }
        cropBitmapRef.current = decoded;
        setCropBitmapVersion((version) => version + 1);
      })
      .catch(() => {
        if (!cancelled) setCropError('This image could not be opened for framing.');
      });

    return () => {
      cancelled = true;
      bitmap?.close();
      if (cropBitmapRef.current === bitmap) cropBitmapRef.current = null;
    };
  }, [selectedCropFile, selectedCropImageId]);

  useEffect(() => {
    const canvas = cropEditorRef.current;
    const bitmap = cropBitmapRef.current;
    if (!canvas || !bitmap || !activeCropFraming) return;
    try {
      drawCropEditor(canvas, bitmap, cropFrameRatio, activeCropFraming);
    } catch (error) {
      setCropError(error instanceof Error ? error.message : 'The image framing preview failed.');
    }
  }, [activeCropFraming, cropBitmapVersion, cropFrameRatio]);

  async function addFiles(files: File[]): Promise<void> {
    setIsValidating(true);
    setMessage('');
    try {
      const results = await Promise.all(
        files.map(async (file) => ({
          file,
          result: await validateFile(file, { formats: imageFormats }),
        })),
      );
      const valid = results.filter((entry) => entry.result.valid);
      const invalid = results.filter((entry) => !entry.result.valid);
      const newImages = valid.map(({ file }) => ({
        id: crypto.randomUUID(),
        file,
        focusX: 0.5,
        focusY: 0.5,
        zoom: 1,
      }));
      setImages((current) => [...current, ...newImages]);
      setSelectedCropId((current) => current ?? newImages[0]?.id ?? null);
      if (invalid.length > 0) {
        setInputErrors((current) => [
          ...current,
          ...invalid.map(({ file, result }) => ({
            id: crypto.randomUUID(),
            name: file.name,
            message: result.valid ? '' : result.issues.map((issue) => issue.message).join(' '),
          })),
        ]);
      }
    } finally {
      setIsValidating(false);
    }
  }

  function moveImage(index: number, direction: -1 | 1): void {
    setImages((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const reordered = [...current];
      [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
      return reordered;
    });
  }

  function setCropDraftValue(framing: CropFraming): void {
    cropDraftRef.current = framing;
    setCropDraft(framing);
  }

  function commitCropDraft(): void {
    const framing = cropDraftRef.current;
    cropDragRef.current = null;
    if (!framing) return;
    setImages((current) =>
      current.map((image) =>
        image.id === framing.imageId
          ? {
              ...image,
              focusX: framing.focusX,
              focusY: framing.focusY,
              zoom: framing.zoom,
            }
          : image,
      ),
    );
    cropDraftRef.current = null;
    setCropDraft(null);
  }

  function handleCropPointerDown(event: ReactPointerEvent<HTMLCanvasElement>): void {
    if (!selectedCropImage || !activeCropFraming) return;
    if (cropWheelTimeoutRef.current) clearTimeout(cropWheelTimeoutRef.current);
    commitCropDraft();
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    cropDragRef.current = {
      pointerId: event.pointerId,
      imageId: selectedCropImage.id,
      startX: event.clientX,
      startY: event.clientY,
      frameWidth: bounds.width,
      frameHeight: bounds.height,
      framing: activeCropFraming,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleCropPointerMove(event: ReactPointerEvent<HTMLCanvasElement>): void {
    const drag = cropDragRef.current;
    const bitmap = cropBitmapRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !bitmap) return;
    const focus = panCoverFocus(
      bitmap.width,
      bitmap.height,
      drag.frameWidth,
      drag.frameHeight,
      drag.framing.focusX,
      drag.framing.focusY,
      drag.framing.zoom,
      event.clientX - drag.startX,
      event.clientY - drag.startY,
    );
    setCropDraftValue({ ...drag.framing, ...focus });
  }

  function handleCropPointerUp(event: ReactPointerEvent<HTMLCanvasElement>): void {
    if (cropDragRef.current?.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    commitCropDraft();
  }

  function changeCropZoom(direction: -1 | 1, deferCommit = false): void {
    if (!activeCropFraming) return;
    const zoom = Math.min(
      MAX_IMAGE_CROP_ZOOM,
      Math.max(1, activeCropFraming.zoom + direction * 0.1),
    );
    setCropDraftValue({ ...activeCropFraming, zoom: Math.round(zoom * 10) / 10 });
    if (deferCommit) {
      if (cropWheelTimeoutRef.current) clearTimeout(cropWheelTimeoutRef.current);
      cropWheelTimeoutRef.current = setTimeout(() => {
        cropWheelTimeoutRef.current = null;
        commitCropDraft();
      }, 140);
    } else {
      if (cropWheelTimeoutRef.current) clearTimeout(cropWheelTimeoutRef.current);
      cropWheelTimeoutRef.current = null;
      commitCropDraft();
    }
  }

  function handleCropWheel(event: ReactWheelEvent<HTMLCanvasElement>): void {
    event.preventDefault();
    changeCropZoom(event.deltaY < 0 ? 1 : -1, true);
  }

  function handleCropKeyDown(event: ReactKeyboardEvent<HTMLCanvasElement>): void {
    if (!selectedCropImage || !activeCropFraming) return;
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      changeCropZoom(1);
      return;
    }
    if (event.key === '-') {
      event.preventDefault();
      changeCropZoom(-1);
      return;
    }
    const directions: Record<string, [number, number]> = {
      ArrowDown: [0, 24],
      ArrowLeft: [-24, 0],
      ArrowRight: [24, 0],
      ArrowUp: [0, -24],
    };
    const direction = directions[event.key];
    const bitmap = cropBitmapRef.current;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!direction || !bitmap || bounds.width <= 0 || bounds.height <= 0) return;
    event.preventDefault();
    const focus = panCoverFocus(
      bitmap.width,
      bitmap.height,
      bounds.width,
      bounds.height,
      activeCropFraming.focusX,
      activeCropFraming.focusY,
      activeCropFraming.zoom,
      direction[0],
      direction[1],
    );
    setCropDraftValue({ ...activeCropFraming, ...focus });
    commitCropDraft();
  }

  function centerCrop(): void {
    if (!selectedCropImage) return;
    const framing = {
      imageId: selectedCropImage.id,
      focusX: 0.5,
      focusY: 0.5,
      zoom: 1,
    };
    setCropDraftValue(framing);
    setImages((current) =>
      current.map((image) =>
        image.id === framing.imageId
          ? { ...image, focusX: framing.focusX, focusY: framing.focusY, zoom: framing.zoom }
          : image,
      ),
    );
    cropDraftRef.current = null;
    setCropDraft(null);
  }

  function getExportDimensions(): { width: number; height: number } {
    return aspect === 'custom'
      ? getCustomCollageDimensions(customWidth, customHeight)
      : getCollageDimensions(aspect, maxSide);
  }

  async function exportCollage(): Promise<void> {
    const canvas = previewRef.current;
    if (!canvas || images.length === 0 || previewError) return;
    setIsExporting(true);
    setMessage('');
    try {
      const dimensions = getExportDimensions();
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas export is unavailable in this browser.');
      await renderCollage(
        context,
        images,
        style,
        canvas.width,
        canvas.height,
        gap,
        background,
        frameStyle,
        frameColor,
        frameWidthPercent,
        cornerRadiusPercent,
        () => false,
      );
      const blob = await canvasToPng(canvas);
      const integrity = await validateOutputBlob(blob, {
        expectedMimeType: 'image/png',
        signature: (header) => pngSignature.every((byte, index) => header[index] === byte),
      });
      if (!integrity.valid) throw new Error(integrity.message);
      const filename = sanitizeDownloadFileName(`${exportName.trim() || 'image-collage'}.png`);
      downloadBlob(blob, filename);
      const historyResult = recordHistory({
        type: 'tool-used',
        toolId: 'image-collage',
        label: `Created collage with ${images.length} images`,
      });
      setMessage(
        historyResult.error
          ? `Collage exported as ${filename} (${formatFileSize(blob.size)}). ${historyResult.error}`
          : `Collage exported as ${filename} (${formatFileSize(blob.size)}).`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The collage could not be exported.');
    } finally {
      setIsExporting(false);
    }
  }

  const handleFilenameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setExportName(event.target.value);
  };
  const previewLabel = `${style} collage preview with ${images.length} images`;
  let validDimensions = true;
  try {
    getExportDimensions();
  } catch {
    validDimensions = false;
  }
  const canExport =
    images.length > 0 &&
    validDimensions &&
    !isValidating &&
    !isRendering &&
    !isExporting &&
    previewError.length === 0;

  return (
    <ErrorBoundary>
      <section className="tool-template image-collage" aria-labelledby="image-collage-heading">
        <h2 id="image-collage-heading">Build a collage from your images</h2>
        <p className="lede">
          Add as many PNG, JPEG, or WebP images as your device can comfortably process. Choose how
          they fit together, reorder them, and export one PNG. Everything stays on this device.
        </p>

        <FileDropzone
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          description="PNG, JPEG, and WebP images are checked and arranged locally in your browser."
          disabled={isValidating || isExporting}
          onFiles={(files) => void addFiles(files)}
          title="Drop a collection of images"
        />
        {isValidating && <p role="status">Checking image files…</p>}
        {isRendering && <p role="status">Rendering collage preview…</p>}
        {inputErrors.length > 0 && (
          <section className="collage-errors" aria-labelledby="collage-errors-heading">
            <h3 id="collage-errors-heading">Some files could not be added</h3>
            <ul>
              {inputErrors.map((error) => (
                <li key={error.id}>
                  <strong>{error.name}:</strong> {error.message}
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Dismiss ${error.name} error`}
                    onClick={() =>
                      setInputErrors((current) => current.filter((entry) => entry.id !== error.id))
                    }
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="collage-workspace">
          <section className="collage-preview-panel" aria-label="Collage preview">
            {images.length > 0 ? (
              <>
                <div className="collage-preview-toolbar">
                  <span>{images.length} images</span>
                  <span>
                    {style.replace('-', ' ')} ·{' '}
                    {aspect === 'custom' ? `${customWidth} × ${customHeight} px` : aspect}
                  </span>
                </div>
                <canvas
                  ref={previewRef}
                  className="collage-preview"
                  role="img"
                  aria-label={previewLabel}
                >
                  Collage preview of {images.length} images.
                </canvas>
              </>
            ) : (
              <div className="collage-empty">
                <p>Your collage preview will appear here</p>
                <span>Add a few images to explore the layouts.</span>
              </div>
            )}
          </section>

          <aside className="collage-controls" aria-label="Collage settings">
            <fieldset disabled={isExporting}>
              <legend>Layout and canvas</legend>
              <div
                className="collage-layout-picker"
                role="radiogroup"
                aria-labelledby="collage-layout-label"
              >
                <span className="collage-layout-picker__label" id="collage-layout-label">
                  Image placement
                </span>
                <div className="collage-layout-options">
                  {collageStyles.map((option) => (
                    <label
                      className={`collage-layout-option${style === option.value ? ' is-selected' : ''}`}
                      key={option.value}
                    >
                      <input
                        type="radio"
                        name="collage-layout"
                        value={option.value}
                        checked={style === option.value}
                        onChange={() => setStyle(option.value)}
                      />
                      <CollageLayoutPreview style={option.value} />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <p className="field-note">
                Images fill their layout tiles; edges may be cropped to fit.
              </p>
              <label>
                Canvas shape
                <select
                  value={aspect}
                  onChange={(event) => setAspect(event.target.value as CollageAspect)}
                >
                  {collageAspects.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                  <option value="custom">Custom dimensions</option>
                </select>
              </label>
              {aspect === 'custom' && (
                <>
                  <div className="collage-custom-dimensions">
                    <label>
                      Canvas width (px)
                      <input
                        type="number"
                        min="100"
                        max={MAX_CUSTOM_CANVAS_SIDE}
                        step="1"
                        value={customWidth}
                        onChange={(event) => setCustomWidth(Number(event.target.value))}
                      />
                    </label>
                    <label>
                      Canvas height (px)
                      <input
                        type="number"
                        min="100"
                        max={MAX_CUSTOM_CANVAS_SIDE}
                        step="1"
                        value={customHeight}
                        onChange={(event) => setCustomHeight(Number(event.target.value))}
                      />
                    </label>
                  </div>
                  <p className="field-note">
                    100–{MAX_CUSTOM_CANVAS_SIDE.toLocaleString()} px per side; maximum{' '}
                    {(MAX_CUSTOM_CANVAS_PIXELS / 1_000_000).toLocaleString()} megapixels.
                  </p>
                </>
              )}
              <label className="collage-range-label" htmlFor="collage-gap">
                Spacing <output htmlFor="collage-gap">{gap}px</output>
                <input
                  id="collage-gap"
                  type="range"
                  min="0"
                  max="40"
                  value={gap}
                  onChange={(event) => setGap(Number(event.target.value))}
                />
              </label>
              <label>
                Canvas color
                <input
                  type="color"
                  value={background}
                  onChange={(event) => setBackground(event.target.value)}
                />
              </label>
            </fieldset>
            <fieldset disabled={isExporting}>
              <legend>Frame finish</legend>
              <div
                className="collage-layout-picker"
                role="radiogroup"
                aria-labelledby="collage-frame-label"
              >
                <span className="collage-layout-picker__label" id="collage-frame-label">
                  Frame style
                </span>
                <div className="collage-layout-options">
                  {collageFrameStyles.map((option) => (
                    <label
                      className={`collage-layout-option${frameStyle === option.value ? ' is-selected' : ''}`}
                      key={option.value}
                    >
                      <input
                        type="radio"
                        name="collage-frame"
                        value={option.value}
                        checked={frameStyle === option.value}
                        onChange={() => setFrameStyle(option.value)}
                      />
                      <CollageFramePreview style={option.value} />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <p className="field-note">
                Border width scales with each image. Polaroid wall keeps its paper frame; these
                finishes add a custom edge to any layout.
              </p>
              {frameStyle !== 'none' && (
                <>
                  <label>
                    Frame color
                    <input
                      type="color"
                      value={frameColor}
                      onChange={(event) => setFrameColor(event.target.value)}
                    />
                  </label>
                  <label className="collage-range-label" htmlFor="collage-frame-width">
                    Frame width <output htmlFor="collage-frame-width">{frameWidthPercent}%</output>
                    <input
                      id="collage-frame-width"
                      type="range"
                      min="1"
                      max="12"
                      value={frameWidthPercent}
                      onChange={(event) => setFrameWidthPercent(Number(event.target.value))}
                    />
                  </label>
                </>
              )}
              {frameStyle === 'rounded' && (
                <label className="collage-range-label" htmlFor="collage-frame-radius">
                  Corner roundness{' '}
                  <output htmlFor="collage-frame-radius">{cornerRadiusPercent}%</output>
                  <input
                    id="collage-frame-radius"
                    type="range"
                    min="0"
                    max="48"
                    step="2"
                    value={cornerRadiusPercent}
                    onChange={(event) => setCornerRadiusPercent(Number(event.target.value))}
                  />
                </label>
              )}
            </fieldset>
            <fieldset disabled={isExporting}>
              <legend>Image order</legend>
              {images.length > 0 ? (
                <ol className="collage-image-list">
                  {images.map((image, index) => (
                    <li key={image.id}>
                      <span className="collage-order" aria-label={`Position ${index + 1}`}>
                        {index + 1}
                      </span>
                      <span className="collage-image-name" title={image.file.name}>
                        {image.file.name}
                        <small>{formatFileSize(image.file.size)}</small>
                      </span>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`Move ${image.file.name} earlier`}
                        disabled={index === 0}
                        onClick={() => moveImage(index, -1)}
                      >
                        <ArrowUp size={16} aria-hidden="true" />
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`Move ${image.file.name} later`}
                        disabled={index === images.length - 1}
                        onClick={() => moveImage(index, 1)}
                      >
                        <ArrowDown size={16} aria-hidden="true" />
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`Remove ${image.file.name}`}
                        onClick={() =>
                          setImages((current) => current.filter((entry) => entry.id !== image.id))
                        }
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="field-note">Add images to arrange their placement.</p>
              )}
              {images.length > 0 && (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    setImages([]);
                    setSelectedCropId(null);
                  }}
                >
                  Clear images
                </button>
              )}
            </fieldset>
            <fieldset disabled={isExporting || images.length === 0}>
              <legend>Image framing</legend>
              {selectedCropImage ? (
                <>
                  <label>
                    Image to frame
                    <select
                      value={selectedCropImage.id}
                      onChange={(event) => {
                        if (cropWheelTimeoutRef.current) clearTimeout(cropWheelTimeoutRef.current);
                        commitCropDraft();
                        setSelectedCropId(event.target.value);
                      }}
                    >
                      {images.map((image, index) => (
                        <option key={image.id} value={image.id}>
                          {index + 1}. {image.file.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="field-note">
                    Drag the image to reposition it. Scroll over it to zoom. Use arrow keys to move
                    and + / − to zoom when the frame is focused.
                  </p>
                  <canvas
                    ref={cropEditorRef}
                    className="collage-crop-editor"
                    style={{ aspectRatio: String(cropFrameRatio) }}
                    role="img"
                    tabIndex={0}
                    aria-label={`Frame ${selectedCropImage.file.name}. Drag to reposition, use the mouse wheel to zoom, or use arrow and plus/minus keys.`}
                    onPointerDown={handleCropPointerDown}
                    onPointerMove={handleCropPointerMove}
                    onPointerUp={handleCropPointerUp}
                    onPointerCancel={handleCropPointerUp}
                    onLostPointerCapture={handleCropPointerUp}
                    onWheel={handleCropWheel}
                    onKeyDown={handleCropKeyDown}
                  >
                    Image framing preview.
                  </canvas>
                  {cropError && (
                    <p className="field-error" role="alert">
                      {cropError}
                    </p>
                  )}
                  <div className="collage-crop-actions">
                    <span aria-live="polite">
                      {Math.round((activeCropFraming?.zoom ?? 1) * 100)}%
                    </span>
                    <button
                      className="icon-button"
                      type="button"
                      aria-label="Zoom out"
                      disabled={(activeCropFraming?.zoom ?? 1) <= 1}
                      onClick={() => changeCropZoom(-1)}
                    >
                      <ZoomOut size={18} aria-hidden="true" />
                    </button>
                    <button
                      className="icon-button"
                      type="button"
                      aria-label="Zoom in"
                      disabled={(activeCropFraming?.zoom ?? 1) >= MAX_IMAGE_CROP_ZOOM}
                      onClick={() => changeCropZoom(1)}
                    >
                      <ZoomIn size={18} aria-hidden="true" />
                    </button>
                    <button className="button button-secondary" type="button" onClick={centerCrop}>
                      <RotateCcw size={16} aria-hidden="true" />
                      Reset framing
                    </button>
                  </div>
                </>
              ) : (
                <p className="field-note">Add an image to adjust its framing.</p>
              )}
            </fieldset>
            <fieldset disabled={isExporting}>
              <legend>Export</legend>
              {aspect === 'custom' ? (
                <p className="field-note">
                  Export size: {customWidth} × {customHeight} px
                </p>
              ) : (
                <label>
                  Maximum dimension
                  <select
                    value={maxSide}
                    onChange={(event) => setMaxSide(Number(event.target.value))}
                  >
                    <option value="1200">Standard · 1200 px</option>
                    <option value="1800">High · 1800 px</option>
                    <option value="2400">Maximum · 2400 px</option>
                  </select>
                </label>
              )}
              <label>
                File name
                <input value={exportName} onChange={handleFilenameChange} />
              </label>
              <button
                className="button button-primary collage-export"
                type="button"
                disabled={!canExport}
                onClick={() => void exportCollage()}
              >
                <Download size={16} aria-hidden="true" />
                {isExporting ? 'Exporting…' : 'Export PNG'}
              </button>
            </fieldset>
          </aside>
        </div>
        {previewError && (
          <p className="field-error" role="alert">
            {previewError}
          </p>
        )}
        {message && (
          <p className="field-note" role="status">
            {message}
          </p>
        )}
      </section>
    </ErrorBoundary>
  );
}
