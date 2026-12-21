"use client";

import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from "react";
import {
  SessionProvider,
  useSession,
  signIn as nextAuthSignIn,
  signOut as nextAuthSignOut,
} from "next-auth/react";
import { CurrentUser, LoginRequest, RegisterRequest } from "@/types";
import {
  authApi,
  clearAuth,
  clearLegacyLocalAuth,
  setStoredUser,
} from "@/lib/api";

interface AuthContextType {
  currentUser: CurrentUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  login: (data: LoginRequest) => Promise<CurrentUser>;
  register: (data: RegisterRequest) => Promise<CurrentUser>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<CurrentUser | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function AuthProviderInner({ children }: { children: ReactNode }) {
  const { data: session, status: sessionStatus } = useSession();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncedGoogleTokenRef = useRef<string | null>(null);
  const backendSessionEstablishedRef = useRef<boolean>(false);

  // Sync Google OAuth token with backend (/api/auth/google) or check backend cookie (/api/auth/me)
  useEffect(() => {
    if (sessionStatus === "loading") {
      return;
    }

    let active = true;

    const run = async () => {
      clearLegacyLocalAuth();

      const googleIdToken = session?.googleIdToken;

      if (sessionStatus === "authenticated" && googleIdToken) {
        if (syncedGoogleTokenRef.current === googleIdToken) {
          return;
        }
        syncedGoogleTokenRef.current = googleIdToken;

        if (active) {
          setIsLoading(true);
          setAuthError(null);
        }

        try {
          const response = await authApi.googleLogin(googleIdToken);
          const user: CurrentUser = {
            id: response.id,
            email: response.email,
            verified: response.verified,
            created_at: response.created_at,
            updated_at: response.updated_at,
          };
          backendSessionEstablishedRef.current = true;
          if (active) {
            setCurrentUser(user);
          }
          setStoredUser(user);
        } catch (err: unknown) {
          const message =
            err instanceof Error ? err.message : "Google authentication failed";
          clearAuth();
          backendSessionEstablishedRef.current = false;
          if (active) {
            setCurrentUser(null);
            setAuthError(message);
          }
        } finally {
          // Clear the temporary NextAuth session so the backend HttpOnly cookie is the sole session
          try {
            await nextAuthSignOut({ redirect: false });
          } catch {
            // ignore
          }
          if (active) {
            setIsLoading(false);
          }
        }
        return;
      }

      if (backendSessionEstablishedRef.current) {
        if (active) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const verifiedUser = await authApi.getCurrentUser();
        if (verifiedUser) {
          backendSessionEstablishedRef.current = true;
          if (active) {
            setCurrentUser(verifiedUser);
          }
          setStoredUser(verifiedUser);
        } else {
          clearAuth();
          if (active) {
            setCurrentUser(null);
          }
        }
      } catch {
        // No valid cookie session — clear sessionStorage so user must login/register
        clearAuth();
        if (active) {
          setCurrentUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    run();
    return () => {
      active = false;
    };
  }, [sessionStatus, session?.googleIdToken]);

  const login = async (data: LoginRequest): Promise<CurrentUser> => {
    setIsLoading(true);
    setAuthError(null);
    try {
      const response = await authApi.login(data);
      const user: CurrentUser = {
        id: response.id,
        email: response.email,
        verified: response.verified,
        created_at: response.created_at,
        updated_at: response.updated_at,
      };
      backendSessionEstablishedRef.current = true;
      setCurrentUser(user);
      setStoredUser(user);
      return user;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: RegisterRequest): Promise<CurrentUser> => {
    setIsLoading(true);
    setAuthError(null);
    try {
      const response = await authApi.register(data);
      const user: CurrentUser = {
        id: response.id,
        email: response.email,
        verified: response.verified,
        created_at: response.created_at,
        updated_at: response.updated_at,
      };
      backendSessionEstablishedRef.current = true;
      setCurrentUser(user);
      setStoredUser(user);
      return user;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    setAuthError(null);
    syncedGoogleTokenRef.current = null;
    await nextAuthSignIn("google", { redirectTo: "/" });
  };

  const logout = async () => {
    backendSessionEstablishedRef.current = false;
    syncedGoogleTokenRef.current = null;
    setAuthError(null);
    try {
      await authApi.logout();
    } catch (err) {
      console.error("Failed to clear auth cookie on server:", err);
    }
    try {
      await nextAuthSignOut({ redirect: false });
    } catch {
      // ignore
    } finally {
      clearAuth();
      setCurrentUser(null);
    }
  };

  const refreshUser = async (): Promise<CurrentUser | null> => {
    try {
      const user = await authApi.getCurrentUser();
      if (user) {
        backendSessionEstablishedRef.current = true;
        setCurrentUser(user);
        setStoredUser(user);
      }
      return user;
    } catch (err) {
      backendSessionEstablishedRef.current = false;
      clearAuth();
      setCurrentUser(null);
      throw err;
    }
  };

  const value: AuthContextType = {
    currentUser,
    isAuthenticated: !!currentUser,
    isLoading,
    authError,
    clearAuthError: () => setAuthError(null),
    login,
    register,
    loginWithGoogle,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <SessionProvider basePath="/api/nextauth">
      <AuthProviderInner>{children}</AuthProviderInner>
    </SessionProvider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
