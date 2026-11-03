export type CollageStyle = 'grid' | 'feature' | 'masonry' | 'filmstrip' | 'polaroid';
export type CollageAspect = 'square' | 'landscape' | 'portrait' | 'custom';
export type CollagePresetAspect = Exclude<CollageAspect, 'custom'>;

export interface CollagePlacement {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CoverCrop {
  sourceX: number;
  sourceY: number;
  sourceWidth: number;
  sourceHeight: number;
}

export const MAX_CUSTOM_CANVAS_SIDE = 5000;
export const MAX_CUSTOM_CANVAS_PIXELS = 20_000_000;
export const MAX_IMAGE_CROP_ZOOM = 4;

export const collageStyles: Array<{ value: CollageStyle; label: string }> = [
  { value: 'grid', label: 'Even grid' },
  { value: 'feature', label: 'Featured image' },
  { value: 'masonry', label: 'Masonry columns' },
  { value: 'filmstrip', label: 'Filmstrip rows' },
  { value: 'polaroid', label: 'Polaroid wall' },
];

export const collageAspects: Array<{
  value: CollagePresetAspect;
  label: string;
  ratio: number;
}> = [
  { value: 'square', label: 'Square · 1:1', ratio: 1 },
  { value: 'landscape', label: 'Landscape · 3:2', ratio: 1.5 },
  { value: 'portrait', label: 'Portrait · 2:3', ratio: 2 / 3 },
];

export function getCollageDimensions(
  aspect: CollagePresetAspect,
  maxSide: number,
): { width: number; height: number } {
  if (!Number.isInteger(maxSide) || maxSide < 1) {
    throw new Error('The collage size must be a positive whole number.');
  }
  const ratio = collageAspects.find((item) => item.value === aspect)?.ratio;
  if (!ratio) throw new Error('Choose a supported collage aspect ratio.');
  return ratio >= 1
    ? { width: maxSide, height: Math.round(maxSide / ratio) }
    : { width: Math.round(maxSide * ratio), height: maxSide };
}

export function getCustomCollageDimensions(
  width: number,
  height: number,
): {
  width: number;
  height: number;
} {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 100 ||
    height < 100 ||
    width > MAX_CUSTOM_CANVAS_SIDE ||
    height > MAX_CUSTOM_CANVAS_SIDE ||
    width * height > MAX_CUSTOM_CANVAS_PIXELS
  ) {
    throw new Error(
      'Custom dimensions must be whole pixels from 100 to 5,000 per side, with a maximum of 20 megapixels.',
    );
  }
  return { width, height };
}

export function getCustomPreviewDimensions(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const dimensions = getCustomCollageDimensions(width, height);
  if (!Number.isFinite(maxSide) || maxSide < 1) {
    throw new Error('The preview size must be a positive number.');
  }
  const scale = Math.min(maxSide / dimensions.width, maxSide / dimensions.height);
  return {
    width: Math.max(1, Math.round(dimensions.width * scale)),
    height: Math.max(1, Math.round(dimensions.height * scale)),
  };
}

export function getCoverCrop(
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
  focusX = 0.5,
  focusY = 0.5,
  zoom = 1,
): CoverCrop {
  if (
    ![imageWidth, imageHeight, frameWidth, frameHeight, focusX, focusY, zoom].every(
      Number.isFinite,
    ) ||
    imageWidth <= 0 ||
    imageHeight <= 0 ||
    frameWidth <= 0 ||
    frameHeight <= 0 ||
    focusX < 0 ||
    focusX > 1 ||
    focusY < 0 ||
    focusY > 1 ||
    zoom < 1 ||
    zoom > MAX_IMAGE_CROP_ZOOM
  ) {
    throw new Error('The image framing values are invalid.');
  }
  const scale = Math.max(frameWidth / imageWidth, frameHeight / imageHeight) * zoom;
  const sourceWidth = frameWidth / scale;
  const sourceHeight = frameHeight / scale;
  return {
    sourceX: (imageWidth - sourceWidth) * focusX,
    sourceY: (imageHeight - sourceHeight) * focusY,
    sourceWidth,
    sourceHeight,
  };
}

