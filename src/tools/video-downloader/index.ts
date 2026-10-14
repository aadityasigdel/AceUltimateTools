import { lazy } from 'react';
import { Video } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'video-downloader',
  name: 'Video Link Inspector',
  description:
    'Validate supported video links and open them through authorized platform workflows.',
  icon: Video,
  category: 'other',
  keywords: ['video', 'youtube', 'tiktok', 'instagram', 'metadata', 'link'],
  component: lazy(() => import('./VideoDownloaderTool')),
};
