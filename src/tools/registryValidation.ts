import type { LazyExoticComponent, ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { ToolCategory, ToolManifest } from './types';

export interface ToolManifestInput {
  source: string;
  manifest: unknown;
}

export interface ToolRegistryError {
  source: string;
  toolId?: string;
  issues: string[];
}

export interface ToolRegistryValidation {
  tools: ToolManifest[];
  errors: ToolRegistryError[];
}

const categories: readonly ToolCategory[] = ['document', 'image', 'text', 'dev', 'other'];
const toolIdPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const extensionPattern = /^\.[a-z0-9][a-z0-9.+-]*$/i;
const mediaTypePattern = /^[a-z0-9][a-z0-9.+-]*\/(?:[a-z0-9][a-z0-9.+-]*|\*)$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isIcon(value: unknown): value is LucideIcon {
  if (typeof value === 'function') return true;
  if (!isRecord(value)) return false;
  return value.$$typeof === Symbol.for('react.forward_ref');
}

function isLazyComponent(value: unknown): value is LazyExoticComponent<ComponentType> {
  return isRecord(value) && value.$$typeof === Symbol.for('react.lazy');
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every((item) => isNonEmptyString(item));
}

function isFormatList(value: unknown): value is string[] {
  return (
    isStringList(value) &&
    value.every(
      (format) =>
        format.trim() === format &&
        (extensionPattern.test(format) || mediaTypePattern.test(format)),
    ) &&
    new Set(value.map((format) => format.toLowerCase())).size === value.length
  );
}

function validateManifest(input: ToolManifestInput): {
  manifest?: ToolManifest;
  error?: ToolRegistryError;
} {
  const { source, manifest: candidate } = input;
  if (!isRecord(candidate)) {
    return { error: { source, issues: ['Manifest must be an object.'] } };
  }

  const issues: string[] = [];
  const toolId = isNonEmptyString(candidate.id) ? candidate.id : undefined;
  const name = isNonEmptyString(candidate.name) ? candidate.name : undefined;
  const description = isNonEmptyString(candidate.description) ? candidate.description : undefined;
  const icon = isIcon(candidate.icon) ? candidate.icon : undefined;
  const category = categories.find((item) => item === candidate.category);
  const keywords = isStringList(candidate.keywords) ? candidate.keywords : undefined;
  const component = isLazyComponent(candidate.component) ? candidate.component : undefined;
  const inputFormats = isFormatList(candidate.inputFormats) ? candidate.inputFormats : undefined;
  const outputFormats = isFormatList(candidate.outputFormats) ? candidate.outputFormats : undefined;

  if ('route' in candidate) {
    issues.push('route is derived from id and must not be declared.');
  }
  if (!toolId || !toolIdPattern.test(toolId)) {
    issues.push('id must use lowercase letters, numbers, and single hyphens.');
    issues.push('a derived tool route cannot be created without a valid id.');
  }
  if (!name) issues.push('name must be a non-empty string.');
  if (!description) {
    issues.push('description must be a non-empty string.');
  }
  if (!icon) issues.push('icon must be a valid Lucide icon component.');
  if (!category) {
    issues.push(`category must be one of: ${categories.join(', ')}.`);
  }
  if (!keywords) {
    issues.push('keywords must be a non-empty list of non-empty strings.');
  }
  if (!component) {
    issues.push('component must be created with React lazy() and provide a component loader.');
  }

  for (const formatField of ['inputFormats', 'outputFormats'] as const) {
    if (formatField in candidate) {
      const formats = formatField === 'inputFormats' ? inputFormats : outputFormats;
      if (!formats) {
        issues.push(
          `${formatField} must contain unique file extensions or MIME types when provided.`,
        );
      }
    }
  }

  if (
    issues.length > 0 ||
    !toolId ||
    !name ||
    !description ||
    !icon ||
    !category ||
    !keywords ||
    !component
  ) {
    return {
      error: {
        source,
        ...(toolId ? { toolId } : {}),
        issues: issues.length > 0 ? issues : ['Manifest fields failed validation.'],
      },
    };
  }

  return {
    manifest: {
      id: toolId,
      name,
      description,
      icon,
      category,
      keywords,
      component,
      ...(inputFormats === undefined ? {} : { inputFormats }),
      ...(outputFormats === undefined ? {} : { outputFormats }),
    },
  };
}

export function getToolRoute(id: string): string {
  return `/tools/${id}`;
}

export function validateToolManifests(
  inputs: readonly ToolManifestInput[],
): ToolRegistryValidation {
  const valid: Array<{ source: string; manifest: ToolManifest }> = [];
  const errors: ToolRegistryError[] = [];

  for (const input of inputs) {
    const result = validateManifest(input);
    if (result.manifest) valid.push({ source: input.source, manifest: result.manifest });
    if (result.error) errors.push(result.error);
  }

  const idCounts = new Map<string, number>();
  const routeCounts = new Map<string, number>();
  for (const { manifest } of valid) {
    idCounts.set(manifest.id, (idCounts.get(manifest.id) ?? 0) + 1);
    const route = getToolRoute(manifest.id);
    routeCounts.set(route, (routeCounts.get(route) ?? 0) + 1);
  }

  const tools: ToolManifest[] = [];
  for (const { source, manifest } of valid) {
    const issues: string[] = [];
    if ((idCounts.get(manifest.id) ?? 0) > 1) {
      issues.push(`id "${manifest.id}" is duplicated.`);
    }
    const route = getToolRoute(manifest.id);
    if ((routeCounts.get(route) ?? 0) > 1) {
      issues.push(`derived route "${route}" is duplicated.`);
    }
    if (issues.length > 0) {
      errors.push({ source, toolId: manifest.id, issues });
    } else {
      tools.push(manifest);
    }
  }

  return { tools, errors };
}
