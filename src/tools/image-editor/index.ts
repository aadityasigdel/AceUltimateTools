import { lazy } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'image-editor',
  name: 'Image Editor',
  description: 'Crop, resize, adjust, flip, and export images locally.',
  icon: ImageIcon,
  category: 'image',
  keywords: ['image', 'crop', 'resize', 'filters', 'compress', 'convert'],
  component: lazy(() => import('./ImageEditorTool')),
};
