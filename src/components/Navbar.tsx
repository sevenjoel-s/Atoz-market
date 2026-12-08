import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import {
  Heart,
  Menu,
  Moon,
  Search,
  ShoppingBag,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface Suggestion {
  id: number;
  title: string;
  slug: string;
  category_slug: string;
  price: number;
  discount_price: number | null;
  file_format: string;
}

export const Navbar: React.FC = () => {
  const {
    user,
    cart,
    wishlistIds,
    theme,
    toggleTheme,
    currentPath,
    navigate,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [currentPath]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{ suggestions: Suggestion[] }>(
          `/api/products/suggest?q=${encodeURIComponent(searchQuery.trim())}`
        );
        setSuggestions(res.suggestions || []);
      } catch {
        setSuggestions([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    navigate(searchQuery.trim() ? `/shop?q=${encodeURIComponent(searchQuery.trim())}` : '/shop');
  };

  const navItems = [
    { label: 'Marketplace', path: '/shop' },
    { label: 'Categories', path: '/categories' },
    { label: 'Sell', path: '/sell' },
    { label: 'Download App', path: '/download' },
    { label: 'About', path: '/about' },
  ];

  const isActive = (p: string) => currentPath.split('?')[0] === p;

  return (
    <div className="sticky top-0 z-40">
      {!bannerDismissed && (
        <div className="bg-[#2B2BD6] text-white text-xs py-1.5 px-4 flex items-center justify-center gap-3">
          <p className="truncate font-medium">
            Save 10% with <strong className="text-[#F4B400]">WELCOME10</strong> or 20% off $15+ with{' '}
            <strong className="text-[#00C6B8]">DIGIAZ20</strong> · Instant Digital Delivery
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="text-white/80 hover:text-white shrink-0 p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-white/95 dark:bg-[#0B0F19]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2B2BD6] rounded-lg"
          >
            <img
              src="/assets/aistudio/Atoz_app_icon_1b4e4c10.png"
              alt="ATOZ Market"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              ATOZ <span className="text-[#2B2BD6] dark:text-[#00C6B8]">Market</span>
            </span>
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive(item.path)
                    ? 'border-[#2B2BD6] text-[#2B2BD6] dark:border-[#00C6B8] dark:text-[#00C6B8] font-semibold'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact utility controls + 1 primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search marketplace"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 text-[#F4B400]" /> : <Moon className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('/wishlist')}
              aria-label="Wishlist"
              className="hidden sm:inline-flex relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Heart className="w-5 h-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#00C6B8] text-[10px] font-bold text-slate-950 flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/cart')}
              aria-label="Shopping Cart"
              className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ShoppingBag className="w-5 h-5" />
              {cart.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#F4B400] text-[10px] font-bold text-slate-950 flex items-center justify-center tabular-nums">
                  {cart.length}
                </span>
              )}
            </button>

            <div className="hidden md:block">
              <PWAInstallButton compact />
            </div>

            {user ? (
              <button
                type="button"
                onClick={() => navigate('/account')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2B2BD6] hover:bg-[#2323B5] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <UserIcon className="w-4 h-4" />
                <span className="max-w-[110px] truncate">{user.full_name.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2B2BD6] hover:bg-[#2323B5] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Live Search Expandable Bar */}
        {searchOpen && (
          <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3">
            <form onSubmit={submitSearch} className="max-w-3xl mx-auto relative">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search eBooks, music, 4K videos, templates, PDF, WAV..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2B2BD6]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold hover:bg-[#2323B5] whitespace-nowrap shrink-0"
                >
                  Search
                </button>
              </div>
              {suggestions.length > 0 && (
                <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {suggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        navigate(`/product/${s.slug}`);
                      }}
                      className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-sm"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {s.title}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {s.file_format} · ${(s.discount_price ?? s.price).toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </form>
          </div>
        )}

        {/* Mobile Drawer Menu */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F19] px-4 py-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive(item.path)
                    ? 'bg-[#2B2BD6]/10 text-[#2B2BD6] dark:bg-[#00C6B8]/10 dark:text-[#00C6B8]'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => navigate('/wishlist')}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Wishlist ({wishlistIds.length})
              </button>
              <button
                type="button"
                onClick={() => navigate('/blog')}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Blog & Guides
              </button>
            </div>
          </div>
        )}
      </header>
    </div>
  );
};
