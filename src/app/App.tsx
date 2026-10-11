import { BrowserRouter } from 'react-router-dom';
import { Link, useLocation } from 'react-router-dom';
import { useCallback, useState } from 'react';
import { useEffect } from 'react';
import { Router } from './router';
import ShortcutModal from '../components/common/ShortcutModal';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { recordHistory } from '../utils/history';

function AppShell() {
  const location = useLocation();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const openShortcuts = useCallback(() => setShortcutsOpen(true), []);

  useEffect(() => {
    const toolId = location.pathname.match(/^\/tools\/([^/]+)/)?.[1];
    if (toolId) {
      recordHistory({ type: 'tool-used', toolId, label: `Opened ${toolId}` });
    }
  }, [location.pathname]);

  useKeyboardShortcuts({ onOpenShortcuts: openShortcuts });

  return (
    <div className="app-shell">
      <header>
        <Link className="brand" to="/">
          🧰 Ultimate Web Tools
        </Link>
        <button className="shortcut-trigger" type="button" onClick={openShortcuts}>
          Shortcuts <kbd>Ctrl / ⌘ + K</kbd>
        </button>
      </header>
      <Router />
      <ShortcutModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
