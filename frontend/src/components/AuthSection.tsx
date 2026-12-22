"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { authApi } from "@/lib/api";
import { CurrentUser } from "@/types";

interface AuthSectionProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

export default function AuthSection({ onSuccess, onCancel }: AuthSectionProps = {}) {
  const {
    currentUser,
    isAuthenticated,
    authError,
    clearAuthError,
    login,
    register,
    loginWithGoogle,
    logout,
    refreshUser,
  } = useAuth();

  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // For /api/auth/me testing
  const [meLoading, setMeLoading] = useState(false);
  const [meData, setMeData] = useState<CurrentUser | null>(null);
  const [meError, setMeError] = useState<string | null>(null);

  const switchMode = (nextMode: "login" | "register" | "forgot") => {
    setMode(nextMode);
    setError(null);
    setSuccess(null);
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      if (mode === "forgot") {
        const res = await authApi.forgotPassword({ email: email.trim() });
        setSuccess(
          res.message ||
            "If an account exists with this email, a password reset link has been sent."
        );
      } else if (mode === "register") {
        const res = await register({ email, password });
        setSuccess(`Registration successful! User ID: ${res.id}`);
        if (onSuccess) {
          setTimeout(onSuccess, 600);
        }
        setPassword("");
      } else {
        const res = await login({ email, password });
        setSuccess(`Login successful! Welcome back, ${res.email}`);
        if (onSuccess) {
          setTimeout(onSuccess, 600);
        }
        setPassword("");
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : mode === "forgot"
          ? "Failed to request password reset"
          : "Authentication failed"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    clearAuthError();
    setSuccess(null);
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to start Google sign-in");
      setGoogleLoading(false);
    }
  };

  const handleFetchMe = async () => {
    setMeLoading(true);
    setMeError(null);
    try {
      const data = await refreshUser();
      setMeData(data);
    } catch (err: unknown) {
      setMeData(null);
      setMeError(err instanceof Error ? err.message : "Failed to fetch user");
    } finally {
      setMeLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview */}
      <div className="p-5 rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Sign In / Register
          </h2>
          {onCancel && (
            <button
              onClick={onCancel}
              className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-1 cursor-pointer"
            >
              &larr; Back to Projects
            </button>
          )}
        </div>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Issue JWT tokens and authenticate through{" "}
          <code className="text-xs font-mono bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 rounded">
            /api/auth/register
          </code>
          ,{" "}
          <code className="text-xs font-mono bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 rounded">
            /api/auth/login
          </code>
          , and{" "}
          <code className="text-xs font-mono bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 rounded">
            /api/auth/me
          </code>
        </p>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form Card */}
        <div className="p-6 rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between mb-4 border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  mode === "login"
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  mode === "register"
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                Register
              </button>
            </div>
            <span className="text-xs text-zinc-400">
              {mode === "login"
                ? "POST /api/auth/login"
                : mode === "register"
                ? "POST /api/auth/register"
                : "POST /api/auth/forgot-password"}
            </span>
          </div>

          {(error || authError) && (
            <div className="mb-4 p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300 text-xs">
              {error || authError}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300 text-xs">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {mode === "forgot" && (
              <p className="text-zinc-500 dark:text-zinc-400">
                Enter your account email and we&apos;ll send you a link to reset your password.
              </p>
            )}

            <div>
              <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                className="w-full px-3 py-2 rounded-md border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100"
              />
            </div>

            {mode !== "forgot" && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-medium text-zinc-700 dark:text-zinc-300">
                    Password {mode === "register" && "(min 6 characters)"}
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={mode === "register" ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-md border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full py-2 px-4 rounded-md bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 font-medium transition-colors disabled:opacity-60"
            >
              {loading
                ? mode === "forgot"
                  ? "Sending..."
                  : "Processing..."
                : mode === "login"
                ? "Sign In"
                : mode === "register"
                ? "Create Account"
                : "Send Reset Link"}
            </button>

            {mode === "forgot" && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:underline cursor-pointer"
                >
                  &larr; Back to Sign In
                </button>
              </div>
            )}
          </form>

          {mode !== "forgot" && (
            <>
              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-zinc-200 dark:border-zinc-800" />
                </div>
                <div className="relative flex justify-center text-[11px]">
                  <span className="px-2 bg-white dark:bg-zinc-900 text-zinc-400">
                    OR
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading || googleLoading}
                className="w-full py-2 px-4 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-medium transition-colors disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>
                  {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
                </span>
              </button>
            </>
          )}
        </div>

        {/* Current Session Details */}
        <div className="p-6 rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between mb-4 border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h3 className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
              Active Session Status
            </h3>
            {isAuthenticated && (
              <button
                onClick={logout}
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
              >
                Logout
              </button>
            )}
          </div>

          {isAuthenticated && currentUser ? (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 rounded-md bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800">
                <div>
                  <span className="text-zinc-400 block text-[11px]">User ID</span>
                  <span className="font-mono font-medium text-zinc-800 dark:text-zinc-200">
                    {currentUser.id}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-400 block text-[11px]">Verified</span>
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      currentUser.verified
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                    }`}
                  >
                    {currentUser.verified ? "YES" : "NO"}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-zinc-400 block text-[11px]">Email</span>
                  <span className="font-mono text-zinc-800 dark:text-zinc-200 break-all">
                    {currentUser.email}
                  </span>
                </div>
              </div>

              <div className="p-2.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-300">
                JWT is stored in an{" "}
                <code className="font-mono font-semibold">HttpOnly</code> session cookie (
                <code className="font-mono">devcolab_auth_token</code>) and current user is stored
                in <code className="font-mono font-semibold">sessionStorage</code>.
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-zinc-400 text-xs">
              <p>No active user in sessionStorage.</p>
              <p className="mt-1">
                Log in or register to set the session cookie and load your user.
              </p>
            </div>
          )}

          {/* /api/auth/me verification */}
          <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                GET /api/auth/me (runs automatically on refresh)
              </span>
              <button
                onClick={handleFetchMe}
                disabled={meLoading}
                className="px-2.5 py-1 text-[11px] font-medium rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
              >
                {meLoading ? "Fetching..." : "Re-check /me"}
              </button>
            </div>

            {meError && (
              <div className="p-2 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 text-[11px]">
                {meError}
              </div>
            )}

            {meData && (
              <pre className="p-2.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[11px] font-mono overflow-x-auto text-zinc-700 dark:text-zinc-300">
                {JSON.stringify(meData, null, 2)}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
