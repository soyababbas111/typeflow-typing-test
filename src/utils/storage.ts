import { StoredTestResult, ThemeMode } from '../types/typing';

const KEYS = {
  history: 'typeflow_history_v1',
  theme: 'typeflow_theme_v1',
  sound: 'typeflow_sound_v1',
  customText: 'typeflow_custom_text_v1',
} as const;

const MAX_HISTORY = 10;

function isStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const testKey = '__tf_probe__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function loadThemePreference(): ThemeMode {
  if (!isStorageAvailable()) return 'dark';
  try {
    const val = window.localStorage.getItem(KEYS.theme);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveThemePreference(theme: ThemeMode): void {
  if (!isStorageAvailable()) return;
  try {
    window.localStorage.setItem(KEYS.theme, theme);
  } catch {
    // Gracefully ignore storage quota / privacy mode errors
  }
}

export function loadSoundPreference(): boolean {
  if (!isStorageAvailable()) return false;
  try {
    return window.localStorage.getItem(KEYS.sound) === 'true';
  } catch {
    return false;
  }
}

export function saveSoundPreference(enabled: boolean): void {
  if (!isStorageAvailable()) return;
  try {
    window.localStorage.setItem(KEYS.sound, enabled ? 'true' : 'false');
  } catch {
    // Gracefully ignore storage errors
  }
}

export function loadLocalCustomText(): string {
  if (!isStorageAvailable()) return '';
  try {
    const val = window.localStorage.getItem(KEYS.customText);
    return typeof val === 'string' ? val.slice(0, 10000) : '';
  } catch {
    return '';
  }
}

export function saveLocalCustomText(text: string): void {
  if (!isStorageAvailable()) return;
  try {
    window.localStorage.setItem(KEYS.customText, text.slice(0, 10000));
  } catch {
    // Gracefully ignore storage errors
  }
}

function isValidStoredResult(item: unknown): item is StoredTestResult {
  if (!item || typeof item !== 'object') return false;
  const obj = item as Record<string, unknown>;
  const validModes = ['easy', 'quotes', 'symbols', 'code', 'custom'];
  const validDurations = [60, 90, 120, 150, 180, 300];
  const validRatings = ['Beginner', 'Intermediate', 'Fast', 'Pro'];

  return (
    typeof obj.id === 'string' &&
    typeof obj.completedAtMs === 'number' &&
    Number.isFinite(obj.completedAtMs) &&
    typeof obj.mode === 'string' &&
    validModes.includes(obj.mode) &&
    typeof obj.durationSeconds === 'number' &&
    validDurations.includes(obj.durationSeconds) &&
    typeof obj.elapsedSeconds === 'number' &&
    typeof obj.netWpm === 'number' &&
    typeof obj.grossWpm === 'number' &&
    typeof obj.cpm === 'number' &&
    typeof obj.accuracy === 'number' &&
    typeof obj.correctChars === 'number' &&
    typeof obj.incorrectChars === 'number' &&
    typeof obj.totalKeystrokes === 'number' &&
    typeof obj.totalErrors === 'number' &&
    typeof obj.rating === 'string' &&
    validRatings.includes(obj.rating)
  );
}

export function loadLocalHistory(): StoredTestResult[] {
  if (!isStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(KEYS.history);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidStoredResult)
      .slice(0, MAX_HISTORY)
      .map((entry) => ({ ...entry, source: 'local' as const }));
  } catch {
    return [];
  }
}

export function saveLocalHistory(items: StoredTestResult[]): StoredTestResult[] {
  const trimmed = items.slice(0, MAX_HISTORY);
  if (isStorageAvailable()) {
    try {
      window.localStorage.setItem(KEYS.history, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors
    }
  }
  return trimmed;
}

export function clearLocalHistory(): void {
  if (!isStorageAvailable()) return;
  try {
    window.localStorage.removeItem(KEYS.history);
  } catch {
    // Ignore storage errors
  }
}
