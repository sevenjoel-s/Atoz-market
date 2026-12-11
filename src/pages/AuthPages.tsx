import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Folder,
  Heart,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { signInWithGoogle, supabase } from '../lib/supabaseClient';
import type { Category, Product } from '../types';

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const LoginPage: React.FC = () => {
  const { syncSupabaseSession, currentPath, navigate, notify } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsConfirmationEmail, setNeedsConfirmationEmail] = useState('');
  const [resending, setResending] = useState(false);

  const justConfirmed = new URLSearchParams(currentPath.split('?')[1] || '').get('confirmed') === '1';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setNeedsConfirmationEmail('');
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setNeedsConfirmationEmail(cleanEmail);
          setErrorMsg('Please confirm your email address before signing in. Check your inbox for the verification link.');
        } else {
          setErrorMsg(error.message);
        }
        notify(error.message, 'error');
        return;
      }

      if (!data.session) {
        setNeedsConfirmationEmail(cleanEmail);
        setErrorMsg('Check your email and confirm your account before signing in.');
        return;
      }

      const syncedUser = await syncSupabaseSession(data.session);
      notify(`Welcome back, ${syncedUser?.full_name || data.user.email || 'Creator'}!`, 'success');
      if (syncedUser && ['super_admin', 'admin', 'email_admin', 'support_staff'].includes(syncedUser.role)) {
        navigate('/admin');
      } else {
        navigate('/account');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign in failed.';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setErrorMsg('');
    try {
      const { error } = await signInWithGoogle('/account');
      if (error) {
        setErrorMsg(error.message);
        notify(error.message, 'error');
        setGoogleLoading(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect to Google sign-in.';
      setErrorMsg(msg);
      notify(msg, 'error');
      setGoogleLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!needsConfirmationEmail) return;
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: needsConfirmationEmail,
        options: { emailRedirectTo: `${window.location.origin}/login?confirmed=1` },
      });
      if (error) throw error;
      notify(`Confirmation link resent to ${needsConfirmationEmail}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not resend confirmation email.', 'error');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <SeoHead title="Sign In — ATOZ Market" description="Access your ATOZ Market downloads, wishlist, and seller studio." />
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-7 sm:p-8 shadow-sm">
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          Sign in to ATOZ Market
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Access your purchased digital downloads, wishlist, and creator dashboard.
        </p>

        {justConfirmed && (
          <div className="mt-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <span>Your email has been confirmed! Sign in below to enter your dashboard.</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3.5 text-xs text-red-800 dark:text-red-200 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
              <span>{errorMsg}</span>
            </div>
            {needsConfirmationEmail && (
              <button
                type="button"
                disabled={resending}
                onClick={() => void handleResendConfirmation()}
                className="inline-flex items-center gap-1.5 font-bold text-[#2B2BD6] dark:text-[#00C6B8] hover:underline disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                {resending ? 'Sending link...' : 'Resend confirmation email'}
              </button>
            )}
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            disabled={googleLoading || loading}
            onClick={() => void handleGoogleSignIn()}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleMark />}
            <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <div className="relative my-5 flex items-center">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Or continue with email
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#2B2BD6]/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#2B2BD6]/40"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="accent-[#2B2BD6]"
              />
              Remember me
            </label>
            <button
              type="button"
              onClick={() => navigate('/forgot-password')}
              className="font-semibold text-[#2B2BD6] dark:text-[#00C6B8] hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full py-3 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-bold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          New to ATOZ Market?{' '}
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="font-bold text-[#2B2BD6] dark:text-[#00C6B8] hover:underline"
          >
            Create an account
          </button>
        </p>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { syncSupabaseSession, navigate, notify } = useApp();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmationState, setConfirmationState] = useState<{
    email: string;
    message: string;
  } | null>(null);

  const passwordScore =
    (password.length >= 8 ? 1 : 0) +
    (/[A-Z]/.test(password) && /[a-z]/.test(password) ? 1 : 0) +
    (/\d/.test(password) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(password) ? 1 : 0);

  const passwordsMatch = confirmPassword.length === 0 || password === confirmPassword;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/login?confirmed=1`,
          data: {
            full_name: trimmedName,
            marketing_consent: marketingConsent,
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        notify(error.message, 'error');
        return;
      }

      // CRITICAL: If data.session is null (email confirmation required),
      // DO NOT redirect to dashboard — show email confirmation instructions instead.
      if (!data.session) {
        const confirmMsg = 'Check your email and confirm your account before signing in.';
        setConfirmationState({
          email: cleanEmail,
          message: confirmMsg,
        });
        notify(confirmMsg, 'success');
        return;
      }

      // Only redirect to dashboard when an active session is immediately returned
      await syncSupabaseSession(data.session);
      notify('Account created successfully! Welcome to ATOZ Market.', 'success');
      navigate('/account');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setGoogleLoading(true);
    setErrorMsg('');
    try {
      const { error } = await signInWithGoogle('/account');
      if (error) {
        setErrorMsg(error.message);
        notify(error.message, 'error');
        setGoogleLoading(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start Google authentication.';
      setErrorMsg(msg);
      notify(msg, 'error');
      setGoogleLoading(false);
    }
  };

  const handleResendEmail = async () => {
    if (!confirmationState?.email) return;
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: confirmationState.email,
        options: { emailRedirectTo: `${window.location.origin}/login?confirmed=1` },
      });
      if (error) throw error;
      notify(`Verification link resent to ${confirmationState.email}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to resend confirmation email.', 'error');
    } finally {
      setResending(false);
    }
  };

  if (confirmationState) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <SeoHead title="Confirm Your Email — ATOZ Market" description="Check your email and confirm your ATOZ Market account." />
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-5 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto">
            <Mail className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Account Created Successfully
          </div>

          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Check your email and confirm your account
          </h1>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            We sent a confirmation link to{' '}
            <strong className="text-slate-900 dark:text-white">{confirmationState.email}</strong>. Click the link in your inbox (or spam folder) to activate your account before signing in.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-5 py-2.5 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-bold transition-colors"
            >
              Go to Sign In
            </button>
            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResendEmail()}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${resending ? 'animate-spin' : ''}`} />
              {resending ? 'Resending...' : 'Resend Confirmation Email'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <SeoHead title="Create Account — ATOZ Market" description="Register for an ATOZ Market customer or creator account." />
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-7 sm:p-8 shadow-sm">
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          Create Your Account
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Join ATOZ Market to purchase, download, customize, and sell digital products.
        </p>

        {errorMsg && (
          <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3 flex items-start gap-2 text-xs text-red-800 dark:text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            disabled={googleLoading || loading}
            onClick={() => void handleGoogleSignUp()}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleMark />}
            <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <div className="relative my-5 flex items-center">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Or sign up with email
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Full Name</label>
            <input
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jane Doe"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#2B2BD6]/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Email Address</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#2B2BD6]/40"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Password (min 8 chars)
              </label>
              {password.length > 0 && (
                <span
                  className={`text-[11px] font-semibold ${
                    passwordScore >= 3
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : passwordScore >= 2
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-red-500'
                  }`}
                >
                  {passwordScore >= 3 ? 'Strong' : passwordScore >= 2 ? 'Fair' : 'Weak'}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#2B2BD6]/40"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {password.length > 0 && (
              <div className="mt-1.5 grid grid-cols-4 gap-1">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1 rounded-full transition-colors ${
                      passwordScore >= step
                        ? passwordScore >= 3
                          ? 'bg-emerald-500'
                          : passwordScore === 2
                          ? 'bg-amber-500'
                          : 'bg-red-500'
                        : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Confirm Password</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className={`w-full px-3.5 py-2.5 pr-10 rounded-xl border bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 ${
                  passwordsMatch
                    ? 'border-slate-300 dark:border-slate-700 focus:ring-[#2B2BD6]/40'
                    : 'border-red-400 focus:ring-red-400/40'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {!passwordsMatch && (
              <p className="mt-1 text-[11px] text-red-500 font-medium">Passwords do not match yet.</p>
            )}
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => setMarketingConsent(e.target.checked)}
              className="mt-0.5 accent-[#2B2BD6]"
            />
            <span>Receive product updates, subscriber discounts, and creator newsletters (unsubscribe anytime).</span>
          </label>

          <button
            type="submit"
            disabled={loading || googleLoading || !passwordsMatch}
            className="w-full py-3 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-bold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="font-bold text-[#2B2BD6] dark:text-[#00C6B8] hover:underline"
          >
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
};

export const VerifyEmailPage: React.FC = () => {
  const { currentPath, navigate, refreshUser } = useApp();
  const token = new URLSearchParams(currentPath.split('?')[1] || '').get('token') || '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Validating your verification status...');

  useEffect(() => {
    if (!token) {
      supabase.auth
        .getUser()
        .then(({ data }) => {
          if (data?.user?.email_confirmed_at) {
            setStatus('success');
            setMessage('Your email address is verified and ready.');
            void refreshUser();
          } else {
            setStatus('error');
            setMessage('Verification link token is missing or expired. Check your email inbox.');
          }
        })
        .catch(() => {
          setStatus('error');
          setMessage('Verification token is missing.');
        });
      return;
    }
    apiFetch<{ message: string }>(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then((res) => {
        setStatus('success');
        setMessage(res.message);
        void refreshUser();
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err instanceof Error ? err.message : 'Verification failed.');
      });
  }, [token, refreshUser]);

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
        {status === 'success' ? (
          <CheckCircle2 className="w-12 h-12 text-[#00C6B8] mx-auto" />
        ) : (
          <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
        )}
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          {status === 'loading'
            ? 'Verifying Email...'
            : status === 'success'
            ? 'Email Verified!'
            : 'Verification Link Issue'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-6 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
        >
          Continue to Login
        </button>
      </div>
    </div>
  );
};

export const ForgotResetPasswordPage: React.FC<{ mode: 'forgot' | 'reset' }> = ({ mode }) => {
  const { currentPath, navigate, notify } = useApp();
  const token = new URLSearchParams(currentPath.split('?')[1] || '').get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [doneMsg, setDoneMsg] = useState('');

  const submitForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setDoneMsg(`Password reset instructions have been sent to ${cleanEmail}. Please check your email.`);
      notify('Reset email sent.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Request failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setDoneMsg('Password updated successfully. You may now sign in with your new password.');
        notify('Password updated.', 'success');
        return;
      }
      if (token) {
        const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token, password }),
        });
        setDoneMsg(res.message);
        return;
      }
      throw new Error('Recovery session expired or missing. Please request a new password reset link.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reset failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8">
        <KeyRound className="w-8 h-8 text-[#2B2BD6] dark:text-[#00C6B8] mb-3" />
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          {mode === 'forgot' ? 'Reset Your Password' : 'Choose a New Password'}
        </h1>

        {doneMsg ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">{doneMsg}</p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
            >
              Back to Sign In
            </button>
          </div>
        ) : mode === 'forgot' ? (
          <form onSubmit={submitForgot} className="mt-5 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your account email"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold disabled:opacity-60"
            >
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        ) : (
          <form onSubmit={submitReset} className="mt-5 space-y-4">
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password (min 8 characters)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold disabled:opacity-60"
            >
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const WishlistPage: React.FC = () => {
  const { user, addToCart, toggleWishlist, navigate } = useApp();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch<{ items: Product[] }>('/api/wishlist')
      .then((res) => setItems(res.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead title="Wishlist — ATOZ Market" description="Your saved digital products." />
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mb-6">
        Saved Wishlist
      </h1>
      {!user ? (
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-10 text-center">
          <Heart className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-600 dark:text-slate-300">Sign in to view and sync your saved wishlist.</p>
          <button type="button" onClick={() => navigate('/login')} className="mt-4 px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold">
            Sign In
          </button>
        </div>
      ) : loading ? (
        <div className="h-40 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-10 text-center">
          <p className="text-sm text-slate-500">Your wishlist is empty.</p>
          <button type="button" onClick={() => navigate('/shop')} className="mt-4 px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold">
            Explore Products
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((p) => (
            <div key={p.id} className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-4">
              <div className="flex gap-4">
                <img src={p.thumbnail_url} alt={p.title} className="w-24 h-20 rounded-xl object-cover shrink-0" />
                <div className="min-w-0">
                  <button type="button" onClick={() => navigate(`/product/${p.slug}`)} className="font-display font-bold text-slate-900 dark:text-white text-left line-clamp-2">
                    {p.title}
                  </button>
                  <p className="text-sm font-extrabold text-[#2B2BD6] dark:text-[#00C6B8] tabular-nums mt-1">
                    ${(p.discount_price ?? p.price).toFixed(2)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => addToCart(p)}
                  className="flex-1 py-2 rounded-xl bg-[#2B2BD6] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await toggleWishlist(p.id);
                    load();
                  }}
                  aria-label="Remove from wishlist"
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const CategoriesPage: React.FC = () => {
  const { navigate } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead title="All Digital Categories — ATOZ Market" description="Explore all curated digital product categories on ATOZ Market." />
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mb-2">
        All Digital Categories
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400 mb-8">
        Choose a category to filter curated creative assets and instant digital downloads.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => navigate(`/shop?category=${c.slug}`)}
            className="text-left rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 hover:border-[#2B2BD6] dark:hover:border-[#00C6B8] transition-all"
          >
            <div className="flex items-center justify-between mb-2">
              <Folder className="w-6 h-6 text-[#2B2BD6] dark:text-[#00C6B8]" />
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {c.product_count} products
              </span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{c.name}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{c.description}</p>
          </button>
        ))}
      </div>
    </div>
  );
};
