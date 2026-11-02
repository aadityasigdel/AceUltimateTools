import { lazy } from 'react';
import { Video } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'video-downloader',
  name: 'Video and Link Inspector',
  description:
    'Check website URLs for local warning signs, validate supported video links, and download authorized media.',
  icon: Video,
  category: 'other',
  keywords: [
    'video',
    'download',
    'mp4',
    'webm',
    'youtube',
    'tiktok',
    'instagram',
    'metadata',
    'link',
    'url safety',
    'domain check',
    'shortened link',
    'scam warning',
  ],
  component: lazy(() => import('./VideoDownloaderTool')),
};
