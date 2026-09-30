import html2pdf from 'html2pdf.js';
import mammoth from 'mammoth';
import { isWordFile } from './wordToPdfHelpers';

export { isWordFile } from './wordToPdfHelpers';

export interface ConversionProgress {
  percent: number;
  status: 'converting' | 'completed';
}

export async function convertWordToPdf(
  file: File,
  onProgress: (progress: ConversionProgress) => void,
): Promise<Blob> {
  if (!isWordFile(file)) throw new Error('Only .doc and .docx files are accepted.');
  if (!/\.docx$/i.test(file.name)) {
    throw new Error(
      'Legacy .doc files are accepted for queue validation, but only .docx can be converted in-browser.',
    );
  }

  onProgress({ percent: 15, status: 'converting' });
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  onProgress({ percent: 55, status: 'converting' });

  const container = document.createElement('article');
  container.className = 'word-preview';
  container.innerHTML = result.value;
  container.style.position = 'fixed';
  container.style.left = '-100000px';
  container.style.top = '0';
  container.style.width = '794px';
  document.body.appendChild(container);

  try {
    const pdf = await html2pdf()
      .set({
        margin: 0.5,
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: { scale: 1.5, useCORS: true },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      })
      .from(container)
      .outputPdf('blob');
    onProgress({ percent: 100, status: 'completed' });
    return pdf;
  } finally {
    container.remove();
  }
}
