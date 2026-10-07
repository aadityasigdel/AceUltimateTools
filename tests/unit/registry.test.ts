import { describe, expect, it } from 'vitest';
import { getToolById, getToolRoute, registryErrors, tools } from '../../src/tools/registry';

describe('tool registry', () => {
  it('initializes with valid discovered manifests', () => {
    expect(tools.length).toBeGreaterThan(0);
    expect(registryErrors).toEqual([]);
    expect(tools).toEqual([...tools].sort((a, b) => a.name.localeCompare(b.name)));
  });

  it('looks tools up by identifier and derives their routes consistently', () => {
    const tool = getToolById('image-editor');

    expect(tool?.name).toBe('Image Editor');
    expect(tool && getToolRoute(tool.id)).toBe('/tools/image-editor');
    expect(getToolById('not-registered')).toBeUndefined();
  });
});
