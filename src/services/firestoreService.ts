import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  StoredTestResult,
  TestMetrics,
  ThemeMode,
  TimerDuration,
  TypingMode,
  UserProfileData,
} from '../types/typing';

const MAX_DISPLAY_NAME_LEN = 100;
const MAX_CUSTOM_TEXT_LEN = 10000;
const HISTORY_LIMIT = 10;

function sanitizeDisplayName(name: string | null | undefined): string {
  const cleaned = (name || 'TypeFlow User').trim();
  return (cleaned.length > 0 ? cleaned : 'TypeFlow User').slice(0, MAX_DISPLAY_NAME_LEN);
}

function clamp(num: number, min: number, max: number): number {
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

export async function ensureUserProfile(params: {
  uid: string;
  displayName: string | null;
  fallbackTheme: ThemeMode;
  fallbackSound: boolean;
}): Promise<UserProfileData> {
  const { uid, displayName, fallbackTheme, fallbackSound } = params;
  const profilePath = `users/${uid}`;
  const profileRef = doc(db, 'users', uid);

  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        ownerId: uid,
        displayName: sanitizeDisplayName(
          typeof data.displayName === 'string' ? data.displayName : displayName,
        ),
        bestNetWpm: typeof data.bestNetWpm === 'number' ? data.bestNetWpm : 0,
        totalTests: typeof data.totalTests === 'number' ? data.totalTests : 0,
        preferredTheme: data.preferredTheme === 'light' ? 'light' : 'dark',
        soundEnabled: Boolean(data.soundEnabled),
      };
    }

    const initial: UserProfileData = {
      ownerId: uid,
      displayName: sanitizeDisplayName(displayName),
      bestNetWpm: 0,
      totalTests: 0,
      preferredTheme: fallbackTheme,
      soundEnabled: fallbackSound,
    };

    await setDoc(profileRef, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return initial;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function fetchUserResults(uid: string): Promise<StoredTestResult[]> {
  const path = `users/${uid}/results`;
  try {
    const q = query(
      collection(db, 'users', uid, 'results'),
      orderBy('completedAt', 'desc'),
      limit(HISTORY_LIMIT),
    );
    const snap = await getDocs(q);

    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      const rawTime = data.completedAt;
      const completedAtMs =
        rawTime instanceof Timestamp ? rawTime.toMillis() : Date.now();

      return {
        id: docSnap.id,
        completedAtMs,
        mode: data.mode as TypingMode,
        durationSeconds: data.durationSeconds as TimerDuration,
        elapsedSeconds: typeof data.elapsedSeconds === 'number' ? data.elapsedSeconds : 0,
        netWpm: typeof data.netWpm === 'number' ? data.netWpm : 0,
        grossWpm: typeof data.grossWpm === 'number' ? data.grossWpm : 0,
        cpm: typeof data.cpm === 'number' ? data.cpm : 0,
        accuracy: typeof data.accuracy === 'number' ? data.accuracy : 0,
        correctChars: typeof data.correctChars === 'number' ? data.correctChars : 0,
        incorrectChars: typeof data.incorrectChars === 'number' ? data.incorrectChars : 0,
        totalKeystrokes: typeof data.totalKeystrokes === 'number' ? data.totalKeystrokes : 0,
        totalErrors: typeof data.totalErrors === 'number' ? data.totalErrors : 0,
        rating: data.rating,
        source: 'cloud' as const,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTestResultCloud(params: {
  uid: string;
  displayName: string | null;
  profile: UserProfileData | null;
  mode: TypingMode;
  durationSeconds: TimerDuration;
  metrics: TestMetrics;
  preferredTheme: ThemeMode;
  soundEnabled: boolean;
}): Promise<{ result: StoredTestResult; updatedProfile: UserProfileData }> {
  const {
    uid,
    displayName,
    profile,
    mode,
    durationSeconds,
    metrics,
    preferredTheme,
    soundEnabled,
  } = params;

  const resultRef = doc(collection(db, 'users', uid, 'results'));
  const profileRef = doc(db, 'users', uid);

  const boundedNetWpm = Math.round(clamp(metrics.netWpm, 0, 400));
  const boundedGrossWpm = Math.round(clamp(metrics.grossWpm, 0, 500));
  const boundedCpm = Math.round(clamp(metrics.cpm, 0, 2500));
  const boundedAccuracy = Math.round(clamp(metrics.accuracy, 0, 100) * 10) / 10;
  const boundedElapsed = Math.round(clamp(metrics.elapsedSeconds, 0, 300) * 10) / 10;
  const boundedCorrect = Math.round(clamp(metrics.correctChars, 0, 50000));
  const boundedIncorrect = Math.round(clamp(metrics.incorrectChars, 0, 50000));
  const boundedKeystrokes = Math.round(clamp(metrics.totalKeystrokes, 0, 200000));
  const boundedErrors = Math.round(clamp(metrics.totalErrors, 0, 50000));

  const nextBest = Math.max(profile?.bestNetWpm ?? 0, boundedNetWpm);
  const nextTotal = (profile?.totalTests ?? 0) + 1;

  try {
    const batch = writeBatch(db);

    if (profile) {
      batch.update(profileRef, {
        bestNetWpm: nextBest,
        totalTests: nextTotal,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(profileRef, {
        ownerId: uid,
        displayName: sanitizeDisplayName(displayName),
        bestNetWpm: nextBest,
        totalTests: nextTotal,
        preferredTheme,
        soundEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(resultRef, {
      ownerId: uid,
      mode,
      durationSeconds,
      elapsedSeconds: boundedElapsed,
      netWpm: boundedNetWpm,
      grossWpm: boundedGrossWpm,
      cpm: boundedCpm,
      accuracy: boundedAccuracy,
      correctChars: boundedCorrect,
      incorrectChars: boundedIncorrect,
      totalKeystrokes: boundedKeystrokes,
      totalErrors: boundedErrors,
      rating: metrics.rating,
      completedAt: serverTimestamp(),
    });

    await batch.commit();

    const updatedProfile: UserProfileData = {
      ownerId: uid,
      displayName: profile?.displayName ?? sanitizeDisplayName(displayName),
      bestNetWpm: nextBest,
      totalTests: nextTotal,
      preferredTheme: profile?.preferredTheme ?? preferredTheme,
      soundEnabled: profile?.soundEnabled ?? soundEnabled,
    };

    const result: StoredTestResult = {
      id: resultRef.id,
      completedAtMs: Date.now(),
      mode,
      durationSeconds,
      elapsedSeconds: boundedElapsed,
      netWpm: boundedNetWpm,
      grossWpm: boundedGrossWpm,
      cpm: boundedCpm,
      accuracy: boundedAccuracy,
      correctChars: boundedCorrect,
      incorrectChars: boundedIncorrect,
      totalKeystrokes: boundedKeystrokes,
      totalErrors: boundedErrors,
      rating: metrics.rating,
      source: 'cloud',
    };

    return { result, updatedProfile };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/results/${resultRef.id}`);
  }
}

export async function clearUserResultsCloud(
  uid: string,
  profile: UserProfileData | null,
): Promise<void> {
  const path = `users/${uid}/results`;
  try {
    // Delete in bounded batches of up to 50 documents
    let deletedAny = true;
    let guard = 0;
    while (deletedAny && guard < 10) {
      guard++;
      const q = query(collection(db, 'users', uid, 'results'), limit(50));
      const snap = await getDocs(q);
      if (snap.empty) {
        deletedAny = false;
        break;
      }
      const batch = writeBatch(db);
      snap.docs.forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });
      await batch.commit();
      if (snap.docs.length < 50) {
        deletedAny = false;
      }
    }

    if (profile) {
      await updateDoc(doc(db, 'users', uid), {
        bestNetWpm: 0,
        totalTests: 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateUserPreferencesCloud(params: {
  uid: string;
  preferredTheme: ThemeMode;
  soundEnabled: boolean;
}): Promise<void> {
  const { uid, preferredTheme, soundEnabled } = params;
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferredTheme,
      soundEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCustomTextCloud(uid: string): Promise<string> {
  const path = `users/${uid}/customTexts/default`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'customTexts', 'default'));
    if (!snap.exists()) return '';
    const data = snap.data();
    return typeof data.content === 'string' ? data.content.slice(0, MAX_CUSTOM_TEXT_LEN) : '';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCustomTextCloud(uid: string, content: string): Promise<void> {
  const trimmed = content.replace(/\r\n/g, '\n').slice(0, MAX_CUSTOM_TEXT_LEN);
  if (!trimmed.trim()) return;
  const path = `users/${uid}/customTexts/default`;
  try {
    await setDoc(doc(db, 'users', uid, 'customTexts', 'default'), {
      ownerId: uid,
      content: trimmed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
