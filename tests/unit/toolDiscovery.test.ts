import { describe, expect, it } from 'vitest';
import { tools } from '../../src/tools/registry';
import { filterTools, getRecentTools } from '../../src/utils/toolDiscovery';

const availableTools = tools.filter((tool) => tool.id !== 'template');

describe('tool discovery', () => {
  it('finds tools by task, format, and keyword', () => {
    expect(
      filterTools(availableTools, {
        query: 'make Word document printable',
        category: 'all',
      }).map((tool) => tool.id),
    ).toContain('word-to-pdf');
    expect(
      filterTools(availableTools, {
        query: 'reduce image size',
        category: 'all',
      }).map((tool) => tool.id),
    ).toContain('image-editor');
  });

  it('combines category and favorites filters', () => {
    expect(
      filterTools(availableTools, {
        query: '',
        category: 'image',
        favoriteIds: ['word-to-pdf', 'image-editor'],
      }).map((tool) => tool.id),
    ).toEqual(['image-editor']);
  });

  it('returns distinct recent tools in history order and skips unknown tools', () => {
    const recent = getRecentTools(availableTools, [
      { id: '1', type: 'tool-used', toolId: 'missing-tool', label: 'Unknown', createdAt: '' },
      { id: '2', type: 'tool-used', toolId: 'image-editor', label: 'Image editor', createdAt: '' },
      {
        id: '3',
        type: 'tool-used',
        toolId: 'image-editor',
        label: 'Image editor again',
        createdAt: '',
      },
      { id: '4', type: 'tool-used', toolId: 'word-to-pdf', label: 'Word to PDF', createdAt: '' },
    ]);

    expect(recent.map((tool) => tool.id)).toEqual(['image-editor', 'word-to-pdf']);
  });
});
