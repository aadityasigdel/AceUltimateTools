import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  FlipHorizontal,
  FlipVertical,
  RotateCcw,
  RotateCw,
  Undo2,
  Redo2,
} from 'lucide-react';
import ErrorBoundary from '../../core/components/ErrorBoundary';
import FileDropzone from '../../core/components/FileDropzone';
import ToolTemplate from '../../core/components/ToolTemplate';
import { useToast } from '../../core/hooks/useToast';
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

const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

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
  context.restore();
}

export default function ImageEditorTool() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [history, setHistory] = useState<HistoryState | null>(null);
  const [format, setFormat] = useState<ImageFormat>('png');
  const [quality, setQuality] = useState(0.9);
  const [lockAspect, setLockAspect] = useState(true);
  const { showToast, toasts, dismiss } = useToast();

  const state = history?.present;
  const crop = state?.crop;

  const render = useCallback(() => {
    if (!canvasRef.current || !imageRef.current || !state || !crop) return;
    const rotated = getRotatedDimensions(crop.width, crop.height, state.rotation);
    const scale = Math.min(1, 900 / rotated.width, 620 / rotated.height);
    drawImage(
      canvasRef.current,
      imageRef.current,
      state,
      Math.max(1, Math.round(rotated.width * scale)),
      Math.max(1, Math.round(rotated.height * scale)),
    );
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
    setHistory((current) =>
      current ? { past: [...current.past, current.present], present: next, future: [] } : current,
    );
  };

  const loadImage = (file: File) => {
    if (!imageTypes.includes(file.type)) {
      showToast('Choose a PNG, JPEG, WebP, or GIF image.', 'error');
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      setImageUrl(url);
      setFileName(file.name);
      setImageSize({ width: image.naturalWidth, height: image.naturalHeight });
      setHistory({
        past: [],
        present: createInitialState(image.naturalWidth, image.naturalHeight),
        future: [],
      });
      showToast('Image loaded locally.', 'success');
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      showToast('This image could not be decoded.', 'error');
    };
    image.src = url;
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

  const changeFilter = (key: keyof typeof defaultFilters, value: number) => {
    if (!state) return;
    updateState({ ...state, filters: { ...state.filters, [key]: value } });
  };

  const rotate = (amount: number) => {
    if (!state) return;
    updateState({ ...state, rotation: state.rotation + amount });
  };

  const undo = () =>
    setHistory((current) =>
      current && current.past.length > 0
        ? {
            past: current.past.slice(0, -1),
            present: current.past[current.past.length - 1],
            future: [current.present, ...current.future],
          }
        : current,
    );

  const redo = () =>
    setHistory((current) =>
      current && current.future.length > 0
        ? {
            past: [...current.past, current.present],
            present: current.future[0],
            future: current.future.slice(1),
          }
        : current,
    );

  const exportImage = () => {
    if (!imageRef.current || !state || !crop) return;
    const dimensions = getRotatedDimensions(crop.width, crop.height, state.rotation);
    const output = document.createElement('canvas');
    drawImage(output, imageRef.current, state, dimensions.width, dimensions.height);
    output.toBlob(
      (blob) => {
        if (!blob) {
          showToast('The image could not be exported.', 'error');
          return;
        }
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = outputFileName(fileName, format);
        anchor.click();
        URL.revokeObjectURL(url);
        showToast('Image exported successfully.', 'success');
      },
      `image/${format}`,
      format === 'png' ? undefined : quality,
    );
  };

  return (
    <ErrorBoundary>
      <ToolTemplate
        eyebrow="Image editor"
        title="Edit images privately"
        description="Everything runs locally in your browser. Upload an image to begin."
      >
        {!state && (
          <FileDropzone
            accept="image/png,image/jpeg,image/webp,image/gif"
            title="Drop an image here"
            description="PNG, JPEG, WebP, and GIF files are supported."
            onFiles={(files) => files[0] && loadImage(files[0])}
          />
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
                className="button button-secondary editor-replace"
                type="button"
                onClick={() => setHistory(null)}
              >
                Choose another image
              </button>
            </div>
            <div className="canvas-stage">
              <canvas
                ref={canvasRef}
                aria-label={`Preview of ${fileName}`}
                style={{
                  transform: `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`,
                }}
              />
            </div>
            <div className="editor-controls">
              <fieldset>
                <legend>Crop and resize</legend>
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
                      onChange={(event) => changeFilter(key, Number(event.target.value))}
                    />
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>Export</legend>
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
