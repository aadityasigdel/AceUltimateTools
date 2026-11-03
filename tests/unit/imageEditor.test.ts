import { describe, expect, it } from 'vitest';
import {
  addEditorElement,
  addEditorLayer,
  createEditorLayer,
  createInitialState,
  duplicateEditorLayer,
  editorBlendModes,
  filterString,
  getRotatedDimensions,
  moveEditorLayer,
  outputFileName,
  removeEditorElement,
  removeEditorLayer,
  updateEditorLayer,
  updateEditorText,
} from '../../src/utils/imageEditor';

describe('image editor helpers', () => {
  it('creates a full-image initial crop', () => {
    expect(createInitialState(800, 600).crop).toEqual({ x: 0, y: 0, width: 800, height: 600 });
  });

  it('swaps dimensions for quarter turns', () => {
    expect(getRotatedDimensions(800, 600, 90)).toEqual({ width: 600, height: 800 });
  });

  it('creates a filter string and output name', () => {
    expect(
      filterString({
        brightness: 100,
        contrast: 100,
        saturation: 100,
        grayscale: 0,
        sepia: 0,
        hue: 0,
        blur: 0,
        invert: 0,
      }),
    ).toContain('hue-rotate(0deg)');
    expect(outputFileName('photo.jpeg', 'webp')).toBe('photo.webp');
  });

  it('creates an editable default layer without changing the source crop', () => {
    const state = createInitialState(800, 600);
    expect(state.layers).toEqual([createEditorLayer('layer-1', 'Layer 1')]);
    expect(state.crop).toEqual({ x: 0, y: 0, width: 800, height: 600 });
  });

  it('adds, reorders, updates, and removes overlay layers immutably', () => {
    const first = createEditorLayer('layer-1', 'Layer 1');
    const second = createEditorLayer('layer-2', 'Layer 2');
    const layers = addEditorLayer([first], second);
    const reordered = moveEditorLayer(layers, second.id, -1);
    expect(reordered.map((layer) => layer.id)).toEqual(['layer-2', 'layer-1']);
    expect(layers.map((layer) => layer.id)).toEqual(['layer-1', 'layer-2']);

    const updated = updateEditorLayer(reordered, second.id, { opacity: 0.5, visible: false });
    expect(updated[0]).toMatchObject({ opacity: 0.5, visible: false });
    expect(removeEditorLayer(updated, second.id).map((layer) => layer.id)).toEqual(['layer-1']);
  });

  it('duplicates a layer and its drawing data without sharing mutable elements', () => {
    const original = {
      ...createEditorLayer('layer-1', 'Sketch'),
      elements: [
        {
          type: 'stroke' as const,
          points: [{ x: 10, y: 20 }],
          color: '#ffffff',
          width: 4,
        },
      ],
    };
    const duplicated = duplicateEditorLayer([original], original.id, 'layer-2');

    expect(duplicated[1]).toMatchObject({
      id: 'layer-2',
      name: 'Sketch copy',
      elements: original.elements,
    });
    expect(duplicated[1].elements).not.toBe(original.elements);
    expect(duplicated[1].elements[0]).not.toBe(original.elements[0]);
    if (duplicated[1].elements[0].type !== 'stroke') throw new Error('Expected a brush stroke.');
    if (original.elements[0].type !== 'stroke') throw new Error('Expected a brush stroke.');
    expect(duplicated[1].elements[0].points[0]).not.toBe(original.elements[0].points[0]);
    const unchangedLayers = [original];
    expect(duplicateEditorLayer(unchangedLayers, 'missing', 'layer-2')).toBe(unchangedLayers);
  });

  it('exposes the standard Canvas blend modes used by common layer workflows', () => {
    expect(editorBlendModes).toEqual(
      expect.arrayContaining([
        'multiply',
        'screen',
        'color-dodge',
        'color-burn',
        'soft-light',
        'hard-light',
        'difference',
        'hue',
        'saturation',
        'color',
        'luminosity',
      ]),
    );
  });

  it('adds annotations only to the selected overlay layer', () => {
    const first = createEditorLayer('layer-1', 'Layer 1');
    const second = createEditorLayer('layer-2', 'Layer 2');
    const annotation = {
      type: 'text' as const,
      id: 'text-1',
      x: 20,
      y: 40,
      text: 'Hello',
      color: '#ffffff',
      fontSize: 32,
      fontFamily: 'sans-serif',
      bold: false,
    };
    const layers = addEditorElement([first, second], second.id, annotation);
    expect(layers[0].elements).toEqual([]);
    expect(layers[1].elements).toEqual([annotation]);

    const updated = updateEditorText(layers, second.id, annotation.id, {
      x: 90,
      y: 120,
      fontSize: 64,
    });
    expect(updated[1].elements[0]).toMatchObject({ x: 90, y: 120, fontSize: 64 });
    expect(layers[1].elements).toEqual([annotation]);
  });

  it('removes a selected overlay element without mutating its source layer', () => {
    const element = {
      type: 'text' as const,
      id: 'text-1',
      x: 20,
      y: 40,
      text: 'Hello',
      color: '#ffffff',
      fontSize: 32,
      fontFamily: 'sans-serif',
      bold: false,
    };
    const layers = [{ ...createEditorLayer('layer-1', 'Layer 1'), elements: [element] }];
    const next = removeEditorElement(layers, 'layer-1', 0);

    expect(next[0].elements).toEqual([]);
    expect(layers[0].elements).toEqual([element]);
  });
});
