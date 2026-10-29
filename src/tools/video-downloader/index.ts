import { lazy } from 'react';
import { Video } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'video-downloader',
  name: 'Video Link Downloader',
  description:
    'Download direct MP4, WebM, or Ogg file links in the browser, and validate YouTube, TikTok, and Instagram links.',
  icon: Video,
  category: 'other',
  keywords: ['video', 'download', 'mp4', 'webm', 'youtube', 'tiktok', 'instagram', 'metadata', 'link'],
  component: lazy(() => import('./VideoDownloaderTool')),
};
