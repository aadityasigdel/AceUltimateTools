export function isWordFile(file: File): boolean {
  return /\.(docx?|DOCX?)$/.test(file.name);
}

export function outputFileName(fileName: string): string {
  return fileName.replace(/\.(docx?)$/i, '') + '.pdf';
}
