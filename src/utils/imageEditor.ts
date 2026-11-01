export type ImageFormat = 'png' | 'jpeg' | 'webp';

export interface FilterState {
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  sepia: number;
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
}

export const defaultFilters: FilterState = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  sepia: 0,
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
});

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const normalizeRotation = (rotation: number): number => ((rotation % 360) + 360) % 360;

export const getRotatedDimensions = (width: number, height: number, rotation: number) =>
  normalizeRotation(rotation) % 180 === 0 ? { width, height } : { width: height, height: width };

export const filterString = (filters: FilterState): string =>
  `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%) grayscale(${filters.grayscale}%) sepia(${filters.sepia}%)`;

export const outputFileName = (name: string, format: ImageFormat): string =>
  `${name.replace(/\.[^/.]+$/, '')}.${format}`;
