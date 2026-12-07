import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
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
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import {
  GuestProfile,
  LeaderboardEntryRecord,
  loadGuestProfile,
  loadLocalLeaderboard,
  sanitizeDisplayName,
  saveGuestProfile,
  sortLeaderboardEntries,
  upsertLocalLeaderboardEntry,
} from '../storage/progressStore';

export type SessionMode = 'none' | 'guest' | 'signed_in';

export interface ActivePlayerSummary {
  mode: 'guest' | 'signed_in';
  id: string;
  displayName: string;
  email: string | null;
  photoURL: string | null;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  completedLevels: number[];
}

interface AuthContextValue {
  authReady: boolean;
  sessionMode: SessionMode;
  user: User | null;
  activePlayer: ActivePlayerSummary;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signUpWithGoogle: () => Promise<boolean>;
  logInWithGoogle: () => Promise<boolean>;
  continueAsGuest: (preferredName?: string) => void;
  switchAccount: () => Promise<void>;
  loadActiveProfileData: () => Promise<void>;
  updateDisplayName: (newName: string) => Promise<void>;
  recordMatchOutcome: (result: 'win' | 'loss' | 'draw') => Promise<void>;
  markLevelCompleted: (levelNum: number) => Promise<void>;
  localLeaderboard: LeaderboardEntryRecord[];
  refreshLocalLeaderboard: () => void;
  fetchGlobalLeaderboard: () => Promise<LeaderboardEntryRecord[]>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup is already open. Please try again.';
    case 'auth/popup-blocked':
      return 'Popup blocked by your browser. Allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network error connecting to Google. You can continue as Guest offline.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google Sign-In in Firebase Console.';
    default:
      return err instanceof Error
        ? err.message
        : 'Unable to connect your Google account right now.';
  }
}

interface CloudUserData {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  completedLevels: number[];
}

