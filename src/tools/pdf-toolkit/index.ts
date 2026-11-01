import { lazy } from 'react';
import { Files } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'pdf-toolkit',
  name: 'PDF Toolkit',
  description: 'Merge, split, organize, and edit PDF pages locally in your browser.',
  icon: Files,
  category: 'document',
  keywords: ['pdf', 'merge', 'split', 'rotate', 'reorder', 'extract', 'watermark', 'pages'],
  inputFormats: ['application/pdf'],
  outputFormats: ['application/pdf', 'application/zip'],
  component: lazy(() => import('./PdfToolkitTool')),
};
