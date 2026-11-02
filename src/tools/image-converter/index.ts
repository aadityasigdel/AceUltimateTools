import { lazy } from 'react';
import { Images } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'image-converter',
  name: 'Image Converter',
  description: 'Convert, resize, compress, remove solid backgrounds, and trace raster images to SVG.',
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
    'svg',
    'optimize',
    'vector',
    'transparent',
    'background removal',
    'gif',
  ],
  inputFormats: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  outputFormats: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'application/zip'],
  component: lazy(() => import('./ImageConverterTool')),
};
