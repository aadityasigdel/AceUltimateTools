export function sanitizeDownloadFileName(fileName: string): string {
  const sanitized = fileName
    .replace(/[<>:"/\\|?*]/g, '_')
    .split('')
    .filter((character) => character.charCodeAt(0) >= 32)
    .join('')
    .replace(/[. ]+$/g, '')
    .trim();
  return sanitized && sanitized !== '.' && sanitized !== '..' ? sanitized : 'download';
}

export function uniqueFileName(fileName: string, existingNames: ReadonlySet<string>): string {
  const safeName = sanitizeDownloadFileName(fileName);
  const dot = safeName.lastIndexOf('.');
  const stem = dot > 0 ? safeName.slice(0, dot) : safeName;
  const extension = dot > 0 ? safeName.slice(dot) : '';
  let candidate = safeName;
  let suffix = 2;

  while (existingNames.has(candidate.toLowerCase())) {
    candidate = `${stem} (${suffix})${extension}`;
    suffix += 1;
  }

  return candidate;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  let anchor: HTMLAnchorElement | undefined;
  let cleanupScheduled = false;

  try {
    anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = sanitizeDownloadFileName(fileName);
    anchor.style.display = 'none';
    document.body.append(anchor);
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    cleanupScheduled = true;
  } finally {
    try {
      anchor?.remove();
    } finally {
      if (!cleanupScheduled) URL.revokeObjectURL(url);
    }
  }
}
