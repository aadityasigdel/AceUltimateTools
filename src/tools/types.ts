import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

export type ToolCategory = 'document' | 'image' | 'text' | 'dev' | 'other';

export interface ToolManifest {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  category: ToolCategory;
  keywords: string[];
  inputFormats?: string[];
  outputFormats?: string[];
  component: LazyExoticComponent<ComponentType>;
}
