import { useEffect, useRef } from 'react';
import { keyboardShortcuts } from '../../hooks/useKeyboardShortcuts';

interface ShortcutModalProps {
  open: boolean;
  onClose: () => void;
}

export default function ShortcutModal({ open, onClose }: ShortcutModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="shortcut-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcut-heading"
      >
        <div className="modal-header">
          <h2 id="shortcut-heading">Keyboard shortcuts</h2>
          <button
            ref={closeRef}
            className="icon-button"
            type="button"
            aria-label="Close shortcuts"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <ul className="shortcut-list">
          {keyboardShortcuts.map((shortcut) => (
            <li key={shortcut.key}>
              <span>{shortcut.description}</span>
              <kbd>
                {shortcut.meta ? 'Ctrl / ⌘ + ' : ''}
                {shortcut.shift ? 'Shift + ' : ''}
                {shortcut.key}
              </kbd>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
