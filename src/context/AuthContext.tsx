import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiRequest, setAuthToken } from '../lib/api';

export interface CurrentUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: 'freelancer' | 'client' | 'admin';
  status: string;
  avatarUrl: string;
  organization: string;
  bio: string;
  verificationStatus: 'Pending' | 'Verified' | 'Rejected' | 'Not Submitted';
}

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AuthContextValue {
  user: CurrentUser | null;
  freelancerProfile: any | null;
  verification: any | null;
  unreadNotifications: number;
  unreadMessages: number;
  loadingUser: boolean;
  loginWithEmail: (email: string, password: string, adminOnly?: boolean) => Promise<CurrentUser>;
  registerAccount: (formData: FormData) => Promise<CurrentUser>;
  loginWithGoogle: (preferredRole?: 'client' | 'freelancer') => Promise<CurrentUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [freelancerProfile, setFreelancerProfile] = useState<any | null>(null);
  const [verification, setVerification] = useState<any | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [loadingUser, setLoadingUser] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const [meData, convData] = await Promise.all([
        apiRequest('/auth/me'),
        apiRequest('/conversations').catch(() => ({ totalUnread: 0 })),
      ]);
      setUser(meData.user);
      setFreelancerProfile(meData.freelancerProfile || null);
      setVerification(meData.verification || null);
      setUnreadNotifications(meData.unreadNotificationsCount || 0);
      setUnreadMessages(convData.totalUnread || 0);
    } catch {
      // Session invalid or signed out
    }
  }, []);

  // Periodic light refresh of unread counts when signed in
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      refreshSession();
    }, 12000);
    return () => clearInterval(timer);
  }, [user, refreshSession]);

  const loginWithEmail = useCallback(
    async (email: string, password: string, adminOnly = false) => {
      setLoadingUser(true);
      try {
        const res = await apiRequest<{ token: string; user: CurrentUser }>('/auth/login', {
          method: 'POST',
          body: { email, password, adminOnly },
        });
        setAuthToken(res.token);
        setUser(res.user);
        await refreshSession();
        toast(`Welcome back, ${res.user.fullName}.`, 'success');
        return res.user;
      } finally {
        setLoadingUser(false);
      }
    },
    [refreshSession, toast]
  );

  const registerAccount = useCallback(
    async (formData: FormData) => {
      setLoadingUser(true);
      try {
        const res = await apiRequest<{ token: string; user: CurrentUser }>('/auth/register', {
          method: 'POST',
          body: formData,
          isFormData: true,
        });
        setAuthToken(res.token);
        setUser(res.user);
        await refreshSession();
        toast('Account created successfully.', 'success');
        return res.user;
      } finally {
        setLoadingUser(false);
      }
    },
    [refreshSession, toast]
  );

  const loginWithGoogle = useCallback(
    async (preferredRole: 'client' | 'freelancer' = 'client') => {
      setLoadingUser(true);
      try {
        const credential = await signInWithPopup(auth, googleAuthProvider);
        const idToken = await credential.user.getIdToken();
        const res = await apiRequest<{ token: string; user: CurrentUser }>('/auth/firebase-sync', {
          method: 'POST',
          body: { role: preferredRole },
          tokenOverride: idToken,
        });
        setAuthToken(res.token);
        setUser(res.user);
        await refreshSession();
        toast(`Signed in with Google as ${res.user.fullName}.`, 'success');
        return res.user;
      } finally {
        setLoadingUser(false);
      }
    },
    [refreshSession, toast]
  );

  const logout = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    setFreelancerProfile(null);
    setVerification(null);
    setUnreadNotifications(0);
    setUnreadMessages(0);
    try {
      await firebaseSignOut(auth);
    } catch {
      // ignore
    }
    toast('You have been signed out.', 'info');
  }, [toast]);

  return (
    <AuthContext.Provider
      value={{
        user,
        freelancerProfile,
        verification,
        unreadNotifications,
        unreadMessages,
        loadingUser,
        loginWithEmail,
        registerAccount,
        loginWithGoogle,
        logout,
        refreshSession,
        toast,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
