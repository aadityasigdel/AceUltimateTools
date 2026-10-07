import { lazy } from 'react';
import { FileText } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { validateToolManifests } from '../../src/tools/registryValidation';

function createManifest(overrides: Record<string, unknown> = {}) {
  return {
    id: 'sample-tool',
    name: 'Sample tool',
    description: 'A tool used to test registry validation.',
    icon: FileText,
    category: 'document',
    keywords: ['sample'],
    component: lazy(() => Promise.resolve({ default: () => null })),
    ...overrides,
  };
}

function validate(manifests: unknown[]) {
  return validateToolManifests(
    manifests.map((manifest, index) => ({
      source: `./tool-${index}/index.ts`,
      manifest,
    })),
  );
}

describe('tool manifest validation', () => {
  it('accepts a valid manifest and optional well-formed format metadata', () => {
    const result = validate([
      createManifest({ inputFormats: ['.docx'], outputFormats: ['application/pdf'] }),
    ]);

    expect(result.errors).toEqual([]);
    expect(result.tools).toHaveLength(1);
    expect(result.tools[0]).toMatchObject({
      id: 'sample-tool',
      inputFormats: ['.docx'],
      outputFormats: ['application/pdf'],
    });
  });

  it('reports missing required fields', () => {
    const result = validate([{ id: 'incomplete-tool' }]);

    expect(result.tools).toHaveLength(0);
    expect(result.errors[0]?.issues).toEqual(
      expect.arrayContaining([
        'name must be a non-empty string.',
        'description must be a non-empty string.',
        'icon must be a valid Lucide icon component.',
        'category must be one of: document, image, text, dev, other.',
        'keywords must be a non-empty list of non-empty strings.',
        'component must be created with React lazy() and provide a component loader.',
      ]),
    );
  });

  it('rejects non-object malformed manifests', () => {
    const result = validate([null, []]);

    expect(result.tools).toHaveLength(0);
    expect(result.errors).toHaveLength(2);
    expect(
      result.errors.every((error) => error.issues.includes('Manifest must be an object.')),
    ).toBe(true);
  });

  it('rejects invalid identifiers that cannot form a valid derived route', () => {
    const result = validate([createManifest({ id: '../sample' })]);

    expect(result.tools).toHaveLength(0);
    expect(result.errors[0]?.issues).toContain(
      'id must use lowercase letters, numbers, and single hyphens.',
    );
    expect(result.errors[0]?.issues).toContain(
      'a derived tool route cannot be created without a valid id.',
    );
  });

  it('rejects explicit route declarations because routes are derived from ids', () => {
    const result = validate([createManifest({ route: '/tools/other' })]);

    expect(result.tools).toHaveLength(0);
    expect(result.errors[0]?.issues).toContain(
      'route is derived from id and must not be declared.',
    );
  });

  it('rejects all registrations with duplicate identifiers and derived routes', () => {
    const result = validate([createManifest(), createManifest({ name: 'Duplicate sample tool' })]);

    expect(result.tools).toHaveLength(0);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]?.issues).toContain('id "sample-tool" is duplicated.');
    expect(result.errors[0]?.issues).toContain('derived route "/tools/sample-tool" is duplicated.');
  });

  it('rejects malformed optional input and output format metadata', () => {
    const result = validate([
      createManifest({ inputFormats: ['.docx', '.DOCX'], outputFormats: 'application/pdf' }),
    ]);

    expect(result.tools).toHaveLength(0);
    expect(result.errors[0]?.issues).toContain(
      'inputFormats must contain unique file extensions or MIME types when provided.',
    );
    expect(result.errors[0]?.issues).toContain(
      'outputFormats must contain unique file extensions or MIME types when provided.',
    );
  });

  it('rejects format labels that are not file extensions or MIME types', () => {
    const result = validate([createManifest({ inputFormats: ['word document'] })]);

    expect(result.tools).toHaveLength(0);
    expect(result.errors[0]?.issues).toContain(
      'inputFormats must contain unique file extensions or MIME types when provided.',
    );
  });

  it('rejects manifests without a lazy component loader', () => {
    const result = validate([createManifest({ component: undefined })]);

    expect(result.tools).toHaveLength(0);
    expect(result.errors[0]?.issues).toContain(
      'component must be created with React lazy() and provide a component loader.',
    );
  });

  it('keeps multiple valid tools when another manifest is invalid', () => {
    const result = validate([
      createManifest({ id: 'first-tool' }),
      { id: 'invalid/tool' },
      createManifest({ id: 'second-tool' }),
    ]);

    expect(result.tools.map((tool) => tool.id)).toEqual(['first-tool', 'second-tool']);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.source).toBe('./tool-1/index.ts');
  });
});
