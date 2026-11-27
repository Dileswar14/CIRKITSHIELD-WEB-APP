import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';

export type UserRole = 'citizen' | 'field_team' | 'verifier' | 'admin';

export const BOOTSTRAP_ADMIN_EMAIL = 'dileswarpatel412@gmail.com';

export interface AuthSession {
  uid: string | null;
  email: string | null;
  emailVerified: boolean;
  role: UserRole;
  displayName: string;
  photoURL?: string;
  badgeId?: string;
  assignedUnitId?: string;
  isAuthenticated: boolean;
  authReady: boolean;
}

interface AuthContextValue {
  session: AuthSession;
  authError: string | null;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  assignUserRole: (
    targetUid: string,
    role: UserRole,
    displayName: string,
    assignedUnitId?: string,
    badgeId?: string
  ) => Promise<{ ok: boolean; message: string }>;
  canAccessAdmin: boolean;
  canAccessFieldTeam: boolean;
  canVerifyResolution: boolean;
}

const DEFAULT_SESSION: AuthSession = {
  uid: null,
  email: null,
  emailVerified: false,
  role: 'citizen',
  displayName: 'Public Citizen',
  isAuthenticated: false,
  authReady: false,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession>(DEFAULT_SESSION);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let unsubRole: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user: User | null) => {
      if (unsubRole) {
        unsubRole();
        unsubRole = null;
      }

      if (!user) {
        setSession({ ...DEFAULT_SESSION, authReady: true });
        return;
      }

      const isBootstrapAdmin =
        user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
        user.emailVerified;

      const roleDocRef = doc(db, 'roles', user.uid);

      // Ensure verified bootstrap admin or new user has a valid Firestore role document
      try {
        const snap = await getDoc(roleDocRef);
        if (!snap.exists() && user.emailVerified) {
          await setDoc(roleDocRef, {
            uid: user.uid,
            role: isBootstrapAdmin ? 'admin' : 'citizen',
            displayName: (user.displayName || user.email || 'Citizen User').slice(0, 100),
            badgeId: isBootstrapAdmin ? 'ADM-BHL-01' : 'CIT-VERIFIED',
            assignedUnitId: isBootstrapAdmin ? 'unit-alpha' : '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-blocking: role listener still handles active session
      }

      unsubRole = onSnapshot(
        roleDocRef,
        (snap) => {
          const data = snap.data() as
            | {
                role?: UserRole;
                displayName?: string;
                badgeId?: string;
                assignedUnitId?: string;
              }
            | undefined;
          const resolvedRole: UserRole = isBootstrapAdmin
            ? 'admin'
            : data?.role ?? 'citizen';

          setSession({
            uid: user.uid,
            email: user.email,
            emailVerified: user.emailVerified,
            role: resolvedRole,
            displayName:
              data?.displayName || user.displayName || user.email || 'Verified User',
            photoURL: user.photoURL ?? undefined,
            badgeId:
              data?.badgeId ||
              (resolvedRole === 'admin'
                ? 'ADM-BHL-01'
                : resolvedRole === 'verifier'
                  ? 'VER-BHL-01'
                  : resolvedRole === 'field_team'
                    ? 'FLD-BHL-01'
                    : undefined),
            assignedUnitId: data?.assignedUnitId || 'unit-alpha',
            isAuthenticated: true,
            authReady: true,
          });
        },
        (err) => {
          console.warn('Role listener fallback:', err);
          setSession({
            uid: user.uid,
            email: user.email,
            emailVerified: user.emailVerified,
            role: isBootstrapAdmin ? 'admin' : 'citizen',
            displayName: user.displayName || user.email || 'Verified User',
            photoURL: user.photoURL ?? undefined,
            badgeId: isBootstrapAdmin ? 'ADM-BHL-01' : undefined,
            assignedUnitId: 'unit-alpha',
            isAuthenticated: true,
            authReady: true,
          });
        }
      );
    });

    return () => {
      if (unsubRole) unsubRole();
      unsubAuth();
    };
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in cancelled or failed.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const assignUserRole = async (
    targetUid: string,
    role: UserRole,
    displayName: string,
    assignedUnitId = 'unit-alpha',
    badgeId = ''
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanUid = targetUid.trim();
    if (!cleanUid || !/^[a-zA-Z0-9_-]+$/.test(cleanUid)) {
      return {
        ok: false,
        message: 'Enter a valid Firebase User UID (alphanumeric, hyphens, underscores).',
      };
    }

    const rolePath = `roles/${cleanUid}`;
    try {
      const ref = doc(db, 'roles', cleanUid);
      const existingSnap = await getDoc(ref);
      const payload = {
        uid: cleanUid,
        role,
        displayName: (displayName.trim() || `Staff (${role})`).slice(0, 100),
        badgeId: (
          badgeId.trim() ||
          (role === 'admin'
            ? 'ADM-BHL-02'
            : role === 'verifier'
              ? 'VER-BHL-02'
              : role === 'field_team'
                ? 'FLD-BHL-02'
                : 'CIT-VERIFIED')
        ).slice(0, 40),
        assignedUnitId: assignedUnitId.slice(0, 40),
        createdAt: existingSnap.exists()
          ? existingSnap.data()?.createdAt ?? serverTimestamp()
          : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return { ok: true, message: `Role "${role}" saved for UID ${cleanUid}.` };
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, rolePath);
      } catch (e) {
        return {
          ok: false,
          message:
            e instanceof Error ? e.message : 'Permission denied assigning user role.',
        };
      }
      return { ok: false, message: 'Failed to assign role.' };
    }
  };

  const canAccessAdmin = session.isAuthenticated && (session.role === 'admin' || session.role === 'verifier');
  const canAccessFieldTeam =
    session.isAuthenticated &&
    (session.role === 'field_team' || session.role === 'verifier' || session.role === 'admin');
  const canVerifyResolution =
    session.isAuthenticated && (session.role === 'admin' || session.role === 'verifier');

  return (
    <AuthContext.Provider
      value={{
        session,
        authError,
        signingIn,
        signInWithGoogle,
        logout,
        assignUserRole,
        canAccessAdmin,
        canAccessFieldTeam,
        canVerifyResolution,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
