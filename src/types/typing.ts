export type TypingMode = 'easy' | 'quotes' | 'symbols' | 'code' | 'custom';

export type TimerDuration = 60 | 90 | 120 | 150 | 180 | 300;

export type ThemeMode = 'dark' | 'light';

export type PerformanceRating = 'Beginner' | 'Intermediate' | 'Fast' | 'Pro';

export interface TimerOption {
  label: string;
  seconds: TimerDuration;
}

export interface ModeOption {
  id: TypingMode;
  label: string;
  description: string;
}

export interface TestMetrics {
  elapsedSeconds: number;
  correctChars: number;
  incorrectChars: number;
  totalKeystrokes: number;
  totalErrors: number;
  netWpm: number;
  grossWpm: number;
  cpm: number;
  accuracy: number;
  rating: PerformanceRating;
}

export interface StoredTestResult {
  id: string;
  completedAtMs: number;
  mode: TypingMode;
  durationSeconds: TimerDuration;
  elapsedSeconds: number;
  netWpm: number;
  grossWpm: number;
  cpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  totalKeystrokes: number;
  totalErrors: number;
  rating: PerformanceRating;
  source: 'cloud' | 'local';
}

export interface UserProfileData {
  ownerId: string;
  displayName: string;
  bestNetWpm: number;
  totalTests: number;
  preferredTheme: ThemeMode;
  soundEnabled: boolean;
}

export type PassageMode = Exclude<TypingMode, 'custom'>;

export interface PracticePassage {
  id: string;
  mode: PassageMode;
  label: string;
  content: string;
  active: boolean;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AdminUserSummary {
  uid: string;
  displayName: string;
  bestNetWpm: number;
  totalTests: number;
  preferredTheme: ThemeMode;
  soundEnabled: boolean;
  updatedAtMs: number;
}

export const ADMIN_EMAIL = 'soyabtaoru122105@gmail.com';

export const TIMER_OPTIONS: TimerOption[] = [
  { label: '1 Min', seconds: 60 },
  { label: '1.5 Min', seconds: 90 },
  { label: '2 Min', seconds: 120 },
  { label: '2.5 Min', seconds: 150 },
  { label: '3 Min', seconds: 180 },
  { label: '5 Min', seconds: 300 },
];

export const MODE_OPTIONS: ModeOption[] = [
  { id: 'easy', label: 'Easy Words', description: 'Everyday English vocabulary and simple phrasing' },
  { id: 'quotes', label: 'Quotes', description: 'Meaningful paragraphs and original reflections' },
  { id: 'symbols', label: 'Numbers & Symbols', description: 'Digits, operators, punctuation, and mixed tokens' },
  { id: 'code', label: 'Coding', description: 'HTML, CSS, and Python snippets with indentation' },
  { id: 'custom', label: 'Custom Text', description: 'Paste or write your own plain-text passage' },
];

export const MODE_LABEL_MAP: Record<TypingMode, string> = {
  easy: 'Easy Words',
  quotes: 'Quotes',
  symbols: 'Numbers & Symbols',
  code: 'Coding',
  custom: 'Custom Text',
};

export const DURATION_LABEL_MAP: Record<TimerDuration, string> = {
  60: '1 Min',
  90: '1.5 Min',
  120: '2 Min',
  150: '2.5 Min',
  180: '3 Min',
  300: '5 Min',
};

export function getPerformanceRating(netWpm: number): PerformanceRating {
  if (netWpm >= 60) return 'Pro';
  if (netWpm >= 40) return 'Fast';
  if (netWpm >= 20) return 'Intermediate';
  return 'Beginner';
}

export function formatTimeClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatReadableDuration(totalSeconds: number): string {
  const rounded = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m 0s`;
  return `${mins}m ${secs}s`;
}

export function computeMetrics(params: {
  targetText: string;
  typedText: string;
  elapsedSeconds: number;
  enteredCharKeystrokes: number;
  totalKeystrokes: number;
  totalErrors: number;
}): TestMetrics {
  const {
    targetText,
    typedText,
    elapsedSeconds,
    enteredCharKeystrokes,
    totalKeystrokes,
    totalErrors,
  } = params;

  let correctChars = 0;
  let incorrectChars = 0;

  for (let i = 0; i < typedText.length; i++) {
    if (typedText[i] === targetText[i]) {
      correctChars++;
    } else {
      incorrectChars++;
    }
  }

  const totalChecked = correctChars + incorrectChars;
  const accuracy = totalChecked > 0 ? (correctChars / totalChecked) * 100 : 100;

  const safeElapsed = Math.max(0, elapsedSeconds);
  const elapsedMinutes = safeElapsed / 60;

  // Prevent wild division-by-zero or sub-second spikes from blowing up live readout
  const hasElapsed = elapsedMinutes > 0.002;
  const rawGrossWpm = hasElapsed ? enteredCharKeystrokes / 5 / elapsedMinutes : 0;
  const rawNetWpm = hasElapsed
    ? Math.max(0, (correctChars - incorrectChars) / 5 / elapsedMinutes)
    : 0;
  const rawCpm = hasElapsed ? correctChars / elapsedMinutes : 0;

  const grossWpm = Number.isFinite(rawGrossWpm) ? Math.min(500, rawGrossWpm) : 0;
  const netWpm = Number.isFinite(rawNetWpm) ? Math.min(400, rawNetWpm) : 0;
  const cpm = Number.isFinite(rawCpm) ? Math.min(2500, rawCpm) : 0;

  return {
    elapsedSeconds: safeElapsed,
    correctChars,
    incorrectChars,
    totalKeystrokes,
    totalErrors,
    netWpm: Math.round(netWpm),
    grossWpm: Math.round(grossWpm),
    cpm: Math.round(cpm),
    accuracy: Math.round(accuracy * 10) / 10,
    rating: getPerformanceRating(Math.round(netWpm)),
  };
}
