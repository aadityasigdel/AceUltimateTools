/// <reference types="vite/client" />

declare module 'html2pdf.js' {
  interface PdfOptions {
    margin?: number | number[];
    filename?: string;
    image?: { type: string; quality: number };
    html2canvas?: {
      scale?: number;
      useCORS?: boolean;
      onclone?: (clonedDocument: Document) => void;
    };
    jsPDF?: { unit?: string; format?: string; orientation?: string };
    pagebreak?: { mode?: string[] };
  }

  interface Html2PdfWorker {
    set(options: PdfOptions): Html2PdfWorker;
    from(source: HTMLElement): Html2PdfWorker;
    toCanvas(): Html2PdfWorker;
    get(key: 'canvas'): Promise<HTMLCanvasElement>;
    outputPdf(type: 'blob'): Promise<Blob>;
  }

  function html2pdf(): Html2PdfWorker;
  export default html2pdf;
}
