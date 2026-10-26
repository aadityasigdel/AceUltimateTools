import mammoth from 'mammoth';
import { describe, expect, it } from 'vitest';
import { createFormattingDocx } from '../fixtures/docxFormatting';

describe('DOCX formatting conversion profile', () => {
  it('converts headings, text emphasis, lists, tables, and hyperlinks to HTML', async () => {
    const arrayBuffer = await createFormattingDocx();
    const { value } = await mammoth.convertToHtml({ buffer: Buffer.from(arrayBuffer) });

    expect(value).toContain('<h1>Fidelity fixture heading</h1>');
    expect(value).toContain('<strong>bold text</strong>');
    expect(value).toContain('<em>italic text</em>');
    expect(value).toContain('<ul><li>Fidelity fixture list item</li></ul>');
    expect(value).toContain('<table>');
    expect(value).toContain('<td><p>Table cell one</p></td>');
    expect(value).toContain('<a href="https://example.test/">Fidelity fixture link</a>');
  });
});
