import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  updateProfile,
  signOut as firebaseSignOut,
  type Auth,
  type User,
} from 'firebase/auth';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  provider: 'firebase' | 'local-workspace';
}

const LOCAL_SESSION_KEY = 'lifeos_workspace_session_v1';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

function getFirebaseAuthInstance(): Auth | null {
  if (!isFirebaseConfigured) return null;
  if (cachedAuth) return cachedAuth;
  try {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    cachedAuth = getAuth(cachedApp);
    return cachedAuth;
  } catch (err) {
    console.warn('[LIFE OS Auth] Firebase initialization failed:', err);
    return null;
  }
}

function mapFirebaseUser(user: User): AuthUser {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    provider: 'firebase',
  };
}

export function getStoredLocalSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed && parsed.uid && parsed.provider === 'local-workspace') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function subscribeToAuthState(
  callback: (user: AuthUser | null) => void
): () => void {
  const auth = getFirebaseAuthInstance();
  if (auth) {
    return onAuthStateChanged(auth, (fbUser) => {
      callback(fbUser ? mapFirebaseUser(fbUser) : getStoredLocalSession());
    });
  }

  // No Firebase configured: hydrate local workspace session asynchronously on next tick
  const timer = window.setTimeout(() => {
    callback(getStoredLocalSession());
  }, 0);

  return () => window.clearTimeout(timer);
}

export async function signInWithGoogleProvider(): Promise<AuthUser> {
  const auth = getFirebaseAuthInstance();
  if (!auth) {
    throw new Error(
      'Firebase Authentication is not configured in this environment. Add VITE_FIREBASE_* variables or enter your Local Personal Workspace.'
    );
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return mapFirebaseUser(cred.user);
}

export async function signInWithEmailProvider(
  email: string,
  password: string
): Promise<AuthUser> {
  const auth = getFirebaseAuthInstance();
  if (!auth) {
    throw new Error(
      'Firebase Authentication is not configured in this environment. Add VITE_FIREBASE_* variables or enter your Local Personal Workspace.'
    );
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return mapFirebaseUser(cred.user);
}

export async function signUpWithEmailProvider(
  email: string,
  password: string,
  displayName?: string
): Promise<AuthUser> {
  const auth = getFirebaseAuthInstance();
  if (!auth) {
    throw new Error(
      'Firebase Authentication is not configured in this environment. Add VITE_FIREBASE_* variables or enter your Local Personal Workspace.'
    );
  }
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName?.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
  return mapFirebaseUser(cred.user);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuthInstance();
  if (!auth) {
    throw new Error('Password reset requires Firebase Authentication to be configured.');
  }
  await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Honest local-first session for environments without Firebase keys.
 * Stores NO passwords or credentials anywhere.
 */
export function createLocalWorkspaceSession(
  displayName: string,
  email?: string
): AuthUser {
  const session: AuthUser = {
    uid: 'local-personal-os',
    displayName: displayName.trim() || 'Personal Workspace',
    email: email?.trim() || null,
    photoURL: null,
    provider: 'local-workspace',
  };
  try {
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
  return session;
}

export async function signOutUser(): Promise<void> {
  try {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // ignore
  }
  const auth = getFirebaseAuthInstance();
  if (auth && auth.currentUser) {
    await firebaseSignOut(auth);
  }
}

export function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please check your credentials.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}
