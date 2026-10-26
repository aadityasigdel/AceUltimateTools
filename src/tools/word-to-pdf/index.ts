import { lazy } from 'react';
import { FileText } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'word-to-pdf',
  name: 'Word to PDF',
  description: 'Convert one or many DOCX files to PDF in your browser.',
  icon: FileText,
  category: 'document',
  keywords: ['word', 'document', 'printable', 'docx', 'pdf', 'convert'],
  component: lazy(() => import('./WordToPdfTool')),
};