async function ensureCloudProfile(firebaseUser: User): Promise<CloudUserData> {
  if (!firebaseUser.emailVerified) {
    throw new Error('Google account email must be verified to sync progress.');
  }

  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  const fallbackName = sanitizeDisplayName(
    firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Player',
    'Player'
  );
  const email = (firebaseUser.email || '').trim().slice(0, 200);
  const photoURL =
    firebaseUser.photoURL && firebaseUser.photoURL.length <= 500
      ? firebaseUser.photoURL
      : undefined;

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let result: CloudUserData;

  if (!snap.exists()) {
    const createPayload: Record<string, unknown> = {
      uid,
      displayName: fallbackName,
      email,
      points: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      completedLevels: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (photoURL) createPayload.photoURL = photoURL;

    try {
      await setDoc(userRef, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    result = {
      uid,
      displayName: fallbackName,
      email,
      photoURL,
      points: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      completedLevels: [],
    };
  } else {
    const d = snap.data();
    const toNonNegInt = (val: unknown, max: number) =>
      typeof val === 'number' && Number.isFinite(val)
        ? Math.min(max, Math.max(0, Math.floor(val)))
        : 0;
    result = {
      uid,
      displayName: sanitizeDisplayName(String(d.displayName ?? fallbackName), fallbackName),
      email: String(d.email ?? email),
      photoURL: typeof d.photoURL === 'string' ? d.photoURL : photoURL,
      points: toNonNegInt(d.points, 2000000),
      wins: toNonNegInt(d.wins, 1000000),
      draws: toNonNegInt(d.draws, 1000000),
      losses: toNonNegInt(d.losses, 1000000),
      completedLevels: Array.isArray(d.completedLevels)
        ? Array.from(
            new Set(
              d.completedLevels.filter(
                (n): n is number =>
                  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 100
              )
            )
          )
            .sort((a, b) => a - b)
            .slice(0, 100)
        : [],
    };
  }

  // Ensure corresponding non-PII global leaderboard entry exists
  const lbPath = `leaderboard/${uid}`;
  const lbRef = doc(db, 'leaderboard', uid);
  try {
    await setDoc(lbRef, {
      uid,
      displayName: result.displayName,
      points: result.points,
      wins: result.wins,
      draws: result.draws,
      losses: result.losses,
      completedLevelsCount: result.completedLevels.length,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }

  return result;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudProfile, setCloudProfile] = useState<CloudUserData | null>(null);
  const [guestProfile, setGuestProfile] = useState<GuestProfile>(() =>
    loadGuestProfile()
  );
  const [sessionMode, setSessionMode] = useState<SessionMode>('none');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [localLeaderboard, setLocalLeaderboard] = useState<
    LeaderboardEntryRecord[]
  >(() => loadLocalLeaderboard());

  const refreshLocalLeaderboard = useCallback(() => {
    setLocalLeaderboard(loadLocalLeaderboard());
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setSessionMode('signed_in');
      } else {
        setCloudProfile(null);
      }
    });
    return unsubscribe;
  }, []);

  const syncLocalBoardForGuest = useCallback((nextGuest: GuestProfile) => {
    const updated = upsertLocalLeaderboardEntry({
      id: nextGuest.guestId,
      displayName: nextGuest.displayName,
      points: nextGuest.points,
      wins: nextGuest.wins,
      draws: nextGuest.draws,
      losses: nextGuest.losses,
      completedLevelsCount: nextGuest.completedLevels.length,
      updatedAt: nextGuest.updatedAt,
    });
    setLocalLeaderboard(updated);
  }, []);

  const loadActiveProfileData = useCallback(async () => {
    if (sessionMode === 'signed_in' && auth.currentUser) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Internet connection is unavailable while loading cloud profile.');
      }
      const data = await ensureCloudProfile(auth.currentUser);
      setCloudProfile(data);
      return;
    }

    // Guest mode: load from device storage
    const loaded = loadGuestProfile();
    setGuestProfile(loaded);
    setLocalLeaderboard(loadLocalLeaderboard());
  }, [sessionMode]);

  const authenticateWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, googleProvider);
      setUser(cred.user);
      setSessionMode('signed_in');
      return true;
    } catch (err) {
      setAuthError(formatAuthError(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signUpWithGoogle = useCallback(async () => {
    return authenticateWithGoogle();
  }, [authenticateWithGoogle]);

  const logInWithGoogle = useCallback(async () => {
    return authenticateWithGoogle();
  }, [authenticateWithGoogle]);

  const continueAsGuest = useCallback(
    (preferredName?: string) => {
      setAuthError(null);
      const current = loadGuestProfile();
      const nextName = preferredName
        ? sanitizeDisplayName(preferredName, current.displayName)
        : current.displayName;
      const updated: GuestProfile = {
        ...current,
        displayName: nextName,
        updatedAt: Date.now(),
      };
      saveGuestProfile(updated);
      setGuestProfile(updated);
      setSessionMode('guest');
      if (
        updated.points > 0 ||
        updated.wins > 0 ||
        updated.draws > 0 ||
        updated.losses > 0
      ) {
        syncLocalBoardForGuest(updated);
      }
    },
    [syncLocalBoardForGuest]
  );

  const switchAccount = useCallback(async () => {
    setAuthError(null);
    if (user) {
      setAuthBusy(true);
      try {
        await firebaseSignOut(auth);
      } finally {
        setAuthBusy(false);
      }
    }
    setCloudProfile(null);
    setSessionMode('none');
  }, [user]);

  const updateDisplayName = useCallback(
    async (newName: string) => {
      const clean = sanitizeDisplayName(newName, 'Player');
      if (sessionMode === 'signed_in' && auth.currentUser) {
        const base = cloudProfile ?? (await ensureCloudProfile(auth.currentUser));
        const uid = auth.currentUser.uid;
        const userPath = `users/${uid}`;
        const lbPath = `leaderboard/${uid}`;
        try {
          await updateDoc(doc(db, 'users', uid), {
            displayName: clean,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, userPath);
        }
        try {
          await updateDoc(doc(db, 'leaderboard', uid), {
            displayName: clean,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, lbPath);
        }
        setCloudProfile({ ...base, displayName: clean });
        return;
      }

      const updated: GuestProfile = {
        ...guestProfile,
        displayName: clean,
        updatedAt: Date.now(),
      };
      saveGuestProfile(updated);
      setGuestProfile(updated);
      syncLocalBoardForGuest(updated);
    },
    [cloudProfile, guestProfile, sessionMode, syncLocalBoardForGuest]
  );

  const recordMatchOutcome = useCallback(
    async (result: 'win' | 'loss' | 'draw') => {
      const deltaPoints = result === 'loss' ? 0 : 1;
      const deltaWins = result === 'win' ? 1 : 0;
      const deltaDraws = result === 'draw' ? 1 : 0;
      const deltaLosses = result === 'loss' ? 1 : 0;

      if (
        sessionMode === 'signed_in' &&
        auth.currentUser &&
        auth.currentUser.emailVerified &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        const uid = auth.currentUser.uid;
        const base = cloudProfile ?? (await ensureCloudProfile(auth.currentUser));
        const next: CloudUserData = {
          ...base,
          points: base.points + deltaPoints,
          wins: base.wins + deltaWins,
          draws: base.draws + deltaDraws,
          losses: base.losses + deltaLosses,
        };
        setCloudProfile(next);

        const userPath = `users/${uid}`;
        const lbPath = `leaderboard/${uid}`;
        try {
          await updateDoc(doc(db, 'users', uid), {
            points: next.points,
            wins: next.wins,
            draws: next.draws,
            losses: next.losses,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, userPath);
        }
        try {
          await updateDoc(doc(db, 'leaderboard', uid), {
            displayName: next.displayName,
            points: next.points,
            wins: next.wins,
            draws: next.draws,
            losses: next.losses,
            completedLevelsCount: next.completedLevels.length,
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, lbPath);
        }
        return;
      }

      // Guest or offline fallback: persist locally
      const current = loadGuestProfile();
      const updated: GuestProfile = {
        ...current,
        points: current.points + deltaPoints,
        wins: current.wins + deltaWins,
        draws: current.draws + deltaDraws,
        losses: current.losses + deltaLosses,
        updatedAt: Date.now(),
      };
      saveGuestProfile(updated);
      setGuestProfile(updated);
      syncLocalBoardForGuest(updated);
    },
    [cloudProfile, sessionMode, syncLocalBoardForGuest]
  );

  const markLevelCompleted = useCallback(
    async (levelNum: number) => {
      if (!Number.isInteger(levelNum) || levelNum < 1 || levelNum > 100) return;

      if (
        sessionMode === 'signed_in' &&
        auth.currentUser &&
        auth.currentUser.emailVerified &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        const uid = auth.currentUser.uid;
        const base = cloudProfile ?? (await ensureCloudProfile(auth.currentUser));
        if (base.completedLevels.includes(levelNum)) return;

        const nextLevels = [...base.completedLevels, levelNum].sort((a, b) => a - b);
        const next: CloudUserData = { ...base, completedLevels: nextLevels };
        setCloudProfile(next);

        const userPath = `users/${uid}`;
        const lbPath = `leaderboard/${uid}`;
        try {
          await updateDoc(doc(db, 'users', uid), {
            completedLevels: nextLevels,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, userPath);
        }
        try {
          await updateDoc(doc(db, 'leaderboard', uid), {
            completedLevelsCount: nextLevels.length,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, lbPath);
        }
        return;
      }

      const current = loadGuestProfile();
      if (current.completedLevels.includes(levelNum)) return;
      const updated: GuestProfile = {
        ...current,
        completedLevels: [...current.completedLevels, levelNum].sort((a, b) => a - b),
        updatedAt: Date.now(),
      };
      saveGuestProfile(updated);
      setGuestProfile(updated);
      syncLocalBoardForGuest(updated);
    },
    [cloudProfile, sessionMode, syncLocalBoardForGuest]
  );

  const fetchGlobalLeaderboard = useCallback(async (): Promise<
    LeaderboardEntryRecord[]
  > => {
    const path = 'leaderboard';
    const currentUser = auth.currentUser;
    if (!currentUser) {
      handleFirestoreError(
        new Error('AUTH_REQUIRED'),
        OperationType.LIST,
        path
      );
    }
    if (!currentUser.emailVerified) {
      handleFirestoreError(
        new Error('EMAIL_NOT_VERIFIED'),
        OperationType.LIST,
        path
      );
    }

    if (!cloudProfile) {
      const synced = await ensureCloudProfile(currentUser);
      setCloudProfile(synced);
    }

    try {
      let snap;
      try {
        const q = query(
          collection(db, path),
          where('isPublic', '==', true),
          orderBy('points', 'desc'),
          limit(25)
        );
        snap = await getDocs(q);
      } catch (primaryError) {
        const msg =
          primaryError instanceof Error
            ? primaryError.message.toLowerCase()
            : '';
        const code =
          typeof primaryError === 'object' &&
          primaryError !== null &&
          'code' in primaryError
            ? String((primaryError as { code: unknown }).code).toLowerCase()
            : '';
        if (
          code.includes('failed-precondition') ||
          msg.includes('requires an index')
        ) {
          const fallbackQuery = query(
            collection(db, path),
            where('isPublic', '==', true),
            limit(50)
          );
          snap = await getDocs(fallbackQuery);
        } else {
          throw primaryError;
        }
      }

      const rows: LeaderboardEntryRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        rows.push({
          id: String(d.uid ?? docSnap.id),
          displayName: sanitizeDisplayName(String(d.displayName ?? 'Player'), 'Player'),
          points: typeof d.points === 'number' ? d.points : 0,
          wins: typeof d.wins === 'number' ? d.wins : 0,
          draws: typeof d.draws === 'number' ? d.draws : 0,
          losses: typeof d.losses === 'number' ? d.losses : 0,
          completedLevelsCount:
            typeof d.completedLevelsCount === 'number' ? d.completedLevelsCount : 0,
          updatedAt:
            d.updatedAt && typeof d.updatedAt.toMillis === 'function'
              ? d.updatedAt.toMillis()
              : Date.now(),
        });
      });
      return sortLeaderboardEntries(rows);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, [cloudProfile]);

  const activePlayer: ActivePlayerSummary = useMemo(() => {
    if (sessionMode === 'signed_in' && user) {
      return {
        mode: 'signed_in',
        id: user.uid,
        displayName:
          cloudProfile?.displayName ||
          user.displayName ||
          user.email?.split('@')[0] ||
          'Player',
        email: cloudProfile?.email || user.email || null,
        photoURL: cloudProfile?.photoURL || user.photoURL || null,
        points: cloudProfile?.points ?? 0,
        wins: cloudProfile?.wins ?? 0,
        draws: cloudProfile?.draws ?? 0,
        losses: cloudProfile?.losses ?? 0,
        completedLevels: cloudProfile?.completedLevels ?? [],
      };
    }

    return {
      mode: 'guest',
      id: guestProfile.guestId,
      displayName: guestProfile.displayName,
      email: null,
      photoURL: null,
      points: guestProfile.points,
      wins: guestProfile.wins,
      draws: guestProfile.draws,
      losses: guestProfile.losses,
      completedLevels: guestProfile.completedLevels,
    };
  }, [cloudProfile, guestProfile, sessionMode, user]);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        sessionMode,
        user,
        activePlayer,
        authBusy,
        authError,
        clearAuthError: () => setAuthError(null),
        signUpWithGoogle,
        logInWithGoogle,
        continueAsGuest,
        switchAccount,
        loadActiveProfileData,
        updateDisplayName,
        recordMatchOutcome,
        markLevelCompleted,
        localLeaderboard,
        refreshLocalLeaderboard,
        fetchGlobalLeaderboard,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
