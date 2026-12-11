import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User as SupabaseAuthUser } from '@supabase/supabase-js';
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import { supabase, upsertProfileToSupabase } from '../lib/supabaseClient';
import type { Product, SellerProfile, User } from '../types';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface AppContextValue {
  user: User | null;
  supabaseUser: SupabaseAuthUser | null;
  seller: SellerProfile | null;
  authLoading: boolean;
  authInitialized: boolean;
  setSession: (user: User | null, token: string | null, seller?: SellerProfile | null) => void;
  syncSupabaseSession: (session: Session | null) => Promise<User | null>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  cart: Product[];
  savedForLater: Product[];
  addToCart: (product: Product) => void;
  removeFromCart: (productId: number) => void;
  saveForLater: (product: Product) => void;
  moveSavedToCart: (product: Product) => void;
  clearCart: () => void;
  wishlistIds: number[];
  toggleWishlist: (productId: number) => Promise<void>;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currentPath: string;
  navigate: (to: string) => void;
  toasts: ToastMessage[];
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: number) => void;
  isOnline: boolean;
  pwaInstallable: boolean;
  pwaInstalled: boolean;
  isIOS: boolean;
  triggerPwaInstall: () => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<SupabaseAuthUser | null>(null);
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authInitialized, setAuthInitialized] = useState(false);
  const lastSyncedSbTokenRef = useRef<string | null>(null);
  const userRef = useRef<User | null>(null);
  const inFlightSyncRef = useRef<{ token: string; promise: Promise<User | null> } | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const [cart, setCart] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('atoz_cart');
      return saved ? (JSON.parse(saved) as Product[]) : [];
    } catch {
      return [];
    }
  });

  const [savedForLater, setSavedForLater] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('atoz_saved');
      return saved ? (JSON.parse(saved) as Product[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('atoz_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [currentPath, setCurrentPath] = useState(() => window.location.pathname + window.location.search);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pwaInstalled, setPwaInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('atoz_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Persist non-sensitive cart in localStorage
  useEffect(() => {
    localStorage.setItem('atoz_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('atoz_saved', JSON.stringify(savedForLater));
  }, [savedForLater]);

  // Browser popstate navigation
  useEffect(() => {
    const onPop = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname + window.location.search) return;
    window.history.pushState({}, '', to);
    setCurrentPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Online / Offline & PWA Install hooks
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setPwaInstalled(standalone);
    setIsIOS(/iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setPwaInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const triggerPwaInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setPwaInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const loadWishlist = useCallback(async () => {
    if (!getAuthToken()) {
      setWishlistIds([]);
      return;
    }
    try {
      const data = await apiFetch<{ items: Product[] }>('/api/wishlist');
      setWishlistIds(data.items.map((p) => p.id));
    } catch {
      // ignore
    }
  }, []);

  const setSession = useCallback(
    (nextUser: User | null, token: string | null, nextSeller: SellerProfile | null = null) => {
      setAuthToken(token);
      setUser(nextUser);
      setSeller(nextSeller);
      if (nextUser && token) {
        void loadWishlist();
      } else {
        setWishlistIds([]);
      }
    },
    [loadWishlist]
  );

  const syncSupabaseSession = useCallback(
    async (session: Session | null): Promise<User | null> => {
      if (!session?.user) {
        setSupabaseUser(null);
        return null;
      }

      setSupabaseUser(session.user);
      if (lastSyncedSbTokenRef.current === session.access_token && userRef.current) {
        return userRef.current;
      }

      if (inFlightSyncRef.current?.token === session.access_token) {
        return inFlightSyncRef.current.promise;
      }

      const syncPromise = (async (): Promise<User | null> => {
        void upsertProfileToSupabase(session.user);

        try {
          const res = await fetch('/api/auth/supabase-session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ accessToken: session.access_token }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              user: User;
              seller: SellerProfile | null;
              token: string;
            };
            lastSyncedSbTokenRef.current = session.access_token;
            setSession(data.user, data.token, data.seller);
            return data.user;
          }
        } catch {
          // Fallback below if local backend session sync is unavailable
        }

        const fallbackUser: User = {
          id: 0,
          full_name:
            (session.user.user_metadata?.full_name as string) ||
            (session.user.user_metadata?.name as string) ||
            session.user.email?.split('@')[0] ||
            'Member',
          email: session.user.email || '',
          role: 'customer',
          email_verified: session.user.email_confirmed_at ? 1 : 0,
          avatar_url:
            (session.user.user_metadata?.avatar_url as string) ||
            (session.user.user_metadata?.picture as string) ||
            '',
          marketing_consent: 1,
          status: 'active',
          created_at: session.user.created_at,
        };
        setUser((prev) => prev || fallbackUser);
        return userRef.current || fallbackUser;
      })().finally(() => {
        if (inFlightSyncRef.current?.token === session.access_token) {
          inFlightSyncRef.current = null;
        }
      });

      inFlightSyncRef.current = { token: session.access_token, promise: syncPromise };
      return syncPromise;
    },
    [setSession]
  );

  // Initialize Supabase Auth session + subscribe to auth state changes (Email, OAuth, Sign-Out)
  useEffect(() => {
    let active = true;

    const initAuth = async () => {
      try {
        const [{ data: userResult }, { data: sessionResult }] = await Promise.all([
          supabase.auth.getUser(),
          supabase.auth.getSession(),
        ]);
        if (!active) return;

        if (userResult?.user && sessionResult?.session) {
          await syncSupabaseSession(sessionResult.session);
        } else {
          setSupabaseUser(null);
        }
      } catch {
        if (active) setSupabaseUser(null);
      } finally {
        if (active) {
          setAuthLoading(false);
          setAuthInitialized(true);
        }
      }
    };

    void initAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        lastSyncedSbTokenRef.current = null;
        inFlightSyncRef.current = null;
        setSupabaseUser(null);
        setAuthToken(null);
        setUser(null);
        setSeller(null);
        setWishlistIds([]);
        setAuthLoading(false);
        setAuthInitialized(true);
        return;
      }

      if (!session?.user) {
        // Do not wipe an active local admin session on INITIAL_SESSION when Supabase has no user
        setSupabaseUser(null);
        setAuthLoading(false);
        setAuthInitialized(true);
        return;
      }

      setSupabaseUser(session.user);
      void syncSupabaseSession(session).finally(() => {
        if (active) {
          setAuthLoading(false);
          setAuthInitialized(true);
        }
      });
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshUser = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      await syncSupabaseSession(sessionData.session);
      return;
    }
    if (!getAuthToken()) return;
    setAuthLoading(true);
    try {
      const data = await apiFetch<{ user: User; seller: SellerProfile | null }>('/api/auth/me');
      setUser(data.user);
      setSeller(data.seller);
      await loadWishlist();
    } catch {
      setAuthToken(null);
      setUser(null);
      setSeller(null);
    } finally {
      setAuthLoading(false);
    }
  }, [loadWishlist, syncSupabaseSession]);

  const logout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    lastSyncedSbTokenRef.current = null;
    setSupabaseUser(null);
    setAuthToken(null);
    setUser(null);
    setSeller(null);
    setWishlistIds([]);
    notify('Signed out safely.', 'info');
    navigate('/');
  }, [navigate, notify]);

  const addToCart = useCallback(
    (product: Product) => {
      setCart((prev) => {
        if (prev.some((p) => p.id === product.id)) {
          notify(`${product.title} is already in your cart.`, 'info');
          return prev;
        }
        notify(`Added "${product.title}" to cart.`, 'success');
        return [...prev, product];
      });
    },
    [notify]
  );

  const removeFromCart = useCallback((productId: number) => {
    setCart((prev) => prev.filter((p) => p.id !== productId));
  }, []);

  const saveForLater = useCallback(
    (product: Product) => {
      setCart((prev) => prev.filter((p) => p.id !== product.id));
      setSavedForLater((prev) => (prev.some((p) => p.id === product.id) ? prev : [...prev, product]));
      notify(`Saved "${product.title}" for later.`, 'info');
    },
    [notify]
  );

  const moveSavedToCart = useCallback(
    (product: Product) => {
      setSavedForLater((prev) => prev.filter((p) => p.id !== product.id));
      addToCart(product);
    },
    [addToCart]
  );

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user) {
        notify('Sign in to save items to your wishlist.', 'info');
        navigate('/login');
        return;
      }
      try {
        const res = await apiFetch<{ wishlisted: boolean }>(`/api/wishlist/${productId}`, {
          method: 'POST',
        });
        setWishlistIds((prev) =>
          res.wishlisted ? Array.from(new Set([...prev, productId])) : prev.filter((id) => id !== productId)
        );
        if (supabaseUser) {
          if (res.wishlisted) {
            void supabase.from('wishlist_items').upsert(
              { user_id: supabaseUser.id, product_id: productId },
              { onConflict: 'user_id,product_id' }
            );
          } else {
            void supabase
              .from('wishlist_items')
              .delete()
              .eq('user_id', supabaseUser.id)
              .eq('product_id', productId);
          }
        }
        notify(res.wishlisted ? 'Saved to wishlist.' : 'Removed from wishlist.', 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to update wishlist.', 'error');
      }
    },
    [navigate, notify, supabaseUser, user]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        supabaseUser,
        seller,
        authLoading,
        authInitialized,
        setSession,
        syncSupabaseSession,
        refreshUser,
        logout,
        cart,
        savedForLater,
        addToCart,
        removeFromCart,
        saveForLater,
        moveSavedToCart,
        clearCart,
        wishlistIds,
        toggleWishlist,
        theme,
        toggleTheme,
        currentPath,
        navigate,
        toasts,
        notify,
        dismissToast,
        isOnline,
        pwaInstallable: !!deferredPrompt,
        pwaInstalled,
        isIOS,
        triggerPwaInstall,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
