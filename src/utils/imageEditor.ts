export type ImageFormat = 'png' | 'jpeg' | 'webp';

export interface FilterState {
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  sepia: number;
  hue: number;
  blur: number;
  invert: number;
}

export type EditorTool =
  'select' | 'crop' | 'brush' | 'eraser' | 'text' | 'rectangle' | 'ellipse' | 'line';
export type EditorBlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity'
  | 'lighter';

export const editorBlendModes: readonly EditorBlendMode[] = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
  'lighter',
];

export const isEditorBlendMode = (value: string): value is EditorBlendMode =>
  editorBlendModes.some((mode) => mode === value);

export interface EditorPoint {
  x: number;
  y: number;
}

export interface EditorStroke {
  type: 'stroke';
  points: EditorPoint[];
  color: string;
  width: number;
}

export interface EditorShape {
  type: 'shape';
  shape: 'rectangle' | 'ellipse' | 'line';
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string | null;
}

export interface EditorText {
  type: 'text';
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
  fontFamily: string;
  bold: boolean;
}

export interface EditorImage {
  type: 'image';
  source: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type EditorElement = EditorStroke | EditorShape | EditorText | EditorImage;

export interface EditorLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blendMode: EditorBlendMode;
  elements: EditorElement[];
}

export interface CropState {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageEditorState {
  crop: CropState;
  filters: FilterState;
  flipX: boolean;
  flipY: boolean;
  panX: number;
  panY: number;
  rotation: number;
  resizeWidthPercent: number;
  resizeHeightPercent: number;
  lockResizeAspect: boolean;
  zoom: number;
  layers: EditorLayer[];
}

export const defaultFilters: FilterState = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  sepia: 0,
  hue: 0,
  blur: 0,
  invert: 0,
};

export const createInitialState = (width: number, height: number): ImageEditorState => ({
  crop: { x: 0, y: 0, width, height },
  filters: { ...defaultFilters },
  flipX: false,
  flipY: false,
  panX: 0,
  panY: 0,
  rotation: 0,
  resizeWidthPercent: 100,
  resizeHeightPercent: 100,
  lockResizeAspect: true,
  zoom: 1,
  layers: [createEditorLayer('layer-1', 'Layer 1')],
});

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const createEditorLayer = (id: string, name: string): EditorLayer => ({
  id,
  name,
  visible: true,
  opacity: 1,
  blendMode: 'source-over',
  elements: [],
});

export const addEditorLayer = (layers: EditorLayer[], layer: EditorLayer): EditorLayer[] => [
  ...layers,
  layer,
];

export const duplicateEditorLayer = (
  layers: EditorLayer[],
  layerId: string,
  newId: string,
): EditorLayer[] => {
  const layer = layers.find((item) => item.id === layerId);
  if (!layer) return layers;
  const elements = layer.elements.map((element): EditorElement =>
    element.type === 'stroke'
      ? { ...element, points: element.points.map((point) => ({ ...point })) }
      : { ...element },
  );
  return [...layers, { ...layer, id: newId, name: `${layer.name} copy`, elements }];
};

export const addEditorElement = (
  layers: EditorLayer[],
  layerId: string,
  element: EditorElement,
): EditorLayer[] =>
  layers.map((layer) =>
    layer.id === layerId ? { ...layer, elements: [...layer.elements, element] } : layer,
  );

export const removeEditorElement = (
  layers: EditorLayer[],
  layerId: string,
  elementIndex: number,
): EditorLayer[] =>
  layers.map((layer) =>
    layer.id === layerId
      ? { ...layer, elements: layer.elements.filter((_, index) => index !== elementIndex) }
      : layer,
  );

export const updateEditorElement = (
  layers: EditorLayer[],
  layerId: string,
  elementIndex: number,
  element: EditorElement,
): EditorLayer[] =>
  layers.map((layer) =>
    layer.id === layerId
      ? {
          ...layer,
          elements: layer.elements.map((current, index) =>
            index === elementIndex ? element : current,
          ),
        }
      : layer,
  );

export const moveEditorLayer = (
  layers: EditorLayer[],
  layerId: string,
  direction: -1 | 1,
): EditorLayer[] => {
  const index = layers.findIndex((layer) => layer.id === layerId);
  const targetIndex = index + direction;
  if (index < 0 || targetIndex < 0 || targetIndex >= layers.length) return layers;
  const next = [...layers];
  [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
  return next;
};

export const removeEditorLayer = (layers: EditorLayer[], layerId: string): EditorLayer[] =>
  layers.filter((layer) => layer.id !== layerId);

export const updateEditorLayer = (
  layers: EditorLayer[],
  layerId: string,
  update: Partial<Omit<EditorLayer, 'id' | 'elements'>> & { elements?: EditorElement[] },
): EditorLayer[] => layers.map((layer) => (layer.id === layerId ? { ...layer, ...update } : layer));

export const updateEditorText = (
  layers: EditorLayer[],
  layerId: string,
  textId: string,
  update: Partial<Omit<EditorText, 'id' | 'type'>>,
): EditorLayer[] =>
  layers.map((layer) =>
    layer.id === layerId
      ? {
          ...layer,
          elements: layer.elements.map((element) =>
            element.type === 'text' && element.id === textId ? { ...element, ...update } : element,
          ),
        }
      : layer,
  );

export const normalizeRotation = (rotation: number): number => ((rotation % 360) + 360) % 360;

export const getRotatedDimensions = (width: number, height: number, rotation: number) =>
  normalizeRotation(rotation) % 180 === 0 ? { width, height } : { width: height, height: width };

export const filterString = (filters: FilterState): string =>
  `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%) grayscale(${filters.grayscale}%) sepia(${filters.sepia}%) hue-rotate(${filters.hue}deg) blur(${filters.blur}px) invert(${filters.invert}%)`;

export const outputFileName = (name: string, format: ImageFormat): string =>
  `${name.replace(/\.[^/.]+$/, '')}.${format}`;
