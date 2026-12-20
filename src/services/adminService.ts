import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminUserSummary,
  PassageMode,
  PracticePassage,
  StoredTestResult,
  TimerDuration,
  TypingMode,
} from '../types/typing';

const MAX_LABEL_LEN = 60;
const MAX_CONTENT_LEN = 5000;
const MIN_CONTENT_LEN = 10;

function mapPassage(docId: string, data: Record<string, unknown>): PracticePassage {
  const created = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
  const updated = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now();

  return {
    id: docId,
    mode: (data.mode as PassageMode) || 'quotes',
    label: typeof data.label === 'string' ? data.label : 'Passage',
    content: typeof data.content === 'string' ? data.content : '',
    active: Boolean(data.active),
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdAtMs: created,
    updatedAtMs: updated,
  };
}

/**
 * Public read of active admin-managed passages (bounded & filtered to satisfy `allow list`).
 */
export async function fetchActivePassages(): Promise<PracticePassage[]> {
  const path = 'passages';
  try {
    const q = query(
      collection(db, path),
      where('active', '==', true),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPassage(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    // Non-blocking for public typing flow: log cleanly and return empty array
    console.error('Could not load active cloud passages:', error);
    return [];
  }
}

/**
 * Admin-only: fetch all passages (active and draft) ordered by newest updated.
 */
export async function fetchAllPassagesAdmin(): Promise<PracticePassage[]> {
  const path = 'passages';
  try {
    const q = query(
      collection(db, path),
      orderBy('updatedAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPassage(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPassageAdmin(params: {
  adminUid: string;
  mode: PassageMode;
  label: string;
  content: string;
  active: boolean;
}): Promise<PracticePassage> {
  const path = 'passages';
  const cleanLabel = params.label.trim().slice(0, MAX_LABEL_LEN);
  const cleanContent = params.content.replace(/\r\n/g, '\n').slice(0, MAX_CONTENT_LEN);

  if (!cleanLabel) throw new Error('Please provide a short label for this passage.');
  if (cleanContent.trim().length < MIN_CONTENT_LEN) {
    throw new Error(`Passage content must be at least ${MIN_CONTENT_LEN} characters.`);
  }

  try {
    const ref = await addDoc(collection(db, path), {
      mode: params.mode,
      label: cleanLabel,
      content: cleanContent,
      active: params.active,
      createdBy: params.adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: ref.id,
      mode: params.mode,
      label: cleanLabel,
      content: cleanContent,
      active: params.active,
      createdBy: params.adminUid,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePassageAdmin(params: {
  passageId: string;
  mode: PassageMode;
  label: string;
  content: string;
  active: boolean;
}): Promise<void> {
  const path = `passages/${params.passageId}`;
  const cleanLabel = params.label.trim().slice(0, MAX_LABEL_LEN);
  const cleanContent = params.content.replace(/\r\n/g, '\n').slice(0, MAX_CONTENT_LEN);

  if (!cleanLabel) throw new Error('Please provide a short label for this passage.');
  if (cleanContent.trim().length < MIN_CONTENT_LEN) {
    throw new Error(`Passage content must be at least ${MIN_CONTENT_LEN} characters.`);
  }

  try {
    await updateDoc(doc(db, 'passages', params.passageId), {
      mode: params.mode,
      label: cleanLabel,
      content: cleanContent,
      active: params.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePassageAdmin(passageId: string): Promise<void> {
  const path = `passages/${passageId}`;
  try {
    await deleteDoc(doc(db, 'passages', passageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Admin-only: fetch registered user summaries ordered by highest Best WPM.
 */
export async function fetchAllUsersAdmin(): Promise<AdminUserSummary[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, path),
      orderBy('bestNetWpm', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      const updated =
        data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now();
      return {
        uid: docSnap.id,
        displayName: typeof data.displayName === 'string' ? data.displayName : 'TypeFlow User',
        bestNetWpm: typeof data.bestNetWpm === 'number' ? data.bestNetWpm : 0,
        totalTests: typeof data.totalTests === 'number' ? data.totalTests : 0,
        preferredTheme: data.preferredTheme === 'light' ? 'light' : 'dark',
        soundEnabled: Boolean(data.soundEnabled),
        updatedAtMs: updated,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Admin-only: inspect latest 10 test results for a specific user.
 */
export async function fetchUserResultsAdmin(uid: string): Promise<StoredTestResult[]> {
  const path = `users/${uid}/results`;
  try {
    const q = query(
      collection(db, 'users', uid, 'results'),
      orderBy('completedAt', 'desc'),
      limit(10),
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

export async function deleteSingleResultAdmin(uid: string, resultId: string): Promise<void> {
  const path = `users/${uid}/results/${resultId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'results', resultId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function resetUserStatsAdmin(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    // Delete user results in bounded batches
    let hasMore = true;
    let guard = 0;
    while (hasMore && guard < 10) {
      guard++;
      const q = query(collection(db, 'users', uid, 'results'), limit(50));
      const snap = await getDocs(q);
      if (snap.empty) {
        hasMore = false;
        break;
      }
      const batch = writeBatch(db);
      snap.docs.forEach((docSnap) => batch.delete(docSnap.ref));
      await batch.commit();
      if (snap.docs.length < 50) hasMore = false;
    }

    await updateDoc(doc(db, 'users', uid), {
      bestNetWpm: 0,
      totalTests: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
