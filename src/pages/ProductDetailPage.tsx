import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Flag,
  Heart,
  Lock,
  Music,
  Pause,
  Pencil,
  Play,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Video,
  Wand2,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { PHONE_COVER_SIZES } from '../lib/phoneCoverSizes';
import type { DownloadItem, Product, Review, StudioEligibility } from '../types';

export const ProductDetailPage: React.FC<{ slugOrId: string }> = ({ slugOrId }) => {
  const { user, addToCart, toggleWishlist, wishlistIds, navigate, notify } = useApp();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'included' | 'reviews'>('overview');
  const [samplePage, setSamplePage] = useState(1);

  // Audio Preview Player (30s MP3 / AAC Streaming)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(30);
  const [streamCodec, setStreamCodec] = useState<'mp3' | 'aac'>('mp3');

  // Review Form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Studio Eligibility & Purchased Download Match
  const [studioEligibility, setStudioEligibility] = useState<StudioEligibility | null>(null);
  const [purchasedOrderItemId, setPurchasedOrderItemId] = useState<number | null>(null);
  const [phoneBrandFilter, setPhoneBrandFilter] = useState<'All' | 'iPhone' | 'Samsung' | 'Android'>('All');
  const [selectedPhoneSizeId, setSelectedPhoneSizeId] = useState<string>(PHONE_COVER_SIZES[0].id);

  // Content Report Modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportEmail, setReportEmail] = useState(user?.email || '');
  const [reportDetails, setReportDetails] = useState('');

  const loadProduct = () => {
    setLoading(true);
    apiFetch<{ product: Product; reviews: Review[]; related: Product[] }>(`/api/products/${slugOrId}`)
      .then((res) => {
        setProduct(res.product);
        setReviews(res.reviews || []);
        setRelated(res.related || []);
        apiFetch<StudioEligibility>(`/api/studio/eligibility/${res.product.id}`)
          .then((elig) => setStudioEligibility(elig))
          .catch(() => setStudioEligibility(null));
      })
      .catch(() => {
        setProduct(null);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setIsPlaying(false);
    setAudioProgress(0);
    loadProduct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugOrId, user?.id]);

  useEffect(() => {
    if (!user || !product) {
      setPurchasedOrderItemId(null);
      return;
    }
    apiFetch<{ downloads: DownloadItem[] }>('/api/downloads')
      .then((res) => {
        const match = (res.downloads || []).find((d) => d.product_id === product.id);
        setPurchasedOrderItemId(match ? match.order_item_id : null);
      })
      .catch(() => setPurchasedOrderItemId(null));
  }, [user, product]);

  useEffect(() => {
    if (user?.email && !reportEmail) {
      setReportEmail(user.email);
    }
  }, [reportEmail, user?.email]);

  const toggleAudio = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          notify('Unable to start audio preview in this browser.', 'info');
        });
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    try {
      await apiFetch(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      notify('Review published! Thank you for sharing your feedback.', 'success');
      setReviewTitle('');
      setReviewComment('');
      loadProduct();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to post review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    try {
      const res = await apiFetch<{ message: string }>('/api/reports/content', {
        method: 'POST',
        body: JSON.stringify({
          productId: product.id,
          email: reportEmail,
          reportType: 'copyright',
          details: reportDetails,
        }),
      });
      notify(res.message, 'success');
      setReportOpen(false);
      setReportDetails('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit report.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-96 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Digital Product Not Found
        </h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-4 px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
        >
          Back to Marketplace
        </button>
      </div>
    );
  }

  const effectivePrice =
    product.discount_price !== null && product.discount_price < product.price
      ? product.discount_price
      : product.price;
  const isWishlisted = wishlistIds.includes(product.id);
  const isAudio = product.category_slug === 'music' || product.category_slug === 'audio';
  const isEbook =
    product.category_slug === 'ebooks' ||
    product.category_slug === 'business-resources' ||
    product.category_slug === 'documents';
  const isVideo = product.category_slug === 'videos';
  const isMobileCover = product.category_slug === 'mobile-cover-design';
  const filteredPhoneSizes =
    phoneBrandFilter === 'All'
      ? PHONE_COVER_SIZES
      : PHONE_COVER_SIZES.filter((s) => s.brand === phoneBrandFilter);
  const selectedPhoneSize =
    PHONE_COVER_SIZES.find((s) => s.id === selectedPhoneSizeId) || PHONE_COVER_SIZES[0];
  const studioTargetUrl = isMobileCover
    ? `/studio/product/${product.id}?w=${selectedPhoneSize.w}&h=${selectedPhoneSize.h}&device=${encodeURIComponent(selectedPhoneSize.label)}`
    : `/studio/product/${product.id}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <SeoHead
        title={`${product.title} — ATOZ Market`}
        description={product.description.slice(0, 155)}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.title,
          description: product.description,
          image: product.thumbnail_url,
          offers: {
            '@type': 'Offer',
            price: effectivePrice.toFixed(2),
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.rating,
            reviewCount: Math.max(1, product.review_count),
          },
        }}
      />

      {/* Breadcrumb */}
      <nav className="text-xs text-slate-500 dark:text-slate-400 mb-6 flex items-center gap-2">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#2B2BD6]">Home</button>
        <span>/</span>
        <button
          type="button"
          onClick={() => navigate(`/shop?category=${product.category_slug}`)}
          className="hover:text-[#2B2BD6]"
        >
          {product.category_name || product.category_slug}
        </button>
        <span>/</span>
        <span className="text-slate-900 dark:text-white font-medium truncate">{product.title}</span>
      </nav>

      {/* Main Split: Protected Preview Left + Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Protected Image Preview */}
          <div
            className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
            onContextMenu={(e) => e.preventDefault()}
          >
            <img
              src={product.thumbnail_url || '/assets/aistudio/Atoz_app_icon_1b4e4c10.png'}
              alt={product.title}
              onError={(e) => {
                e.currentTarget.src = '/assets/aistudio/Atoz_app_icon_1b4e4c10.png';
              }}
              className="protected-media w-full aspect-[4/3] object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute bottom-3 right-3 px-3 py-1 rounded-lg bg-slate-950/75 text-white text-[11px] font-medium flex items-center gap-1.5 pointer-events-none">
              <Lock className="w-3 h-3 text-[#00C6B8]" />
              Protected Preview · Original unlocked after checkout
            </div>
          </div>

          {/* Type-Specific Interactive Preview Widget */}
          {isAudio && (
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleAudio}
                    aria-label={isPlaying ? 'Pause audio preview' : 'Play 30-second audio preview'}
                    className="w-11 h-11 rounded-full bg-[#2B2BD6] text-white flex items-center justify-center hover:bg-[#2222B5] transition-colors shrink-0"
                  >
                    {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                  </button>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Music className="w-4 h-4 text-[#00C6B8]" />
                      30-Second Audio Streaming Preview
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Artist: {product.seller_name} · Master: {product.file_format}
                      {product.duration_seconds ? ` · Full Track ${Math.floor(product.duration_seconds / 60)}:${String(product.duration_seconds % 60).padStart(2, '0')}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {product.preview_aac_url && (
                    <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setAudioProgress(0);
                          setStreamCodec('mp3');
                        }}
                        className={`px-2 py-1 rounded-md transition-colors ${
                          streamCodec === 'mp3'
                            ? 'bg-[#2B2BD6] text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        MP3
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setAudioProgress(0);
                          setStreamCodec('aac');
                        }}
                        className={`px-2 py-1 rounded-md transition-colors ${
                          streamCodec === 'aac'
                            ? 'bg-[#2B2BD6] text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        AAC
                      </button>
                    </div>
                  )}
                  <span className="text-xs font-mono-tabular text-slate-500 tabular-nums">
                    {Math.floor(audioProgress)}s / {Math.min(30, Math.floor(audioDuration || 30))}s
                  </span>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={Math.min(30, audioDuration || 30)}
                step={0.1}
                value={audioProgress}
                aria-label="Audio preview progress"
                onChange={(e) => {
                  const val = Math.min(30, Number(e.target.value));
                  if (audioRef.current) audioRef.current.currentTime = val;
                  setAudioProgress(val);
                }}
                className="w-full accent-[#2B2BD6]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                <span>Stream: {streamCodec.toUpperCase()} (30s protected sample)</span>
                <span className="font-medium text-[#00C6B8]">
                  Paid download includes: Original {product.file_format} Master + MP3 320 kbps
                </span>
              </div>

              <audio
                key={`${product.id}-${streamCodec}`}
                ref={audioRef}
                src={
                  streamCodec === 'aac' && product.preview_aac_url
                    ? product.preview_aac_url
                    : product.preview_file_url || '/storage/previews/preview-cinematic-music-30s.mp3'
                }
                onTimeUpdate={() => {
                  const t = audioRef.current?.currentTime || 0;
                  if (t >= 30) {
                    if (audioRef.current) {
                      audioRef.current.pause();
                      audioRef.current.currentTime = 0;
                    }
                    setIsPlaying(false);
                    setAudioProgress(0);
                    return;
                  }
                  setAudioProgress(t);
                }}
                onLoadedMetadata={() => setAudioDuration(Math.min(30, audioRef.current?.duration || 30))}
                onEnded={() => setIsPlaying(false)}
                onError={() => setIsPlaying(false)}
              />
            </div>
          )}

          {isEbook && (
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <BookOpen className="w-4 h-4 text-[#2B2BD6] dark:text-[#00C6B8]" />
                  Interactive Sample Page ({samplePage} of 3)
                </div>
                <div className="flex gap-2">
                  {[1, 2, 3].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setSamplePage(p)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                        samplePage === p
                          ? 'bg-[#2B2BD6] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Page {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed protected-media">
                {samplePage === 1 && (
                  <>
                    <h4 className="font-display font-bold text-slate-900 dark:text-white mb-2">
                      Table of Contents & Executive Overview
                    </h4>
                    <p>
                      {product.description} Includes {product.page_count || 120} illustrated pages,
                      step-by-step frameworks, and ready-to-apply templates.
                    </p>
                  </>
                )}
                {samplePage === 2 && (
                  <>
                    <h4 className="font-display font-bold text-slate-900 dark:text-white mb-2">
                      Chapter 1 Excerpt: Positioning & Conversion Systems
                    </h4>
                    <p>
                      High-performing digital products solve a clear, measurable bottleneck. Every chapter
                      concludes with a practical checklist and benchmark scorecard.
                    </p>
                  </>
                )}
                {samplePage === 3 && (
                  <>
                    <h4 className="font-display font-bold text-slate-900 dark:text-white mb-2">
                      Included Worksheets & License Summary
                    </h4>
                    <p>
                      Full {product.file_format} package ({product.file_size_label}) is delivered instantly
                      with your {product.license_type} upon verified checkout.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {isVideo && (
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Video className="w-6 h-6 text-[#2B2BD6] dark:text-[#00C6B8]" />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    4K Master Spec Preview
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {product.resolution || '3840 × 2160'} · {product.duration_seconds || 45}s Modular Timelines · {product.file_format}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#00C6B8]">Ready for Instant Download</span>
            </div>
          )}

          {isMobileCover && (
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-5 h-5 text-[#2B2BD6] dark:text-[#00C6B8] shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Fits All Phone Cover Sizes (iPhone & Android)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Select any device model below to preview print-bleed sizing & open in ATOZ Design Studio.
                    </p>
                  </div>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-xs font-semibold">
                  {(['All', 'iPhone', 'Samsung', 'Android'] as const).map((brand) => (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => setPhoneBrandFilter(brand)}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        phoneBrandFilter === brand
                          ? 'bg-[#2B2BD6] text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {brand}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredPhoneSizes.map((size) => {
                  const active = size.id === selectedPhoneSize.id;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      onClick={() => setSelectedPhoneSizeId(size.id)}
                      className={`text-left p-3 rounded-xl border transition-all ${
                        active
                          ? 'border-[#2B2BD6] dark:border-[#00C6B8] bg-[#2B2BD6]/5 dark:bg-[#00C6B8]/10'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {size.label}
                        </span>
                        <span className="text-[10px] font-mono-tabular font-semibold text-[#2B2BD6] dark:text-[#00C6B8] shrink-0">
                          {size.w}×{size.h}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {size.mm} · {size.notes}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-600 dark:text-slate-300">
                  Active Target: <strong className="text-slate-900 dark:text-white">{selectedPhoneSize.label}</strong> ({selectedPhoneSize.w}×{selectedPhoneSize.h} px @ 300 DPI)
                </span>
                <span className="font-semibold text-[#00C6B8]">All sizes included with purchase</span>
              </div>
            </div>
          )}

          {/* Description, Specs & Reviews Tabs */}
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-3 mb-5 overflow-x-auto">
              {(
                [
                  { id: 'overview', label: 'Description & Features' },
                  { id: 'included', label: "What's Included & Specs" },
                  { id: 'reviews', label: `Reviews (${reviews.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`text-sm font-semibold pb-1 border-b-2 whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? 'border-[#2B2BD6] text-[#2B2BD6] dark:border-[#00C6B8] dark:text-[#00C6B8]'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'overview' && (
              <div className="space-y-5">
                <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                  {product.description}
                </p>
                {product.features.length > 0 && (
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-2.5">
                      Key Highlights
                    </h3>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {product.features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                          <CheckCircle2 className="w-4 h-4 text-[#00C6B8] shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {product.tags.length > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
                    Tags: {product.tags.join(' · ')}
                  </p>
                )}
              </div>
            )}

            {activeTab === 'included' && (
              <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <span className="text-xs text-slate-500 block">Format</span>
                    <strong className="text-slate-900 dark:text-white">{product.file_format}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <span className="text-xs text-slate-500 block">File Size</span>
                    <strong className="text-slate-900 dark:text-white">{product.file_size_label}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <span className="text-xs text-slate-500 block">Version</span>
                    <strong className="text-slate-900 dark:text-white">v{product.version}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <span className="text-xs text-slate-500 block">Resolution / Scope</span>
                    <strong className="text-slate-900 dark:text-white">{product.resolution || 'Digital Master'}</strong>
                  </div>
                </div>
                {product.whats_included.length > 0 && (
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white mb-2">Package Contents</h4>
                    <ul className="space-y-1.5 list-disc pl-5">
                      {product.whats_included.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {product.system_requirements && (
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white mb-1">Compatibility</h4>
                    <p>{product.system_requirements}</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="space-y-6">
                {reviews.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No customer reviews yet. Purchase and share the first verified review!
                  </p>
                ) : (
                  <div className="space-y-4">
                    {reviews.map((r) => (
                      <div key={r.id} className="pb-4 border-b border-slate-100 dark:border-slate-800 last:border-none">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900 dark:text-white">
                              {r.reviewer_name}
                            </span>
                            {r.verified_purchase === 1 && (
                              <span className="text-xs font-semibold text-[#00C6B8]">· Verified Purchase</span>
                            )}
                          </div>
                          <div className="flex items-center gap-0.5 text-[#F4B400]">
                            {Array.from({ length: r.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                            ))}
                          </div>
                        </div>
                        <p className="mt-1 font-semibold text-sm text-slate-800 dark:text-slate-200">{r.title}</p>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{r.comment}</p>
                      </div>
                    ))}
                  </div>
                )}

                {user ? (
                  <form onSubmit={handleSubmitReview} className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Write a Review
                    </h4>
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Rating:</label>
                      <select
                        value={reviewRating}
                        onChange={(e) => setReviewRating(Number(e.target.value))}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                      >
                        <option value={5}>5 Stars — Excellent</option>
                        <option value={4}>4 Stars — Very Good</option>
                        <option value={3}>3 Stars — Solid</option>
                        <option value={2}>2 Stars — Fair</option>
                        <option value={1}>1 Star — Needs Work</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      required
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Summary headline (e.g., Excellent quality and instant download)"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                    />
                    <textarea
                      required
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share how this digital product helped your project..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="px-5 py-2 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
                    >
                      {submittingReview ? 'Submitting...' : 'Post Review'}
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-500">
                    <button type="button" onClick={() => navigate('/login')} className="text-[#2B2BD6] font-semibold underline">
                      Sign in
                    </button>{' '}
                    to leave a product review.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Contiguous Purchase Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 sm:p-7 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-[#2B2BD6] dark:text-[#00C6B8]">
                {product.category_name || product.category_slug}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#F4B400] text-[#F4B400]" />
                {Number(product.rating || 5).toFixed(1)} ({product.review_count} reviews)
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white text-balance">
              {product.title}
            </h1>

            <div className="mt-3 flex items-baseline gap-3 tabular-nums">
              <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                ${effectivePrice.toFixed(2)}
              </span>
              {product.discount_price !== null && product.discount_price < product.price && (
                <span className="text-base text-slate-400 line-through">${product.price.toFixed(2)}</span>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-[#00C6B8]" />
              Instant Digital Download
            </div>
            <div className="flex justify-between">
              <span>Format & Size</span>
              <span className="font-medium text-slate-900 dark:text-white">{product.file_format} · {product.file_size_label}</span>
            </div>
            <div className="flex justify-between">
              <span>License</span>
              <span className="font-medium text-slate-900 dark:text-white">{product.license_type}</span>
            </div>
            {(product.editable_in_studio === 1 || studioEligibility?.editable) && (
              <div className="flex justify-between items-center pt-1 border-t border-slate-200 dark:border-slate-800">
                <span className="text-[#2B2BD6] dark:text-[#00C6B8] font-bold flex items-center gap-1">
                  <Wand2 className="w-3.5 h-3.5" />
                  ATOZ Design Studio
                </span>
                <span className="font-semibold text-[#00C6B8]">Editable Included</span>
              </div>
            )}
          </div>

          {studioEligibility?.purchased && studioEligibility?.editable && (
            <div className="p-4 rounded-xl bg-[#00C6B8]/10 border border-[#00C6B8]/30 space-y-2.5">
              <p className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#00C6B8]" />
                Unlocked in Your Library · Ready to Customize
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => navigate(studioTargetUrl)}
                  className="py-2.5 px-3 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Customize Design
                </button>
                <button
                  type="button"
                  onClick={() => navigate(studioTargetUrl)}
                  className="py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Image
                </button>
                <button
                  type="button"
                  onClick={() => navigate(studioTargetUrl)}
                  className="py-2.5 px-3 rounded-xl border border-[#2B2BD6]/40 text-[#2B2BD6] dark:text-[#00C6B8] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Open in Design Studio
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!purchasedOrderItemId) {
                      navigate('/account/downloads');
                      return;
                    }
                    try {
                      const dlRes = await apiFetch<{ downloadUrl: string }>(
                        `/api/downloads/request-token/${purchasedOrderItemId}`,
                        { method: 'POST', body: JSON.stringify({ format: 'master' }) }
                      );
                      const a = document.createElement('a');
                      a.href = dlRes.downloadUrl;
                      a.download = '';
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      notify('Secure download started.', 'success');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Unable to start download.', 'error');
                    }
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#00C6B8] hover:bg-[#00b0a3] text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Now
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                addToCart(product);
                navigate('/checkout');
              }}
              className="w-full py-3.5 px-5 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-bold transition-colors"
            >
              Buy Now — Instant Access
            </button>
            <button
              type="button"
              onClick={() => addToCart(product)}
              className="w-full py-3 px-5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              Add to Cart
            </button>
            <button
              type="button"
              onClick={() => void toggleWishlist(product.id)}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#2B2BD6] text-[#2B2BD6]' : ''}`} />
              {isWishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}
            </button>
          </div>

          {/* Seller Card */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div
              onClick={() => product.seller_slug && navigate(`/seller/${product.seller_slug}`)}
              className="flex items-center gap-3 cursor-pointer min-w-0"
            >
              <img
                src={product.seller_avatar || '/assets/aistudio/Atoz_app_icon_1b4e4c10.png'}
                alt={product.seller_name || 'Seller'}
                onError={(e) => {
                  e.currentTarget.src = '/assets/aistudio/Atoz_app_icon_1b4e4c10.png';
                }}
                className="w-10 h-10 rounded-xl object-cover bg-slate-200 shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {product.seller_name || 'ATOZ Creator'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  ★ {Number(product.seller_rating || 5).toFixed(1)} · View Creator Store
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="text-xs text-slate-400 hover:text-red-500 inline-flex items-center gap-1 shrink-0"
            >
              <Flag className="w-3.5 h-3.5" />
              Report
            </button>
          </div>
        </aside>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mb-6">
            Related Digital Products
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* DMCA / Content Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#2B2BD6]" />
              Report Copyright / DMCA Concern
            </h3>
            <form onSubmit={handleReportSubmit} className="mt-4 space-y-3">
              <input
                type="email"
                required
                value={reportEmail}
                onChange={(e) => setReportEmail(e.target.value)}
                placeholder="Your email address"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
              <textarea
                required
                rows={4}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Provide details and proof of ownership or policy violation..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
