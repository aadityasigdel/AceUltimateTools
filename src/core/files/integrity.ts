export interface OutputIntegrityRules {
  expectedMimeType: string;
  signature: (header: Uint8Array, tail: Uint8Array) => boolean;
}

export type OutputIntegrityResult = { valid: true } | { valid: false; message: string };

export async function validateOutputBlob(
  blob: Blob,
  rules: OutputIntegrityRules,
): Promise<OutputIntegrityResult> {
  if (blob.size === 0) {
    return { valid: false, message: 'The generated file is empty.' };
  }
  if (blob.type.toLowerCase() !== rules.expectedMimeType.toLowerCase()) {
    return {
      valid: false,
      message: `The generated file has an unexpected type (expected ${rules.expectedMimeType}).`,
    };
  }

  try {
    const header = new Uint8Array(await blob.slice(0, 1024).arrayBuffer());
    const tail = new Uint8Array(
      await blob.slice(Math.max(0, blob.size - 2048), blob.size).arrayBuffer(),
    );
    if (!rules.signature(header, tail)) {
      return {
        valid: false,
        message: 'The generated file does not have the expected file signature.',
      };
    }
  } catch {
    return { valid: false, message: 'The generated file could not be read for validation.' };
  }

  return { valid: true };
}