export function panCoverFocus(
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
  focusX: number,
  focusY: number,
  zoom: number,
  dragX: number,
  dragY: number,
): { focusX: number; focusY: number } {
  const crop = getCoverCrop(imageWidth, imageHeight, frameWidth, frameHeight, focusX, focusY, zoom);
  const maxSourceX = imageWidth - crop.sourceWidth;
  const maxSourceY = imageHeight - crop.sourceHeight;
  return {
    focusX:
      maxSourceX === 0
        ? focusX
        : Math.min(1, Math.max(0, focusX - (dragX * crop.sourceWidth) / (maxSourceX * frameWidth))),
    focusY:
      maxSourceY === 0
        ? focusY
        : Math.min(
            1,
            Math.max(0, focusY - (dragY * crop.sourceHeight) / (maxSourceY * frameHeight)),
          ),
  };
}

function gridPlacements(
  count: number,
  width: number,
  height: number,
  gap: number,
): CollagePlacement[] {
  const columns = Math.ceil(Math.sqrt((count * width) / height));
  const rows = Math.ceil(count / columns);
  const cellWidth = (width - gap * (columns - 1)) / columns;
  const cellHeight = (height - gap * (rows - 1)) / rows;
  return Array.from({ length: count }, (_, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    return {
      x: column * (cellWidth + gap),
      y: row * (cellHeight + gap),
      width: cellWidth,
      height: cellHeight,
    };
  });
}

function validatePlacements(
  placements: CollagePlacement[],
  width: number,
  height: number,
): CollagePlacement[] {
  const invalid = placements.some(
    (placement) =>
      !Number.isFinite(placement.x) ||
      !Number.isFinite(placement.y) ||
      !Number.isFinite(placement.width) ||
      !Number.isFinite(placement.height) ||
      placement.width <= 0 ||
      placement.height <= 0 ||
      placement.x < 0 ||
      placement.y < 0 ||
      placement.x + placement.width > width + 0.001 ||
      placement.y + placement.height > height + 0.001,
  );
  if (invalid) {
    throw new Error(
      'Too many images for this canvas and spacing. Reduce spacing or remove images.',
    );
  }
  return placements;
}

export function getCollagePlacements(
  count: number,
  style: CollageStyle,
  width: number,
  height: number,
  gap: number,
): CollagePlacement[] {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('Add at least one valid image to create a collage.');
  }
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    !Number.isFinite(gap) ||
    gap < 0 ||
    gap >= Math.min(width, height)
  ) {
    throw new Error('The collage layout dimensions are invalid.');
  }

  if (style === 'grid' || style === 'polaroid') {
    return validatePlacements(gridPlacements(count, width, height, gap), width, height);
  }
  if (style === 'feature') {
    if (count === 1) return [{ x: 0, y: 0, width, height }];
    const featureWidth = (width - gap) * 0.62;
    const sideWidth = width - featureWidth - gap;
    const side = gridPlacements(count - 1, sideWidth, height, gap);
    return validatePlacements(
      [
        { x: 0, y: 0, width: featureWidth, height },
        ...side.map((placement) => ({ ...placement, x: placement.x + featureWidth + gap })),
      ],
      width,
      height,
    );
  }
  if (style === 'filmstrip') {
    const columns = Math.min(count, 4);
    const rows = Math.ceil(count / columns);
    const cellWidth = (width - gap * (columns - 1)) / columns;
    const cellHeight = (height - gap * (rows - 1)) / rows;
    return validatePlacements(
      Array.from({ length: count }, (_, index) => {
        const row = Math.floor(index / columns);
        const column = index % columns;
        return {
          x: column * (cellWidth + gap),
          y: row * (cellHeight + gap),
          width: cellWidth,
          height: cellHeight,
        };
      }),
      width,
      height,
    );
  }

  const columns = Math.min(count, 3);
  const columnWidth = (width - gap * (columns - 1)) / columns;
  const placements: CollagePlacement[] = [];
  for (let column = 0; column < columns; column += 1) {
    const itemsInColumn = Math.ceil((count - column) / columns);
    const weights = Array.from({ length: itemsInColumn }, (_, row) => [1.12, 0.88, 1][row % 3]);
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    const usableHeight = height - gap * (itemsInColumn - 1);
    let y = 0;
    for (let row = 0; row < itemsInColumn; row += 1) {
      placements.push({
        x: column * (columnWidth + gap),
        y,
        width: columnWidth,
        height: (usableHeight * weights[row]) / totalWeight,
      });
      y += (usableHeight * weights[row]) / totalWeight + gap;
    }
  }
  return validatePlacements(placements, width, height);
}
