import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Keyboard,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  RotateCcw,
  Shield,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { auth, logOutUser, signInWithGoogle } from './firebase';
import {
  clearUserResultsCloud,
  ensureUserProfile,
  fetchCustomTextCloud,
  fetchUserResults,
  saveCustomTextCloud,
  saveTestResultCloud,
  updateUserPreferencesCloud,
} from './services/firestoreService';
import { fetchActivePassages } from './services/adminService';
import { generatePracticeText } from './data/practiceTexts';
import { keyboardAudio } from './utils/audio';
import {
  clearLocalHistory,
  loadLocalCustomText,
  loadLocalHistory,
  loadSoundPreference,
  loadThemePreference,
  saveLocalCustomText,
  saveLocalHistory,
  saveSoundPreference,
  saveThemePreference,
} from './utils/storage';
import {
  ADMIN_EMAIL,
  computeMetrics,
  formatTimeClock,
  MODE_OPTIONS,
  PracticePassage,
  StoredTestResult,
  TestMetrics,
  ThemeMode,
  TIMER_OPTIONS,
  TimerDuration,
  TypingMode,
  UserProfileData,
} from './types/typing';
import { ResultsModal } from './components/ResultsModal';
import { HistorySection } from './components/HistorySection';
import { CustomTextPanel } from './components/CustomTextPanel';
import { AdminPanel } from './components/AdminPanel';

type TestStatus = 'idle' | 'running' | 'finished';

const EMPTY_METRICS: TestMetrics = {
  elapsedSeconds: 0,
  correctChars: 0,
  incorrectChars: 0,
  totalKeystrokes: 0,
  totalErrors: 0,
  netWpm: 0,
  grossWpm: 0,
  cpm: 0,
  accuracy: 100,
  rating: 'Beginner',
};

const isMac =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform);

