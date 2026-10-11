import { describe, expect, it } from 'vitest';
import { isAcceptedFile } from '../../src/core/components/FileDropzone';

describe('file dropzone validation', () => {
  it('matches accepted file extensions case-insensitively', () => {
    expect(isAcceptedFile({ name: 'report.DOCX' } as File, '.doc,.docx')).toBe(true);
    expect(isAcceptedFile({ name: 'photo.png' } as File, 'image/png,image/jpeg')).toBe(false);
  });
});
