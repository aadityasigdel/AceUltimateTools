import { describe, expect, it } from 'vitest';
import { tools } from '../../src/tools/registry';

describe('tool registry', () => {
  it('discovers the template manifest', () => {
    expect(tools.some((tool) => tool.id === 'template')).toBe(true);
  });
});
