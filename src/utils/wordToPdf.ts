import html2pdf from 'html2pdf.js';
import mammoth from 'mammoth';
import { isWordFile } from './wordToPdfHelpers';

export { isWordFile } from './wordToPdfHelpers';

export type ConversionStage = 'reading' | 'parsing' | 'generating-pdf';

const PDF_CANVAS_SCALE = 1.5;
const MAX_PDF_CANVAS_DIMENSION = 32767;

export interface ConversionProgress {
  stage: ConversionStage;
}

export async function convertWordToPdf(
  file: File,
  onProgress: (progress: ConversionProgress) => void,
): Promise<Blob> {
  if (!isWordFile(file)) throw new Error('Only .docx files are supported.');

  onProgress({ stage: 'reading' });
  const arrayBuffer = await file.arrayBuffer();
  onProgress({ stage: 'parsing' });
  const result = await mammoth.convertToHtml({ arrayBuffer });

  const container = document.createElement('article');
  container.className = 'word-preview';
  container.innerHTML = result.value;
  container.style.position = 'fixed';
  container.style.left = '-100000px';
  container.style.top = '0';
  container.style.width = '794px';
  document.body.appendChild(container);

  try {
    if (Math.ceil(container.scrollHeight * PDF_CANVAS_SCALE) > MAX_PDF_CANVAS_DIMENSION) {
      throw new Error(
        'This document is too long to render reliably as a PDF in this browser. Try converting a shorter document.',
      );
    }

    onProgress({ stage: 'generating-pdf' });
    const worker = html2pdf()
      .set({
        margin: 0.5,
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: {
          scale: PDF_CANVAS_SCALE,
          useCORS: true,
          onclone: (clonedDocument) => {
            const pdfOverlay = clonedDocument.querySelector<HTMLElement>('.html2pdf__overlay');
            if (!pdfOverlay)
              throw new Error('The document preview could not be prepared for PDF rendering.');
            pdfOverlay.style.opacity = '1';
            const pdfContainer = clonedDocument.querySelector<HTMLElement>('.html2pdf__container');
            if (!pdfContainer)
              throw new Error('The document preview could not be prepared for PDF rendering.');
            pdfContainer.style.position = 'static';
            pdfContainer.style.left = 'auto';
            pdfContainer.style.top = 'auto';
            pdfContainer.style.width = '794px';
            pdfContainer.style.height = 'auto';
            const preview = clonedDocument.querySelector<HTMLElement>(
              '.html2pdf__container .word-preview',
            );
            if (!preview)
              throw new Error('The document preview could not be prepared for PDF rendering.');
            preview.style.position = 'static';
            preview.style.left = 'auto';
            preview.style.top = 'auto';
            preview.style.width = '100%';
          },
        },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      })
      .from(container);
    const canvas = await worker.toCanvas().get('canvas');
    if (canvas.width === 0 || canvas.height === 0)
      throw new Error('The document could not be rendered for PDF output.');
    const pdf = await worker.outputPdf('blob');
    return pdf;
  } finally {
    container.remove();
  }
}
