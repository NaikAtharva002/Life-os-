import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createLocalWorkspaceSession,
  isFirebaseConfigured,
  sendPasswordReset,
  signInWithEmailProvider,
  signInWithGoogleProvider,
  signOutUser,
  signUpWithEmailProvider,
  subscribeToAuthState,
  type AuthUser,
} from '../services/authService';
import useStore from '../store/useStore';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isFirebaseConfigured: boolean;
  signInWithGoogle: () => Promise<AuthUser>;
  signInWithEmail: (email: string, password: string) => Promise<AuthUser>;
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<AuthUser>;
  resetPassword: (email: string) => Promise<void>;
  enterLocalWorkspace: (displayName: string, email?: string) => AuthUser;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setLoading(false);
      if (nextUser?.displayName) {
        const currentSettings = useStore.getState().settings;
        if (!currentSettings.userName) {
          useStore.getState().updateSettings({
            userName: nextUser.displayName,
            onboardingCompleted: true,
          });
        }
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const loggedIn = await signInWithGoogleProvider();
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const loggedIn = await signInWithEmailProvider(email, password);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName?: string) => {
      const created = await signUpWithEmailProvider(email, password, displayName);
      setUser(created);
      return created;
    },
    []
  );

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordReset(email);
  }, []);

  const enterLocalWorkspace = useCallback((displayName: string, email?: string) => {
    const session = createLocalWorkspaceSession(displayName, email);
    setUser(session);
    useStore.getState().updateSettings({
      userName: session.displayName || 'Personal Workspace',
      onboardingCompleted: true,
    });
    return session;
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isFirebaseConfigured,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        enterLocalWorkspace,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
