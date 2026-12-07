import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type FriendlyFirestoreErrorKind =
  | 'auth-required'
  | 'permission-denied'
  | 'network'
  | 'index'
  | 'quota'
  | 'unknown';

export interface FriendlyFirestoreError {
  kind: FriendlyFirestoreErrorKind;
  message: string;
}

export function formatUserFacingFirestoreError(
  error: unknown,
  fallbackMessage = 'Something went wrong while syncing with the server. Please try again.'
): FriendlyFirestoreError {
  let rawMessage = error instanceof Error ? error.message : String(error ?? '');
  let code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code).toLowerCase()
      : '';

  // Unwrap structured JSON thrown by handleFirestoreError so players never see raw JSON
  if (rawMessage.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as Partial<FirestoreErrorInfo>;
      if (typeof parsed.error === 'string' && parsed.error.length > 0) {
        rawMessage = parsed.error;
      }
    } catch {
      // Keep original message if not valid JSON
    }
  }

  const lower = rawMessage.toLowerCase();

  if (
    rawMessage === 'AUTH_REQUIRED' ||
    lower.includes('must be signed in') ||
    lower.includes('unauthenticated')
  ) {
    return {
      kind: 'auth-required',
      message: 'Please sign in with your Google account to view the Global Leaderboard.',
    };
  }

  if (rawMessage === 'EMAIL_NOT_VERIFIED' || lower.includes('email must be verified')) {
    return {
      kind: 'auth-required',
      message: 'Your Google account email must be verified before accessing global rankings.',
    };
  }

  if (
    code.includes('permission-denied') ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission_denied') ||
    lower.includes('permission-denied')
  ) {
    return {
      kind: 'permission-denied',
      message:
        'You do not have permission to access the Global Leaderboard right now. Make sure you are signed in with Google and that the latest Firestore rules are deployed.',
    };
  }

  if (
    code.includes('unavailable') ||
    code.includes('network-request-failed') ||
    lower.includes('client is offline') ||
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('failed to fetch')
  ) {
    return {
      kind: 'network',
      message:
        'Network error reaching the Global Leaderboard. Check your internet connection and try again.',
    };
  }

  if (code.includes('failed-precondition') || lower.includes('requires an index')) {
    return {
      kind: 'index',
      message:
        'Global Leaderboard index is still preparing. Please try again in a moment.',
    };
  }

  if (code.includes('resource-exhausted') || lower.includes('quota exceeded')) {
    return {
      kind: 'quota',
      message:
        'Daily database quota has been reached. Please try again tomorrow, or use the Local Leaderboard in the meantime.',
    };
  }

  return {
    kind: 'unknown',
    message: fallbackMessage,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
