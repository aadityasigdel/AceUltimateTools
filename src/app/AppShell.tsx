import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useBlocker, useLocation } from 'react-router-dom';
import { Keyboard, Palette, Wrench } from 'lucide-react';
import ConfirmDialog from '../core/components/ConfirmDialog';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { recordHistory } from '../utils/history';
import { getToolById } from '../tools/registry';
import {
  applyThemePreference,
  isThemePreference,
  readThemePreference,
  themeStorageKey,
  writeThemePreference,
} from '../utils/theme';
import ShortcutModal from '../components/common/ShortcutModal';
import type { UnsavedWorkContext } from '../core/unsavedWork';

export default function AppShell() {
  const location = useLocation();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [themeState, setThemeState] = useState(() => readThemePreference());
  const { preference: themePreference, error: themeStatus } = themeState;
  const [historyStatus, setHistoryStatus] = useState<string | null>(null);
  const [hasUnsavedWork, setHasUnsavedWork] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [confirmUpdate, setConfirmUpdate] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);
  const [connectionRestored, setConnectionRestored] = useState(false);
  const lastRecordedPath = useRef<string | null>(null);
  const allowUnloadRef = useRef(false);
  const openShortcuts = useCallback(() => setShortcutsOpen(true), []);
  const focusSearch = useCallback(() => {
    const search = document.getElementById('tool-search');
    if (!search) return false;
    search.focus();
    return true;
  }, []);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsavedWork && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    applyThemePreference(themePreference);
  }, [themePreference]);

  useEffect(() => {
    if (themePreference !== 'system') return;
    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
    const updateSystemThemeColor = () => applyThemePreference('system');
    colorScheme.addEventListener('change', updateSystemThemeColor);
    return () => colorScheme.removeEventListener('change', updateSystemThemeColor);
  }, [themePreference]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== themeStorageKey() && event.key !== null) return;
      const saved = readThemePreference();
      setThemeState(saved);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    const toolId = location.pathname.match(/^\/tools\/([^/]+)/)?.[1];
    if (!toolId) {
      lastRecordedPath.current = null;
      return;
    }
    if (lastRecordedPath.current === location.pathname) return;
    lastRecordedPath.current = location.pathname;
    const toolName = getToolById(toolId)?.name ?? toolId;
    const result = recordHistory({ type: 'tool-used', toolId, label: `Opened ${toolName}` });
    setHistoryStatus(result.error);
  }, [location.pathname]);

  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true);
      setConnectionRestored(false);
    };
    const handleOnline = () => {
      setIsOffline(false);
      setConnectionRestored(true);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    if (!connectionRestored) return;
    const timer = window.setTimeout(() => setConnectionRestored(false), 5000);
    return () => window.clearTimeout(timer);
  }, [connectionRestored]);

  useEffect(() => {
    if (!hasUnsavedWork) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (allowUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [hasUnsavedWork]);

  useEffect(() => {
    const handleUpdateAvailable = () => {
      setUpdateAvailable(true);
      setUpdateError(null);
    };
    const handleServiceWorkerError = () =>
      setUpdateError(
        'Offline app updates could not be checked. The current version remains available.',
      );
    window.addEventListener('app:updateavailable', handleUpdateAvailable);
    window.addEventListener('app:serviceworkererror', handleServiceWorkerError);
    return () => {
      window.removeEventListener('app:updateavailable', handleUpdateAvailable);
      window.removeEventListener('app:serviceworkererror', handleServiceWorkerError);
    };
  }, []);

  useKeyboardShortcuts({ onOpenShortcuts: openShortcuts, onFocusSearch: focusSearch });

  async function applyWaitingUpdate(): Promise<void> {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const waitingWorker = registration?.waiting;
      if (!waitingWorker) {
        throw new Error('The waiting update is no longer available. Reload later to check again.');
      }

      const reloadAfterUpdate = () => window.location.reload();
      navigator.serviceWorker.addEventListener('controllerchange', reloadAfterUpdate, {
        once: true,
      });
      allowUnloadRef.current = true;
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      setHasUnsavedWork(false);
      setUpdateAvailable(false);
      setConfirmUpdate(false);
      setUpdateError(null);
    } catch (error) {
      allowUnloadRef.current = false;
      setUpdateError(
        error instanceof Error ? error.message : 'The app update could not be applied.',
      );
      setConfirmUpdate(false);
    }
  }

  function changeTheme(value: string): void {
    if (!isThemePreference(value)) return;
    applyThemePreference(value);
    const saved = writeThemePreference(value);
    setThemeState({
      preference: value,
      error: saved ? null : 'Theme changed for this visit but could not be saved on this device.',
    });
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header>
        <Link className="brand" to="/">
          <Wrench className="brand-mark" aria-hidden="true" size={18} />
          Ultimate Web Tools
        </Link>
        <div className="header-controls">
          <label className="theme-control">
            <Palette aria-hidden="true" size={17} />
            <span>Theme</span>
            <select
              aria-label="Color theme"
              value={themePreference}
              onChange={(event) => changeTheme(event.target.value)}
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="midnight">Midnight</option>
              <option value="forest">Forest</option>
              <option value="rose">Rose</option>
            </select>
          </label>
          <button
            className="shortcut-trigger"
            type="button"
            aria-label="Open keyboard shortcuts (Ctrl or Command plus K)"
            onClick={openShortcuts}
          >
            <Keyboard aria-hidden="true" size={16} />
            <span>Shortcuts</span>
            <kbd>Ctrl / ⌘ + K</kbd>
          </button>
        </div>
      </header>
      {isOffline && (
        <div className="network-status network-status-offline" role="status">
          You’re offline. Local tools remain available; network-dependent metadata is unavailable.
        </div>
      )}
      {connectionRestored && !isOffline && (
        <div className="network-status" role="status">
          Connection restored. Retry any network-dependent action that failed.
        </div>
      )}
      {updateAvailable && (
        <div className="network-status update-status">
          <span role="status">An app update is ready. Reload to use the latest version.</span>
          <button className="update-action" type="button" onClick={() => setConfirmUpdate(true)}>
            Review update
          </button>
        </div>
      )}
      {updateError && (
        <p className="app-status" role="alert">
          {updateError}
        </p>
      )}
      {themeStatus && (
        <p className="app-status" role="status">
          {themeStatus}
        </p>
      )}
      {historyStatus && (
        <p className="app-status" role="status">
          {historyStatus}
        </p>
      )}
      <Outlet context={{ setUnsavedWork: setHasUnsavedWork } satisfies UnsavedWorkContext} />
      <ShortcutModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave with unsaved changes?"
        description="Your work on this page has not been saved or exported. Leave and discard those changes?"
        confirmLabel="Leave page"
        onCancel={() => {
          if (blocker.state === 'blocked') blocker.reset();
        }}
        onConfirm={() => {
          if (blocker.state === 'blocked') {
            setHasUnsavedWork(false);
            blocker.proceed();
          }
        }}
      />
      <ConfirmDialog
        open={confirmUpdate}
        title="Update the app?"
        description={
          hasUnsavedWork
            ? 'The app will reload to apply the update. Export your image first, or confirm to discard its unexported changes.'
            : 'The app will reload to apply the update. Any temporary work on this page will be lost.'
        }
        confirmLabel="Update now"
        onCancel={() => setConfirmUpdate(false)}
        onConfirm={() => void applyWaitingUpdate()}
      />
    </div>
  );
}
