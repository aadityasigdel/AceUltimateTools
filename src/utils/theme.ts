export type ThemePreference = 'system' | 'light' | 'dark';

export interface ThemePreferenceResult {
  preference: ThemePreference;
  error: string | null;
}

const STORAGE_KEY = 'ultimate-web-tools:theme';

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function readThemePreference(): ThemePreferenceResult {
  if (typeof window === 'undefined') return { preference: 'system', error: null };
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) return { preference: 'system', error: null };
    if (!isThemePreference(stored)) {
      return { preference: 'system', error: 'Saved theme preference could not be loaded.' };
    }
    return { preference: stored, error: null };
  } catch {
    return { preference: 'system', error: 'Theme preference could not be read on this device.' };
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
  document.documentElement.style.colorScheme = preference === 'system' ? 'light dark' : preference;
}

export function themeStorageKey(): string {
  return STORAGE_KEY;
}
