export interface SupportedFileFormat {
  extension: string;
  mimeTypes: readonly string[];
  matchesSignature: (bytes: Uint8Array) => boolean;
}

export interface FileValidationOptions {
  formats: readonly SupportedFileFormat[];
  maxBytes?: number;
}

export interface FileMetadata {
  name: string;
  size: number;
  type: string;
  extension: string;
}

export function formatFileSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export type FileValidationIssueCode =
  | 'empty'
  | 'too-large'
  | 'unsupported-extension'
  | 'mime-mismatch'
  | 'invalid-signature'
  | 'unreadable';

export interface FileValidationIssue {
  code: FileValidationIssueCode;
  message: string;
}

export type FileValidationResult =
  | { valid: true; metadata: FileMetadata }
  | { valid: false; metadata: FileMetadata; issues: FileValidationIssue[] };

function getExtension(name: string): string {
  const lastDot = name.lastIndexOf('.');
  return lastDot <= 0 ? '' : name.slice(lastDot).toLowerCase();
}

function getMetadata(file: File): FileMetadata {
  return {
    name: file.name,
    size: file.size,
    type: file.type.toLowerCase(),
    extension: getExtension(file.name),
  };
}

export async function validateFile(
  file: File,
  options: FileValidationOptions,
): Promise<FileValidationResult> {
  const metadata = getMetadata(file);
  const issues: FileValidationIssue[] = [];

  if (file.size === 0) {
    issues.push({ code: 'empty', message: 'The selected file is empty.' });
  }
  if (options.maxBytes !== undefined && file.size > options.maxBytes) {
    issues.push({
      code: 'too-large',
      message: `The file exceeds the configured maximum of ${formatFileSize(options.maxBytes)}.`,
    });
  }

  const format = options.formats.find(
    (candidate) => metadata.extension === candidate.extension.toLowerCase(),
  );
  if (!format) {
    issues.push({
      code: 'unsupported-extension',
      message: metadata.extension
        ? `The ${metadata.extension} extension is not supported. Supported extensions: ${options.formats
            .map((candidate) => candidate.extension)
            .join(', ')}.`
        : `The file has no supported extension. Supported extensions: ${options.formats
            .map((candidate) => candidate.extension)
            .join(', ')}.`,
    });
  }

  if (format && metadata.type) {
    const acceptedMimeTypes = [
      ...format.mimeTypes.map((mimeType) => mimeType.toLowerCase()),
      'application/octet-stream',
    ];
    if (!acceptedMimeTypes.includes(metadata.type)) {
      issues.push({
        code: 'mime-mismatch',
        message: `The browser-reported MIME type does not match ${metadata.extension}; verify the file extension and contents.`,
      });
    }
  }

  if (issues.length === 0 && format) {
    try {
      const sample = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      if (!format.matchesSignature(sample)) {
        issues.push({
          code: 'invalid-signature',
          message: `The file contents do not match the supported signature for ${metadata.extension}.`,
        });
      }
    } catch {
      issues.push({
        code: 'unreadable',
        message: 'The file could not be read. Choose it again and retry.',
      });
    }
  }

  return issues.length > 0 ? { valid: false, metadata, issues } : { valid: true, metadata };
}
