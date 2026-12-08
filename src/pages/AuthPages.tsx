import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Folder,
  Heart,
  KeyRound,
  Mail,
  ShieldAlert,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { Category, Product, SellerProfile, User } from '../types';

export const LoginPage: React.FC = () => {
  const { setSession, navigate, notify } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{
        user: User;
        seller: SellerProfile | null;
        token: string;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, rememberMe }),
      });
      setSession(res.user, res.token, res.seller);
      notify(`Welcome back, ${res.user.full_name}!`, 'success');
      if (['super_admin', 'admin', 'email_admin', 'support_staff'].includes(res.user.role)) {
        navigate('/admin');
      } else {
        navigate('/account');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign in failed.', 'error');
    } finally {
      setLoading(false);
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

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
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
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-bold transition-colors disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Login'}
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
  const { setSession, navigate, notify } = useApp();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [loading, setLoading] = useState(false);
  const [verificationState, setVerificationState] = useState<{
    emailSent: boolean;
    message: string;
  } | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{
        user: User;
        token: string;
        emailSent: boolean;
        emailMessage: string;
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, confirmPassword, marketingConsent }),
      });
      setSession(res.user, res.token, null);
      setVerificationState({
        emailSent: res.emailSent,
        message: res.emailMessage,
      });
      notify('Account created! Please check your email verification status.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Registration failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (verificationState) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
          <Mail className="w-12 h-12 text-[#2B2BD6] dark:text-[#00C6B8] mx-auto" />
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            {verificationState.emailSent ? 'Check Your Inbox' : 'Account Created — Pending Email Verification'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {verificationState.message}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
            >
              Go to Account Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold"
            >
              Browse Marketplace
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
          Join ATOZ Market to purchase, download, and sell digital products.
        </p>

        <form onSubmit={handleRegister} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Confirm Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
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
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-bold transition-colors disabled:opacity-60"
          >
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
  const [message, setMessage] = useState('Validating your verification token...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token is missing.');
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
  const [doneMsg, setDoneMsg] = useState('');

  const submitForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setDoneMsg(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Request failed.', 'error');
    }
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      setDoneMsg(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reset failed.', 'error');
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
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold">
              Send Reset Link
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
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold">
              Update Password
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
