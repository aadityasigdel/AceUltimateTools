import { lazy } from 'react';
import { Wand2 } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'template',
  name: 'Template Tool',
  description: 'Copy this folder to start a new tool.',
  icon: Wand2,
  category: 'other',
  keywords: ['template', 'example'],
  component: lazy(() => import('./TemplateTool')),
};
