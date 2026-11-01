import { lazy } from 'react';
import { Images } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'image-converter',
  name: 'Image Converter',
  description: 'Convert, resize, and compress images in local batches.',
  icon: Images,
  category: 'image',
  keywords: [
    'image',
    'convert',
    'compression',
    'compress',
    'resize',
    'batch',
    'png',
    'jpeg',
    'webp',
    'optimize',
  ],
  inputFormats: ['image/png', 'image/jpeg', 'image/webp'],
  outputFormats: ['image/png', 'image/jpeg', 'image/webp', 'application/zip'],
  component: lazy(() => import('./ImageConverterTool')),
};
