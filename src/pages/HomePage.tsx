import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Box,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Code2,
  FileText,
  Frame,
  GraduationCap,
  Headphones,
  Image as ImageIcon,
  LayoutTemplate,
  Monitor,
  Music,
  Palette,
  Presentation,
  Search,
  ShieldCheck,
  Shirt,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Star,
  Type,
  Video,
  X,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { BlogPost, Category, Product, SellerProfile } from '../types';

const CATEGORY_ICONS: Record<string, React.FC<{ className?: string }>> = {
  BookOpen,
  Image: ImageIcon,
  Music,
  Video,
  Palette,
  LayoutTemplate,
  FileText,
  Presentation,
  Type,
  Sparkles,
  Monitor,
  SlidersHorizontal,
  Headphones,
  GraduationCap,
  Code2,
  Box,
  Briefcase,
  BookMarked,
  Shirt,
  Smartphone,
  Frame,
};

interface HomePayload {
  featured: Product[];
  popular: Product[];
  newReleases: Product[];
  categories: Category[];
  sellers: SellerProfile[];
  blogPosts: BlogPost[];
}

export const HomePage: React.FC = () => {
  const { navigate, notify, addToCart } = useApp();
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'featured' | 'popular' | 'new'>('featured');
  const [heroSearch, setHeroSearch] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterName, setNewsletterName] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  useEffect(() => {
    let mounted = true;
    apiFetch<HomePayload>('/api/marketplace/home')
      .then((res) => {
        if (mounted) setData(res);
      })
      .catch(() => {
        if (mounted) notify('Unable to load marketplace catalog.', 'error');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [notify]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(heroSearch.trim() ? `/shop?q=${encodeURIComponent(heroSearch.trim())}` : '/shop');
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubscribing(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/newsletter/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail, fullName: newsletterName }),
      });
      notify(res.message, 'success');
      setNewsletterEmail('');
      setNewsletterName('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Subscription failed.', 'error');
    } finally {
      setSubscribing(false);
    }
  };

  const activeProducts =
    activeTab === 'featured'
      ? data?.featured || []
      : activeTab === 'popular'
      ? data?.popular || []
      : data?.newReleases || [];

  const faqs = [
    {
      q: 'How do instant digital downloads work on ATOZ Market?',
      a: 'Once your PayPal payment is verified, your order automatically generates expiring encrypted download links in your Customer Download Library.',
    },
    {
      q: 'Can I re-download my purchased products later?',
      a: 'Yes. Sign in anytime, open My Downloads in your account dashboard, and generate a fresh expiring download link whenever you need your files.',
    },
    {
      q: 'How can I become a creator or seller?',
      a: 'Click "Start Selling" to submit your store profile and payout details. Approved creators keep 80% of every verified sale.',
    },
    {
      q: 'Are original digital files protected before purchase?',
      a: 'Yes. Original source files are stored in isolated private storage on the server and are never exposed publicly until payment is confirmed.',
    },
  ];

  const testimonials = [
    {
      name: 'Claire Henderson',
      role: 'Creative Director',
      org: 'Northstar Studio',
      quote:
        'Switching our client pitch decks and social media kits to ATOZ Market cut our production turnaround from 3 days to under 4 hours.',
    },
    {
      name: 'David Okafor',
      role: 'Independent Filmmaker',
      org: 'Horizon Media Collective',
      quote:
        'Every WAV soundtrack pack comes with verified commercial clearance and instant download links right after PayPal checkout.',
    },
    {
      name: 'Hannah Takahashi',
      role: 'Founder & Author',
      org: 'GrowthLab Digital',
      quote:
        'Uploading our 120-page strategy eBooks took minutes, and automated delivery plus 80% payouts scaled our digital revenue immediately.',
    },
  ];

  return (
    <div>
      <SeoHead
        title="ATOZ Market — Discover. Download. Create. Digital Marketplace"
        description="Discover high-quality eBooks, music, videos, images, templates, graphics, and creative digital resources with instant secure delivery."
      />

      {/* 1. Storefront Hero */}
      <section className="relative overflow-hidden bg-white dark:bg-[#0B0F19] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs sm:text-sm font-semibold text-[#2B2BD6] dark:text-[#00C6B8] tracking-wide mb-3">
                ATOZ Market · Discover. Download. Create.
              </p>
              <h1 className="font-display font-extrabold text-slate-900 dark:text-white tracking-tight text-balance text-[clamp(2.15rem,4.2vw,3.5rem)] leading-[1.1]">
                Premium Digital Products for Your Creativity
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Discover high-quality eBooks, music, videos, images, templates, graphics, and digital resources created for creators, businesses, students, and professionals.
              </p>

              {/* Inline Search */}
              <form onSubmit={handleHeroSearch} className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-xl">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Search eBooks, music, templates, 4K videos..."
                    aria-label="Search digital products"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2B2BD6]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Products
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/sell')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-[#2B2BD6] dark:hover:border-[#00C6B8] transition-colors"
                >
                  Start Selling
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/download')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#2B2BD6] dark:text-[#00C6B8] hover:underline"
                >
                  Get ATOZ App
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex">
              <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 shadow-sm">
                <img
                  src="/assets/aistudio/brand_color_tem_81df09b8.webp"
                  alt="ATOZ Market Digital Templates & UI Showcase"
                  decoding="async"
                  className="protected-media w-full h-full min-h-[280px] object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent p-5 text-white">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#00C6B8]">Featured Showcase</p>
                      <p className="font-display text-base font-bold">
                        Verified Templates, Audio, eBooks & 3D
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/shop')}
                      className="px-3.5 py-2 rounded-lg bg-[#F4B400] text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 hover:bg-[#eab308]"
                    >
                      Browse All
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column Value Strip below hero split */}
          <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">18</p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Digital Product Categories</p>
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold text-[#2B2BD6] dark:text-[#00C6B8] tabular-nums">80%</p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Revenue Kept by Creators</p>
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">Instant</p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Expiring Encrypted Download Links</p>
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">PayPal</p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Verified Digital Checkout</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured / Popular / New Releases Collection */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Curated Digital Marketplace
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Hand-picked demonstration & creator releases ready for instant download.
            </p>
          </div>

          {/* Segmented Filter Tabs */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 self-start">
            {(
              [
                { id: 'featured', label: 'Featured' },
                { id: 'popular', label: 'Best Sellers' },
                { id: 'new', label: 'New Releases' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onQuickView={(p) => setQuickViewProduct(p)}
              />
            ))}
          </div>
        )}

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white hover:border-[#2B2BD6] dark:hover:border-[#00C6B8] transition-colors"
          >
            View All Digital Products
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 3. Promotional Offer Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="rounded-2xl bg-[#2B2BD6] text-white p-8 sm:p-10 lg:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#F4B400] mb-2">
              Limited Time Marketplace Offer
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-balance">
              Upgrade Your Creativity — Save up to 40% on premium digital resources.
            </h2>
            <p className="mt-2 text-sm sm:text-base text-white/85">
              Apply code <strong>WELCOME10</strong> for 10% off or <strong>DIGIAZ20</strong> for 20% off orders $15+.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3.5 rounded-xl bg-[#F4B400] hover:bg-[#e5a800] text-slate-950 text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
          >
            Shop Now
          </button>
        </div>
      </section>

      {/* 4. Browse 18 Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Browse by Category
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Explore all {(data?.categories || []).length || 20} digital asset verticals across publishing, audio, apparel, design, and software.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/categories')}
            className="text-sm font-semibold text-[#2B2BD6] dark:text-[#00C6B8] hover:underline whitespace-nowrap"
          >
            All Categories
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {(data?.categories || []).map((cat) => {
            const IconComp = CATEGORY_ICONS[cat.icon] || Sparkles;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/shop?category=${cat.slug}`)}
                className="group text-left p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-[#2B2BD6] dark:hover:border-[#00C6B8] transition-all duration-200 hover:-translate-y-0.5"
              >
                <IconComp className="w-5 h-5 text-[#2B2BD6] dark:text-[#00C6B8] mb-2.5" />
                <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                  {cat.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  {cat.product_count} {cat.product_count === 1 ? 'item' : 'items'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Featured Creators & Verified Testimonials */}
      <section className="bg-white dark:bg-[#111827]/60 border-y border-slate-200 dark:border-slate-800 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          {/* Creators */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  Featured Creators
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Independent studios and authors publishing verified digital downloads.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/sell')}
                className="text-sm font-semibold text-[#2B2BD6] dark:text-[#00C6B8] hover:underline whitespace-nowrap"
              >
                Become a Seller
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {(data?.sellers || []).map((s) => (
                <div
                  key={s.id}
                  onClick={() => navigate(`/seller/${s.slug}`)}
                  className="cursor-pointer rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 hover:border-[#2B2BD6] dark:hover:border-[#00C6B8] transition-colors"
                >
                  <div className="flex items-center gap-3.5">
                    <img
                      src={s.profile_image || '/assets/aistudio/Atoz_app_icon_1b4e4c10.png'}
                      alt={s.store_name}
                      loading="lazy"
                      decoding="async"
                      className="w-12 h-12 rounded-xl object-cover bg-slate-200"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-slate-900 dark:text-white truncate">
                        {s.store_name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        ★ {Number(s.rating || 5).toFixed(1)} · {s.followers_count} followers · {s.product_count ?? 0} products
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                    {s.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Testimonials */}
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mb-6">
              Trusted by Creators & Teams
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {testimonials.map((t) => (
                <blockquote
                  key={t.name}
                  className="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center gap-0.5 text-[#F4B400]">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    “{t.quote}”
                  </p>
                  <footer className="text-xs text-slate-500 dark:text-slate-400">
                    <strong className="text-slate-900 dark:text-white block">{t.name}</strong>
                    {t.role} · {t.org}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ & Newsletter */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7">
          <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mb-5">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {faqs.map((item, idx) => (
              <div
                key={item.q}
                className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-bold text-slate-900 dark:text-white"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 sm:p-8">
            <ShieldCheck className="w-7 h-7 text-[#00C6B8] mb-3" />
            <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
              Creator Releases & Discounts
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Get weekly curated releases, free templates, and subscriber-only coupon codes. Unsubscribe anytime.
            </p>
            <form onSubmit={handleNewsletter} className="mt-5 space-y-3">
              <input
                type="text"
                value={newsletterName}
                onChange={(e) => setNewsletterName(e.target.value)}
                placeholder="Your name"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={subscribing}
                className="w-full py-2.5 px-4 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {subscribing ? 'Subscribing...' : 'Join Newsletter'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Quick View Modal */}
      {quickViewProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white truncate">
                {quickViewProduct.title}
              </h3>
              <button
                type="button"
                onClick={() => setQuickViewProduct(null)}
                aria-label="Close quick view"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <img
                src={quickViewProduct.thumbnail_url}
                alt={quickViewProduct.title}
                className="protected-media w-full aspect-[4/3] object-cover rounded-xl bg-slate-100"
                referrerPolicy="no-referrer"
              />
              <div className="flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#2B2BD6] dark:text-[#00C6B8]">
                    {quickViewProduct.category_name || quickViewProduct.category_slug} · {quickViewProduct.file_format}
                  </p>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 line-clamp-4">
                    {quickViewProduct.description}
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <CheckCircle2 className="w-4 h-4 text-[#00C6B8]" />
                    <span>Instant Digital Download · {quickViewProduct.license_type}</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                    ${(quickViewProduct.discount_price ?? quickViewProduct.price).toFixed(2)}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(quickViewProduct);
                        setQuickViewProduct(null);
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
                    >
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const slug = quickViewProduct.slug;
                        setQuickViewProduct(null);
                        navigate(`/product/${slug}`);
                      }}
                      className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold"
                    >
                      Details
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
