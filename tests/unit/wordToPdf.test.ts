import { describe, expect, it } from 'vitest';
import { isWordFile, outputFileName } from '../../src/utils/wordToPdfHelpers';

describe('Word to PDF helpers', () => {
  it('accepts only DOCX extensions', () => {
    expect(isWordFile(new File([], 'report.doc'))).toBe(false);
    expect(isWordFile(new File([], 'report.DOCX'))).toBe(true);
    expect(isWordFile(new File([], 'report.txt'))).toBe(false);
  });

  it('creates a PDF filename from a Word filename', () => {
    expect(outputFileName('report.docx')).toBe('report.pdf');
    expect(outputFileName('legacy.DOCX')).toBe('legacy.pdf');
  });
});
