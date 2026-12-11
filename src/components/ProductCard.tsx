import React, { useEffect, useRef, useState } from 'react';
import { Eye, FileText, Heart, Pause, Play, ShoppingCart, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Product } from '../types';

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onQuickView }) => {
  const { addToCart, toggleWishlist, wishlistIds, navigate } = useApp();
  const [imgError, setImgError] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isWishlisted = wishlistIds.includes(product.id);
  const isAudioTrack =
    (product.category_slug === 'music' || product.category_slug === 'audio') &&
    Boolean(product.preview_file_url);
  const effectivePrice =
    product.discount_price !== null && product.discount_price < product.price
      ? product.discount_price
      : product.price;
  const hasDiscount = product.discount_price !== null && product.discount_price < product.price;

  useEffect(() => {
    const onOtherAudioPlay = (evt: Event) => {
      const custom = evt as CustomEvent<{ productId: number }>;
      if (custom.detail?.productId !== product.id && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsPreviewPlaying(false);
      }
    };
    window.addEventListener('atoz-audio-play', onOtherAudioPlay);
    return () => {
      window.removeEventListener('atoz-audio-play', onOtherAudioPlay);
    };
  }, [product.id]);

  const toggleInlinePreview = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;
    if (isPreviewPlaying) {
      el.pause();
      setIsPreviewPlaying(false);
    } else {
      window.dispatchEvent(new CustomEvent('atoz-audio-play', { detail: { productId: product.id } }));
      if (el.currentTime >= 30) el.currentTime = 0;
      el.play()
        .then(() => setIsPreviewPlaying(true))
        .catch(() => setIsPreviewPlaying(false));
    }
  };

  return (
    <article
      className="group flex flex-col rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
    >
      {/* Thumbnail (65%+ visual focus) */}
      <div
        className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 cursor-pointer"
        onClick={() => navigate(`/product/${product.slug}`)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {!imgError && product.thumbnail_url ? (
          <img
            src={product.thumbnail_url}
            alt={product.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="protected-media w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#2B2BD6]/15 via-[#00C6B8]/10 to-slate-200 dark:to-slate-900 p-4 text-center">
            <FileText className="w-10 h-10 text-[#2B2BD6] dark:text-[#00C6B8] mb-2" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 line-clamp-2">
              {product.title}
            </span>
          </div>
        )}

        {/* Single subtle text tag max */}
        {(product.badge || product.is_demo === 1) && (
          <div className="absolute top-3 left-3 pointer-events-none">
            <span className="px-2.5 py-1 rounded-md bg-slate-950/75 backdrop-blur-sm text-[11px] font-semibold text-white">
              {product.badge || 'Featured'}
            </span>
          </div>
        )}

        {/* Quick 30s Audio Streaming Preview for Music & Audio cards */}
        {isAudioTrack && (
          <div className="absolute bottom-3 left-3">
            <button
              type="button"
              onClick={toggleInlinePreview}
              aria-label={isPreviewPlaying ? `Pause 30s preview of ${product.title}` : `Play 30s preview of ${product.title}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/85 hover:bg-[#2B2BD6] text-white text-xs font-semibold backdrop-blur-sm shadow-sm transition-colors"
            >
              {isPreviewPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPreviewPlaying ? 'Pause 30s' : 'Preview 30s'}
            </button>
            <audio
              ref={audioRef}
              preload="none"
              onTimeUpdate={() => {
                if (audioRef.current && audioRef.current.currentTime >= 30) {
                  audioRef.current.pause();
                  audioRef.current.currentTime = 0;
                  setIsPreviewPlaying(false);
                }
              }}
              onEnded={() => setIsPreviewPlaying(false)}
              onError={() => setIsPreviewPlaying(false)}
            >
              {product.preview_file_url && <source src={product.preview_file_url} type="audio/mpeg" />}
              {product.preview_aac_url && <source src={product.preview_aac_url} type="audio/mp4" />}
            </audio>
          </div>
        )}

        {/* Quick actions on image */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickView(product);
              }}
              aria-label={`Quick view ${product.title}`}
              className="w-8 h-8 rounded-lg bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 hover:text-[#2B2BD6] dark:hover:text-[#00C6B8] flex items-center justify-center shadow-sm transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void toggleWishlist(product.id);
            }}
            aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Add ${product.title} to wishlist`}
            className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-sm transition-colors ${
              isWishlisted
                ? 'bg-[#2B2BD6] text-white'
                : 'bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 hover:text-[#2B2BD6]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div>
          {/* Unboxed typographic metadata */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            <span className="font-medium text-[#2B2BD6] dark:text-[#00C6B8]">
              {product.category_name || product.category_slug}
            </span>
            <span aria-hidden="true">·</span>
            <span>{product.file_format}</span>
            {product.page_count ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{product.page_count} Pages</span>
              </>
            ) : (
              <>
                <span aria-hidden="true">·</span>
                <span>{product.file_size_label}</span>
              </>
            )}
          </div>
          {product.event_name && (
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {product.event_name}
            </p>
          )}

          <h3
            onClick={() => navigate(`/product/${product.slug}`)}
            className="mt-1.5 font-display text-base font-bold text-slate-900 dark:text-white line-clamp-1 cursor-pointer hover:text-[#2B2BD6] dark:hover:text-[#00C6B8] transition-colors"
          >
            {product.title}
          </h3>

          <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => product.seller_slug && navigate(`/seller/${product.seller_slug}`)}
              className="hover:text-slate-900 dark:hover:text-white truncate"
            >
              by {product.seller_name || 'ATOZ Creator'}
            </button>
            <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
              <Star className="w-3.5 h-3.5 fill-[#F4B400] text-[#F4B400]" />
              {Number(product.rating || 5).toFixed(1)} ({product.review_count || 0})
            </span>
          </div>
        </div>

        {/* Price + Action Row */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-lg font-extrabold text-slate-900 dark:text-white">
              ${effectivePrice.toFixed(2)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-slate-400 line-through">
                ${product.price.toFixed(2)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate(`/product/${product.slug}`)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              View
            </button>
            <button
              type="button"
              onClick={() => addToCart(product)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B2BD6] hover:bg-[#2222B0] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
