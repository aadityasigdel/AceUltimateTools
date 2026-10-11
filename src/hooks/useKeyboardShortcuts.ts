import { useEffect } from 'react';

export interface KeyboardShortcut {
  key: string;
  description: string;
  meta?: boolean;
  shift?: boolean;
}

export const keyboardShortcuts: KeyboardShortcut[] = [
  { key: 'K', description: 'Open keyboard shortcuts', meta: true },
  { key: 'Escape', description: 'Close dialogs and overlays' },
];

interface UseKeyboardShortcutsOptions {
  onOpenShortcuts: () => void;
}

export function useKeyboardShortcuts({ onOpenShortcuts }: UseKeyboardShortcutsOptions): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '');
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenShortcuts();
      } else if (!isTyping && event.key === '?' && event.shiftKey) {
        event.preventDefault();
        onOpenShortcuts();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenShortcuts]);
}
