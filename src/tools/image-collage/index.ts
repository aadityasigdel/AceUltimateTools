import { lazy } from 'react';
import { Images } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'image-collage',
  name: 'Image Collage Maker',
  description: 'Arrange many images into a custom layout and export a collage locally.',
  icon: Images,
  category: 'image',
  keywords: [
    'image',
    'collage',
    'photo grid',
    'mosaic',
    'masonry',
    'filmstrip',
    'polaroid',
    'photo layout',
    'combine images',
  ],
  inputFormats: ['image/png', 'image/jpeg', 'image/webp'],
  outputFormats: ['image/png'],
  component: lazy(() => import('./ImageCollageTool')),
};
