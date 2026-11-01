export type ThemePreference = 'system' | 'light' | 'dark' | 'midnight' | 'forest' | 'rose';

export interface ThemePreferenceResult {
  preference: ThemePreference;
  error: string | null;
}

const STORAGE_KEY = 'ultimate-web-tools:theme';

export function isThemePreference(value: unknown): value is ThemePreference {
  return (
    value === 'system' ||
    value === 'light' ||
    value === 'dark' ||
    value === 'midnight' ||
    value === 'forest' ||
    value === 'rose'
  );
}

export function readThemePreference(): ThemePreferenceResult {
  if (typeof window === 'undefined') return { preference: 'midnight', error: null };
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) return { preference: 'midnight', error: null };
    if (!isThemePreference(stored)) {
      return { preference: 'midnight', error: 'Saved theme preference could not be loaded.' };
    }
    return { preference: stored, error: null };
  } catch {
    return { preference: 'midnight', error: 'Theme preference could not be read on this device.' };
  }
}

export function writeThemePreference(preference: ThemePreference): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, preference);
    return true;
  } catch {
    return false;
  }
}

export function applyThemePreference(preference: ThemePreference): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = preference;
  document.documentElement.style.colorScheme =
    preference === 'system'
      ? 'light dark'
      : preference === 'dark' || preference === 'midnight'
        ? 'dark'
        : 'light';
  const systemIsDark =
    preference === 'system' &&
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const themeColor =
    preference === 'forest'
      ? '#f1f7f1'
      : preference === 'rose'
        ? '#fff7f9'
        : preference === 'light' || (preference === 'system' && !systemIsDark)
          ? '#f4f5fa'
          : preference === 'midnight'
            ? '#09070f'
            : '#080a12';
  document
    .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    ?.setAttribute('content', themeColor);
}

export function themeStorageKey(): string {
  return STORAGE_KEY;
}