export default function App() {
  // Preferences
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundPreference());

  // Auth & Cloud Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [authNotice, setAuthNotice] = useState<string>('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  // History & Cloud Passages
  const [history, setHistory] = useState<StoredTestResult[]>(() => loadLocalHistory());
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string>('');
  const [cloudPassages, setCloudPassages] = useState<PracticePassage[]>([]);
  const [showAdmin, setShowAdmin] = useState(false);

  // Mode, Duration & Text State
  const [mode, setMode] = useState<TypingMode>('easy');
  const [durationSeconds, setDurationSeconds] = useState<TimerDuration>(60);
  const [customText, setCustomText] = useState<string>(() => loadLocalCustomText());
  const [isEditingCustom, setIsEditingCustom] = useState(false);

  const initialPractice = useMemo(
    () => generatePracticeText('easy', '', undefined, 60),
    [],
  );
  const [practiceText, setPracticeText] = useState<string>(initialPractice.text);
  const [practiceSubtitle, setPracticeSubtitle] = useState<string>(initialPractice.subtitle);

  // Live Typing State
  const [status, setStatus] = useState<TestStatus>('idle');
  const [typedText, setTypedText] = useState<string>('');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(60);
  const [liveMetrics, setLiveMetrics] = useState<TestMetrics>(EMPTY_METRICS);
  const [isFocused, setIsFocused] = useState<boolean>(false);

  // Results Modal State
  const [resultsOpen, setResultsOpen] = useState(false);
  const [finalMetrics, setFinalMetrics] = useState<TestMetrics>(EMPTY_METRICS);
  const [finishReason, setFinishReason] = useState<'time' | 'completed'>('time');
  const [isNewBest, setIsNewBest] = useState(false);

  // High-precision refs to keep typing loop fast & jitter-free
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const activeCharRef = useRef<HTMLSpanElement | null>(null);

  const statusRef = useRef<TestStatus>('idle');
  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastUiTickRef = useRef<number>(0);

  const typedRef = useRef<string>('');
  const practiceTextRef = useRef<string>(initialPractice.text);
  const durationRef = useRef<TimerDuration>(60);
  const modeRef = useRef<TypingMode>('easy');
  const soundRef = useRef<boolean>(soundEnabled);

  const enteredCharKeystrokesRef = useRef<number>(0);
  const totalKeystrokesRef = useRef<number>(0);
  const totalErrorsRef = useRef<number>(0);

  const userRef = useRef<User | null>(null);
  const profileRef = useRef<UserProfileData | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  const historyRef = useRef<StoredTestResult[]>(history);
  const cloudPassagesRef = useRef<PracticePassage[]>(cloudPassages);

  // Keep refs synchronized with latest React state
  useEffect(() => {
    practiceTextRef.current = practiceText;
  }, [practiceText]);
  useEffect(() => {
    durationRef.current = durationSeconds;
  }, [durationSeconds]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);
  useEffect(() => {
    userRef.current = user;
  }, [user]);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);
  useEffect(() => {
    cloudPassagesRef.current = cloudPassages;
  }, [cloudPassages]);

  // Apply Dark/Light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    saveSoundPreference(soundEnabled);
  }, [soundEnabled]);

  // Load public active cloud passages once on mount
  useEffect(() => {
    void fetchActivePassages().then((items) => {
      setCloudPassages(items);
    });
  }, []);

  const isAdminUser = useMemo(
    () =>
      Boolean(
        user &&
          user.emailVerified &&
          user.email?.toLowerCase() === ADMIN_EMAIL,
      ),
    [user],
  );

  // Close admin view automatically if signed out or non-admin
  useEffect(() => {
    if (!isAdminUser && showAdmin) {
      setShowAdmin(false);
    }
  }, [isAdminUser, showAdmin]);

  // Compute current best score across saved profile / history
  const bestNetWpm = useMemo(() => {
    const historyMax = history.reduce((max, item) => Math.max(max, item.netWpm), 0);
    if (user && profile) {
      return Math.max(profile.bestNetWpm, historyMax);
    }
    return historyMax;
  }, [history, user, profile]);

  // Subscribe to Firebase Auth and load user profile, history, and custom text
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthNotice('');

      if (!nextUser) {
        setProfile(null);
        setHistory(loadLocalHistory());
        setCustomText(loadLocalCustomText());
        setIsLoadingHistory(false);
        return;
      }

      setIsLoadingHistory(true);
      try {
        const [loadedProfile, loadedResults, loadedCustom] = await Promise.all([
          ensureUserProfile({
            uid: nextUser.uid,
            displayName: nextUser.displayName,
            fallbackTheme: themeRef.current,
            fallbackSound: soundRef.current,
          }),
          fetchUserResults(nextUser.uid),
          fetchCustomTextCloud(nextUser.uid),
        ]);

        setProfile(loadedProfile);
        setTheme(loadedProfile.preferredTheme);
        setSoundEnabled(loadedProfile.soundEnabled);
        setHistory(loadedResults);

        if (loadedCustom) {
          setCustomText(loadedCustom);
          saveLocalCustomText(loadedCustom);
        }
      } catch (err) {
        console.error('Cloud profile load error:', err);
        setSyncNotice('Could not load cloud history right now. Showing local records.');
        setHistory(loadLocalHistory());
      } finally {
        setIsLoadingHistory(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const stopTimerLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const focusTypingInput = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const end = typedRef.current.length;
    try {
      el.setSelectionRange(end, end);
    } catch {
      // Ignore selection range errors on unsupported inputs
    }
  }, []);

  const persistCompletedResult = useCallback(
    async (metrics: TestMetrics, completedMode: TypingMode, completedDuration: TimerDuration) => {
      const currentUser = userRef.current;
      const currentBestBefore = currentUser && profileRef.current
        ? Math.max(
            profileRef.current.bestNetWpm,
            historyRef.current.reduce((m, r) => Math.max(m, r.netWpm), 0),
          )
        : historyRef.current.reduce((m, r) => Math.max(m, r.netWpm), 0);

      setIsNewBest(metrics.netWpm > currentBestBefore && metrics.netWpm > 0);

      if (currentUser) {
        try {
          const { result, updatedProfile } = await saveTestResultCloud({
            uid: currentUser.uid,
            displayName: currentUser.displayName,
            profile: profileRef.current,
            mode: completedMode,
            durationSeconds: completedDuration,
            metrics,
            preferredTheme: themeRef.current,
            soundEnabled: soundRef.current,
          });
          setProfile(updatedProfile);
          setHistory((prev) => [result, ...prev].slice(0, 10));
          setSyncNotice('');
        } catch (err) {
          console.error('Failed to save result to Firestore:', err);
          setSyncNotice('Could not sync this result to the cloud. Saved locally instead.');
          const localEntry: StoredTestResult = {
            id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            completedAtMs: Date.now(),
            mode: completedMode,
            durationSeconds: completedDuration,
            elapsedSeconds: Math.round(metrics.elapsedSeconds * 10) / 10,
            netWpm: metrics.netWpm,
            grossWpm: metrics.grossWpm,
            cpm: metrics.cpm,
            accuracy: metrics.accuracy,
            correctChars: metrics.correctChars,
            incorrectChars: metrics.incorrectChars,
            totalKeystrokes: metrics.totalKeystrokes,
            totalErrors: metrics.totalErrors,
            rating: metrics.rating,
            source: 'local',
          };
          setHistory((prev) => saveLocalHistory([localEntry, ...prev]));
        }
      } else {
        const localEntry: StoredTestResult = {
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          completedAtMs: Date.now(),
          mode: completedMode,
          durationSeconds: completedDuration,
          elapsedSeconds: Math.round(metrics.elapsedSeconds * 10) / 10,
          netWpm: metrics.netWpm,
          grossWpm: metrics.grossWpm,
          cpm: metrics.cpm,
          accuracy: metrics.accuracy,
          correctChars: metrics.correctChars,
          incorrectChars: metrics.incorrectChars,
          totalKeystrokes: metrics.totalKeystrokes,
          totalErrors: metrics.totalErrors,
          rating: metrics.rating,
          source: 'local',
        };
        setHistory((prev) => saveLocalHistory([localEntry, ...prev]));
      }
    },
    [],
  );

  const finishTest = useCallback(
    (reason: 'time' | 'completed') => {
      if (statusRef.current !== 'running') return;
      stopTimerLoop();
      statusRef.current = 'finished';
      setStatus('finished');

      const now = performance.now();
      const rawElapsed = startTimeRef.current !== null ? (now - startTimeRef.current) / 1000 : 0;
      const cappedElapsed =
        reason === 'time'
          ? durationRef.current
          : Math.min(durationRef.current, Math.max(0.1, rawElapsed));

      const metrics = computeMetrics({
        targetText: practiceTextRef.current,
        typedText: typedRef.current,
        elapsedSeconds: cappedElapsed,
        enteredCharKeystrokes: enteredCharKeystrokesRef.current,
        totalKeystrokes: totalKeystrokesRef.current,
        totalErrors: totalErrorsRef.current,
      });

      setRemainingSeconds(reason === 'time' ? 0 : Math.max(0, durationRef.current - cappedElapsed));
      setLiveMetrics(metrics);
      setFinalMetrics(metrics);
      setFinishReason(reason);
      setResultsOpen(true);

      void persistCompletedResult(metrics, modeRef.current, durationRef.current);
    },
    [persistCompletedResult, stopTimerLoop],
  );

  const startTimerLoop = useCallback(() => {
    stopTimerLoop();

    const tick = (now: number) => {
      if (statusRef.current !== 'running' || startTimeRef.current === null) return;

      const elapsedSeconds = (now - startTimeRef.current) / 1000;
      const timeLeft = Math.max(0, durationRef.current - elapsedSeconds);

      if (timeLeft <= 0) {
        finishTest('time');
        return;
      }

      if (now - lastUiTickRef.current >= 80) {
        lastUiTickRef.current = now;
        setRemainingSeconds(timeLeft);
        setLiveMetrics(
          computeMetrics({
            targetText: practiceTextRef.current,
            typedText: typedRef.current,
            elapsedSeconds,
            enteredCharKeystrokes: enteredCharKeystrokesRef.current,
            totalKeystrokes: totalKeystrokesRef.current,
            totalErrors: totalErrorsRef.current,
          }),
        );
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    lastUiTickRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tick);
  }, [finishTest, stopTimerLoop]);

  const resetSessionState = useCallback(
    (nextDuration: TimerDuration, nextText?: string, nextSubtitle?: string) => {
      stopTimerLoop();
      startTimeRef.current = null;
      statusRef.current = 'idle';
      typedRef.current = '';
      enteredCharKeystrokesRef.current = 0;
      totalKeystrokesRef.current = 0;
      totalErrorsRef.current = 0;

      if (nextText !== undefined) {
        setPracticeText(nextText);
        practiceTextRef.current = nextText;
      }
      if (nextSubtitle !== undefined) {
        setPracticeSubtitle(nextSubtitle);
      }

      setStatus('idle');
      setTypedText('');
      setRemainingSeconds(nextDuration);
      setLiveMetrics(EMPTY_METRICS);
      setResultsOpen(false);
      setIsNewBest(false);

      if (canvasRef.current) {
        canvasRef.current.scrollTop = 0;
      }
    },
    [stopTimerLoop],
  );

  // Restart exact same text, keeping mode & duration
  const handleRestartSameText = useCallback(
    (shouldFocus = true) => {
      resetSessionState(durationRef.current);
      if (shouldFocus) {
        window.requestAnimationFrame(() => focusTypingInput());
      }
    },
    [focusTypingInput, resetSessionState],
  );

  // Generate new random text, keeping mode & duration
  const handleNewTest = useCallback(
    (shouldFocus = true) => {
      if (modeRef.current === 'custom') {
        if (!customText.trim()) {
          setIsEditingCustom(true);
          return;
        }
        resetSessionState(durationRef.current, customText, 'Custom plain-text passage');
      } else {
        const next = generatePracticeText(
          modeRef.current,
          customText,
          practiceTextRef.current,
          durationRef.current,
          cloudPassagesRef.current,
        );
        resetSessionState(durationRef.current, next.text, next.subtitle);
      }
      if (shouldFocus) {
        window.requestAnimationFrame(() => focusTypingInput());
      }
    },
    [customText, focusTypingInput, resetSessionState],
  );

  const handleSelectDuration = useCallback(
    (nextDuration: TimerDuration) => {
      setDurationSeconds(nextDuration);
      durationRef.current = nextDuration;
      resetSessionState(nextDuration);
      window.requestAnimationFrame(() => focusTypingInput());
    },
    [focusTypingInput, resetSessionState],
  );

  const handleSelectMode = useCallback(
    (nextMode: TypingMode) => {
      setMode(nextMode);
      modeRef.current = nextMode;

      if (nextMode === 'custom') {
        if (customText.trim().length > 0) {
          setIsEditingCustom(false);
          resetSessionState(durationRef.current, customText, 'Custom plain-text passage');
          window.requestAnimationFrame(() => focusTypingInput());
        } else {
          setIsEditingCustom(true);
          resetSessionState(durationRef.current, '', 'Enter your custom passage below');
        }
        return;
      }

      setIsEditingCustom(false);
      const next = generatePracticeText(
        nextMode,
        customText,
        undefined,
        durationRef.current,
        cloudPassagesRef.current,
      );
      resetSessionState(durationRef.current, next.text, next.subtitle);
      window.requestAnimationFrame(() => focusTypingInput());
    },
    [customText, focusTypingInput, resetSessionState],
  );

  const handleUseCustomText = useCallback(
    (text: string) => {
      setCustomText(text);
      saveLocalCustomText(text);
      setIsEditingCustom(false);
      resetSessionState(durationRef.current, text, 'Custom plain-text passage');

      if (userRef.current) {
        void saveCustomTextCloud(userRef.current.uid, text).catch((err) => {
          console.error('Could not sync custom text:', err);
        });
      }

      window.requestAnimationFrame(() => focusTypingInput());
    },
    [focusTypingInput, resetSessionState],
  );

  // Unified input handler: reliable for both desktop & mobile virtual keyboards (no double-typing)
  const handleTypingChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (statusRef.current === 'finished') return;
      const target = practiceTextRef.current;
      if (!target) return;

      const rawValue = e.target.value.replace(/\r\n/g, '\n');
      const clampedValue = rawValue.slice(0, target.length);
      const prevValue = typedRef.current;

      if (clampedValue === prevValue) return;

      // Determine insertion or deletion from common prefix
      let commonLen = 0;
      const minLen = Math.min(prevValue.length, clampedValue.length);
      while (commonLen < minLen && prevValue[commonLen] === clampedValue[commonLen]) {
        commonLen++;
      }

      const deletedCount = prevValue.length - commonLen;
      const insertedCount = clampedValue.length - commonLen;

      if (deletedCount > 0) {
        totalKeystrokesRef.current += deletedCount;
      }

      let insertedError = false;
      if (insertedCount > 0) {
        enteredCharKeystrokesRef.current += insertedCount;
        totalKeystrokesRef.current += insertedCount;

        for (let i = commonLen; i < clampedValue.length; i++) {
          if (clampedValue[i] !== target[i]) {
            totalErrorsRef.current += 1;
            insertedError = true;
          }
        }
      }

      // Start the countdown strictly on the first printable character entry
      if (statusRef.current === 'idle' && insertedCount > 0) {
        statusRef.current = 'running';
        startTimeRef.current = performance.now();
        setStatus('running');
        startTimerLoop();
      }

      typedRef.current = clampedValue;
      setTypedText(clampedValue);

      // Subtle mechanical sound effect if enabled
      if (soundRef.current) {
        if (insertedCount > 0) {
          keyboardAudio.playKeyClick(insertedError, false);
        } else if (deletedCount > 0) {
          keyboardAudio.playKeyClick(false, true);
        }
      }

      const elapsedSeconds =
        startTimeRef.current !== null ? (performance.now() - startTimeRef.current) / 1000 : 0;

      const metrics = computeMetrics({
        targetText: target,
        typedText: clampedValue,
        elapsedSeconds,
        enteredCharKeystrokes: enteredCharKeystrokesRef.current,
        totalKeystrokes: totalKeystrokesRef.current,
        totalErrors: totalErrorsRef.current,
      });
      setLiveMetrics(metrics);

      // Check immediate successful completion of the entire passage
      if (clampedValue.length === target.length && clampedValue === target) {
        finishTest('completed');
      }
    },
    [finishTest, startTimerLoop],
  );

  // Keep cursor smoothly scrolled into view inside the typing area
  useEffect(() => {
    if (status === 'idle' && typedText.length === 0) return;
    activeCharRef.current?.scrollIntoView({ block: 'nearest' });
  }, [typedText.length, status]);

  // Global keyboard shortcut: Ctrl/Cmd + Enter restarts current test without touching Tab navigation
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (showAdmin) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        const activeTag = document.activeElement?.id;
        if (activeTag === 'custom-practice-textarea') return;
        e.preventDefault();
        handleRestartSameText(true);
        return;
      }

      // If focus is on body and user presses a printable character, focus the typing canvas seamlessly
      if (
        !resultsOpen &&
        !(modeRef.current === 'custom' && isEditingCustom) &&
        statusRef.current !== 'finished' &&
        document.activeElement === document.body &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.length === 1
      ) {
        focusTypingInput();
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [focusTypingInput, handleRestartSameText, isEditingCustom, resultsOpen, showAdmin]);

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => stopTimerLoop();
  }, [stopTimerLoop]);

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (user && profile) {
      setProfile({ ...profile, preferredTheme: next });
      void updateUserPreferencesCloud({
        uid: user.uid,
        preferredTheme: next,
        soundEnabled,
      }).catch((err) => console.error('Theme preference sync failed:', err));
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    if (next) {
      keyboardAudio.unlock();
      keyboardAudio.playKeyClick(false, false);
    }
    setSoundEnabled(next);
    if (user && profile) {
      setProfile({ ...profile, soundEnabled: next });
      void updateUserPreferencesCloud({
        uid: user.uid,
        preferredTheme: theme,
        soundEnabled: next,
      }).catch((err) => console.error('Sound preference sync failed:', err));
    }
  };

  const handleSignIn = async () => {
    setAuthNotice('');
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google sign-in error:', err);
      const code = (err as { code?: string })?.code || '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        // User closed popup or opened another one; stay quiet
      } else if (code === 'auth/popup-blocked') {
        setAuthNotice(
          'Sign-in popup was blocked by the browser. Please allow popups for this site and try again.',
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthNotice(
          `Domain "${host}" is not authorized in Firebase yet. Add "${host}" in Firebase Console → arctic-pod-1m2sj → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthNotice(
          'Google Sign-In is disabled in Firebase. Enable Google under Firebase Console → Authentication → Sign-in method.',
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthNotice(
          'Network error during sign-in. Check your internet connection or disable any ad-blocker/shield blocking Google Auth.',
        );
      } else if (code) {
        setAuthNotice(`Could not sign in with Google (${code}). Please try again.`);
      } else {
        setAuthNotice('Could not sign in with Google right now. Please try again.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthNotice('');
    try {
      await logOutUser();
    } catch {
      setAuthNotice('Could not sign out cleanly. Please try again.');
    }
  };

  const handleClearHistory = async () => {
    if (user) {
      await clearUserResultsCloud(user.uid, profile);
      if (profile) {
        setProfile({ ...profile, bestNetWpm: 0, totalTests: 0 });
      }
      setHistory([]);
    } else {
      clearLocalHistory();
      setHistory([]);
    }
  };

  const progressRatio = useMemo(() => {
    if (!practiceText.length) return 0;
    return Math.min(100, (typedText.length / practiceText.length) * 100);
  }, [typedText.length, practiceText.length]);

  const timerProgressRatio = useMemo(() => {
    if (durationSeconds <= 0) return 0;
    return Math.max(0, Math.min(100, (remainingSeconds / durationSeconds) * 100));
  }, [remainingSeconds, durationSeconds]);

  const chars = useMemo(() => practiceText.split(''), [practiceText]);

  const showTypingCanvas = practiceText.length > 0 && !(mode === 'custom' && isEditingCustom);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa] dark:bg-[#0b111b] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-[#1c283b] bg-[#f4f6fa]/90 dark:bg-[#0b111b]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleRestartSameText(true);
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Keyboard className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              TypeFlow
            </span>
          </a>

          {/* Navigation Controls */}
          <nav
            aria-label="Primary controls"
            className="flex items-center gap-1.5 sm:gap-2 shrink-0"
          >
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#182233] hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <Moon className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Disable keyboard sound' : 'Enable keyboard sound'}
              aria-pressed={soundEnabled}
              title={soundEnabled ? 'Sound on' : 'Sound off'}
              className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer ${
                soundEnabled
                  ? 'text-blue-600 dark:text-blue-400 bg-blue-500/10 hover:bg-blue-500/15'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#182233] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleRestartSameText(true)}
              aria-label="Restart current test"
              title={`Restart test (${isMac ? 'Cmd' : 'Ctrl'} + Enter)`}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#182233] hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
            >
              <RotateCcw className="h-4.5 w-4.5" aria-hidden="true" />
            </button>

            <div className="w-px h-5 bg-slate-200 dark:bg-[#223047] mx-1 hidden sm:block" aria-hidden="true" />

            {authReady && user ? (
              <div className="flex items-center gap-2 shrink-0">
                {isAdminUser && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!showAdmin) {
                        resetSessionState(durationRef.current);
                      }
                      setShowAdmin((prev) => !prev);
                    }}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      showAdmin
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-300 dark:border-[#2a3b55] bg-white dark:bg-[#121a27] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233]'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showAdmin ? 'Typing Test' : 'Admin Panel'}</span>
                  </button>
                )}
                <span className="hidden md:inline text-xs font-medium text-slate-700 dark:text-slate-300 max-w-[130px] truncate">
                  {user.displayName || 'Account'}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 dark:border-[#2a3b55] bg-white dark:bg-[#121a27] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isSigningIn || !authReady}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSigningIn ? 'Signing in…' : 'Sign In'}</span>
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {(authNotice || syncNotice) && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-amber-300/60 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-4"
          >
            <span>{authNotice || syncNotice}</span>
            <button
              type="button"
              onClick={() => {
                setAuthNotice('');
                setSyncNotice('');
              }}
              className="text-xs font-medium underline hover:no-underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {showAdmin && isAdminUser && user ? (
          <AdminPanel
            adminUid={user.uid}
            onBack={() => setShowAdmin(false)}
            onPassagesChanged={(activeList) => setCloudPassages(activeList)}
          />
        ) : (
        <>
        {/* Heading & Toolbar Controls */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Precision typing speed test
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Choose a mode and duration, then start typing to begin the clock automatically.
              </p>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {practiceSubtitle}
            </div>
          </div>

          {/* Segmented Mode & Timer Selectors */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* 5 Practice Modes */}
            <div
              role="group"
              aria-label="Typing practice mode"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27]"
            >
              {MODE_OPTIONS.map((opt) => {
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectMode(opt.id)}
                    aria-pressed={active}
                    title={opt.description}
                    className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#182233]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* 6 Timer Options */}
            <div
              role="group"
              aria-label="Timer duration"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27]"
            >
              {TIMER_OPTIONS.map((opt) => {
                const active = durationSeconds === opt.seconds;
                return (
                  <button
                    key={opt.seconds}
                    type="button"
                    onClick={() => handleSelectDuration(opt.seconds)}
                    aria-pressed={active}
                    className={`px-3 py-2 text-xs font-medium font-mono-code tabular-nums rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#182233]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Custom Text Editor (when Custom mode is active) */}
        {mode === 'custom' && (
          <CustomTextPanel
            savedText={customText}
            isEditing={isEditingCustom}
            onStartEdit={() => setIsEditingCustom(true)}
            onCancelEdit={() => setIsEditingCustom(false)}
            onUseCustomText={handleUseCustomText}
          />
        )}

        {/* Live Statistics Bar */}
        <section
          aria-label="Live typing statistics"
          aria-live="polite"
          className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#223047] rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] overflow-hidden"
        >
          <div className="px-5 py-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Time Left
            </div>
            <div
              className={`mt-1 font-mono-code tabular-nums text-2xl sm:text-3xl font-semibold ${
                status === 'running' && remainingSeconds <= 10
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatTimeClock(remainingSeconds)}
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Live WPM
            </div>
            <div className="mt-1 font-mono-code tabular-nums text-2xl sm:text-3xl font-semibold text-blue-600 dark:text-blue-400">
              {liveMetrics.netWpm}
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Accuracy
            </div>
            <div className="mt-1 font-mono-code tabular-nums text-2xl sm:text-3xl font-semibold text-emerald-600 dark:text-emerald-400">
              {liveMetrics.accuracy.toFixed(1)}%
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Errors
            </div>
            <div
              className={`mt-1 font-mono-code tabular-nums text-2xl sm:text-3xl font-semibold ${
                liveMetrics.incorrectChars > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {liveMetrics.incorrectChars}
            </div>
          </div>
        </section>

        {/* Typing Canvas Card */}
        {showTypingCanvas && (
          <section className="rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] overflow-hidden">
            {/* Subtle timer progress line */}
            <div className="h-1 w-full bg-slate-100 dark:bg-[#192436]" aria-hidden="true">
              <div
                className="h-full bg-blue-600 dark:bg-blue-500 transition-[width] duration-100 ease-linear"
                style={{ width: `${status === 'idle' ? 100 : timerProgressRatio}%` }}
              />
            </div>

            <div
              onClick={focusTypingInput}
              className={`relative cursor-text transition-colors ${
                isFocused
                  ? 'ring-2 ring-inset ring-blue-500/35'
                  : ''
              }`}
            >
              {/* Hidden focusable textarea for physical + mobile virtual keyboards */}
              <textarea
                ref={inputRef}
                value={typedText}
                onChange={handleTypingChange}
                onPaste={(e) => e.preventDefault()}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onClick={() => {
                  const end = typedRef.current.length;
                  try {
                    inputRef.current?.setSelectionRange(end, end);
                  } catch {
                    // Ignore
                  }
                }}
                onKeyUp={() => {
                  const end = typedRef.current.length;
                  try {
                    inputRef.current?.setSelectionRange(end, end);
                  } catch {
                    // Ignore
                  }
                }}
                onKeyDown={(e) => {
                  // Block arrow-key cursor movement inside active typing string so backspace always edits tail
                  if (
                    e.key === 'ArrowLeft' ||
                    e.key === 'ArrowRight' ||
                    e.key === 'ArrowUp' ||
                    e.key === 'ArrowDown' ||
                    e.key === 'Home' ||
                    e.key === 'End'
                  ) {
                    e.preventDefault();
                  }
                }}
                aria-label="Typing test input"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="text"
                disabled={status === 'finished'}
                className="absolute inset-0 w-full h-full opacity-0 resize-none border-0 outline-none pointer-events-none text-[16px]"
              />

              {/* Rendered Practice Text */}
              <div
                ref={canvasRef}
                className={`px-6 sm:px-8 py-7 sm:py-9 font-mono-code text-lg sm:text-xl leading-[1.9] tracking-[0.01em] select-none overflow-y-auto tf-scroll max-h-[340px] ${
                  mode === 'code' || mode === 'custom'
                    ? 'whitespace-pre-wrap break-words text-[15px] sm:text-[17px] leading-[1.8]'
                    : 'whitespace-pre-wrap break-words'
                }`}
              >
                {chars.map((char, index) => {
                  const isTyped = index < typedText.length;
                  const isCurrent = index === typedText.length && status !== 'finished';
                  const isCorrect = isTyped && typedText[index] === char;
                  const isIncorrect = isTyped && typedText[index] !== char;
                  const isNewline = char === '\n';

                  let colorClass = 'text-slate-400 dark:text-slate-500';
                  if (isCorrect) {
                    colorClass = 'text-emerald-600 dark:text-emerald-400';
                  } else if (isIncorrect) {
                    colorClass =
                      char === ' '
                        ? 'bg-rose-500/35 dark:bg-rose-500/40 rounded-[2px]'
                        : 'text-rose-600 dark:text-rose-400 bg-rose-500/12 underline decoration-rose-500/80 decoration-2 underline-offset-4';
                  }

                  if (isNewline) {
                    return (
                      <React.Fragment key={index}>
                        <span
                          ref={isCurrent ? activeCharRef : undefined}
                          className={`relative inline-block min-w-[0.6ch] ${colorClass}`}
                        >
                          {isCurrent && (
                            <span
                              aria-hidden="true"
                              className={`inline-block w-[2px] h-[1.15em] align-middle bg-blue-600 dark:bg-blue-400 mr-[1px] ${
                                isFocused ? 'tf-caret' : 'tf-caret-solid'
                              }`}
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className={`text-[0.8em] ${
                              isIncorrect
                                ? 'text-rose-600 dark:text-rose-400'
                                : isCorrect
                                ? 'text-emerald-600/70 dark:text-emerald-400/70'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          >
                            ↵
                          </span>
                        </span>
                        {'\n'}
                      </React.Fragment>
                    );
                  }

                  return (
                    <span
                      key={index}
                      ref={isCurrent ? activeCharRef : undefined}
                      className={`relative ${colorClass}`}
                    >
                      {isCurrent && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute -left-[1px] top-[0.12em] bottom-[0.12em] w-[2px] rounded-full bg-blue-600 dark:bg-blue-400 ${
                            isFocused ? 'tf-caret' : 'tf-caret-solid'
                          }`}
                        />
                      )}
                      {char}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Quiet Typing Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-slate-100 dark:border-[#1b273a] bg-slate-50/70 dark:bg-[#0f1622]">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {!isFocused && status === 'idle'
                  ? 'Tap the text area or start typing to focus'
                  : 'Backspace to correct mistakes'}
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span className="font-mono-code tabular-nums">
                  {Math.round(progressRatio)}% complete
                </span>
                <span aria-hidden="true" className="mx-1.5 hidden sm:inline">·</span>
                <span className="hidden sm:inline">
                  {isMac ? 'Cmd' : 'Ctrl'} + Enter to restart
                </span>
              </p>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRestartSameText(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a3b55] bg-white dark:bg-[#121a27] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Restart
                </button>

                {mode !== 'custom' && (
                  <button
                    type="button"
                    onClick={() => handleNewTest(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a3b55] bg-white dark:bg-[#121a27] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    New Text
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* History & Best Score Section */}
        <HistorySection
          history={history}
          bestNetWpm={bestNetWpm}
          isSignedIn={Boolean(user)}
          isLoading={isLoadingHistory}
          onClearHistory={handleClearHistory}
        />
        </>
        )}
      </main>

      <footer className="max-w-5xl w-full mx-auto px-4 sm:px-6 pb-8 pt-2 text-center text-xs text-slate-500 dark:text-slate-500">
        TypeFlow
        <span aria-hidden="true" className="mx-1.5">·</span>
        Distraction-free typing practice
      </footer>

      {/* Results Dashboard Modal */}
      <ResultsModal
        open={resultsOpen}
        metrics={finalMetrics}
        mode={mode}
        durationSeconds={durationSeconds}
        isNewBest={isNewBest}
        finishReason={finishReason}
        onTryAgain={() => handleRestartSameText(true)}
        onNewTest={() => handleNewTest(true)}
        onClose={() => setResultsOpen(false)}
      />
    </div>
  );
}
