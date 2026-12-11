import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  Lock,
  ShoppingBag,
  Tag,
  Trash2,
  Wand2,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { supabase } from '../lib/supabaseClient';

declare global {
  interface Window {
    paypal?: {
      HostedButtons?: (opts: { hostedButtonId: string }) => {
        render: (selector: string) => Promise<void> | void;
      };
    };
  }
}

export const CartPage: React.FC = () => {
  const {
    cart,
    savedForLater,
    removeFromCart,
    saveForLater,
    moveSavedToCart,
    navigate,
    notify,
  } = useApp();

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);

  const subtotal = cart.reduce(
    (sum, item) => sum + (item.discount_price !== null && item.discount_price < item.price ? item.discount_price : item.price),
    0
  );

  const applyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      const res = await apiFetch<{
        coupon: { code: string; discountAmount: number };
      }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput.trim(), subtotal }),
      });
      setAppliedCoupon(res.coupon);
      notify(`Coupon ${res.coupon.code} applied (-$${res.coupon.discountAmount.toFixed(2)})`, 'success');
    } catch (err) {
      setAppliedCoupon(null);
      notify(err instanceof Error ? err.message : 'Invalid coupon code.', 'error');
    }
  };

  const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountAmount) : 0;
  const total = Math.max(0, subtotal - discount);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead
        title="Shopping Cart — ATOZ Market"
        description="Review your selected digital products and proceed to secure instant checkout."
      />

      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mb-8">
        Shopping Cart
      </h1>

      {cart.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-12 text-center">
          <ShoppingBag className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Your cart is empty
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Explore eBooks, music, 4K templates, photography, and digital tools.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-5 px-6 py-3 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => {
              const price =
                item.discount_price !== null && item.discount_price < item.price
                  ? item.discount_price
                  : item.price;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={item.thumbnail_url || '/assets/aistudio/Atoz_app_icon_1b4e4c10.png'}
                      alt={item.title}
                      onError={(e) => {
                        e.currentTarget.src = '/assets/aistudio/Atoz_app_icon_1b4e4c10.png';
                      }}
                      className="w-20 h-16 rounded-xl object-cover bg-slate-100 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/product/${item.slug}`)}
                        className="font-display font-bold text-slate-900 dark:text-white hover:text-[#2B2BD6] text-left truncate block max-w-xs sm:max-w-md"
                      >
                        {item.title}
                      </button>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        by {item.seller_name || 'ATOZ Creator'} · {item.file_format} · {item.file_size_label}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
                    <span className="font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                      ${price.toFixed(2)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveForLater(item)}
                        title="Save for later"
                        className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        title="Remove item"
                        className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="text-sm font-semibold text-[#2B2BD6] dark:text-[#00C6B8] hover:underline"
            >
              ← Continue Shopping
            </button>
          </div>

          {/* Summary Card */}
          <aside className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Order Summary
            </h2>

            <form onSubmit={applyCoupon} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon (e.g. WELCOME10)"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm uppercase"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Apply
              </button>
            </form>

            <div className="space-y-2 text-sm border-t border-slate-200 dark:border-slate-800 pt-4 tabular-nums">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#00C6B8] font-semibold">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span>-${discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Digital Delivery</span>
                <span className="text-[#00C6B8] font-semibold">Instant · Free</span>
              </div>
              <div className="flex justify-between text-lg font-extrabold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-800">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate(
                  appliedCoupon
                    ? `/checkout?coupon=${encodeURIComponent(appliedCoupon.code)}`
                    : '/checkout'
                )
              }
              className="w-full py-3.5 px-5 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>
          </aside>
        </div>
      )}

      {/* Saved for later */}
      {savedForLater.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
            Saved for Later ({savedForLater.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedForLater.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    ${(item.discount_price ?? item.price).toFixed(2)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => moveSavedToCart(item)}
                  className="px-3 py-1.5 rounded-lg bg-[#2B2BD6] text-white text-xs font-semibold shrink-0"
                >
                  Move to Cart
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export const CheckoutPage: React.FC = () => {
  const { user, cart, clearCart, currentPath, navigate, notify } = useApp();
  const urlParams = new URLSearchParams(currentPath.split('?')[1] || '');
  const initialCoupon = urlParams.get('coupon') || '';

  const [customerName, setCustomerName] = useState(user?.full_name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [couponCode, setCouponCode] = useState(initialCoupon);
  const [createdOrder, setCreatedOrder] = useState<{
    id: number;
    orderNumber: string;
    subtotal: number;
    discountAmount: number;
    totalAmount: number;
    paypalUrl: string;
    paypalHostedButtonId: string;
  } | null>(null);
  const [transactionRef, setTransactionRef] = useState('');
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [completedDownloads, setCompletedDownloads] = useState<
    Array<{
      productId: number;
      title: string;
      categorySlug?: string;
      fileFormat?: string;
      editableInStudio?: boolean;
      downloadToken: string;
    }> | null
  >(null);

  const paypalContainerRef = useRef<HTMLDivElement | null>(null);
  const paypalRenderedRef = useRef(false);
  const [paypalSdkStatus, setPaypalSdkStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    if (user) {
      if (!customerName) setCustomerName(user.full_name);
      if (!customerEmail) setCustomerEmail(user.email);
    }
  }, [user, customerEmail, customerName]);

  // Render PayPal Hosted Buttons (#paypal-container-ERGCM7QQCC36W) when order is ready or checkout mounts
  useEffect(() => {
    if (completedDownloads) return;
    paypalRenderedRef.current = false;
    setPaypalSdkStatus(window.paypal?.HostedButtons ? 'ready' : 'loading');
    const buttonId = createdOrder?.paypalHostedButtonId || 'ERGCM7QQCC36W';
    const containerId = `paypal-container-${buttonId}`;

    const renderPayPal = () => {
      const container = document.getElementById(containerId);
      if (!container || paypalRenderedRef.current) return false;
      if (window.paypal?.HostedButtons) {
        paypalRenderedRef.current = true;
        container.innerHTML = '';
        try {
          Promise.resolve(
            window.paypal
              .HostedButtons({
                hostedButtonId: buttonId,
              })
              .render(`#${containerId}`)
          )
            .then(() => setPaypalSdkStatus('ready'))
            .catch(() => setPaypalSdkStatus('unavailable'));
        } catch {
          setPaypalSdkStatus('unavailable');
        }
        return true;
      }
      return false;
    };

    if (renderPayPal()) return;

    const pollTimer = setInterval(() => {
      if (renderPayPal()) {
        clearInterval(pollTimer);
        clearTimeout(timeoutTimer);
      }
    }, 300);

    const timeoutTimer = setTimeout(() => {
      clearInterval(pollTimer);
      if (!paypalRenderedRef.current) {
        setPaypalSdkStatus('unavailable');
      }
    }, 5000);

    return () => {
      clearInterval(pollTimer);
      clearTimeout(timeoutTimer);
    };
  }, [createdOrder, completedDownloads]);

  const subtotal = cart.reduce(
    (sum, item) => sum + (item.discount_price !== null && item.discount_price < item.price ? item.discount_price : item.price),
    0
  );

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('Please sign in or register first so your downloads are saved to your library.', 'info');
      navigate('/login');
      return;
    }
    setCreatingOrder(true);
    try {
      const res = await apiFetch<{
        order: {
          id: number;
          orderNumber: string;
          subtotal: number;
          discountAmount: number;
          totalAmount: number;
          paypalUrl: string;
          paypalHostedButtonId: string;
        };
      }>('/api/checkout/create-order', {
        method: 'POST',
        body: JSON.stringify({
          productIds: cart.map((p) => p.id),
          customerName,
          customerEmail,
          couponCode,
        }),
      });
      setCreatedOrder(res.order);
      notify(`Order ${res.order.orderNumber} initialized. Complete PayPal payment below.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create order.', 'error');
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleConfirmPayPal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdOrder) return;
    setConfirming(true);
    try {
      const res = await apiFetch<{
        orderNumber: string;
        downloads: Array<{
          productId: number;
          title: string;
          categorySlug?: string;
          fileFormat?: string;
          editableInStudio?: boolean;
          downloadToken: string;
        }>;
      }>('/api/checkout/confirm-paypal', {
        method: 'POST',
        body: JSON.stringify({
          orderId: createdOrder.id,
          transactionRef: transactionRef.trim(),
        }),
      });
      const cartSnapshot = [...cart];
      setCompletedDownloads(res.downloads || []);
      clearCart();
      notify('Payment verified! Your digital downloads are ready.', 'success');

      // Mirror order & items to Supabase for live dashboard counts (non-blocking)
      void (async () => {
        try {
          const { data: sbAuth } = await supabase.auth.getUser();
          if (!sbAuth?.user || !createdOrder) return;
          const { data: sbOrder } = await supabase
            .from('orders')
            .upsert(
              {
                user_id: sbAuth.user.id,
                order_number: res.orderNumber || createdOrder.orderNumber,
                customer_name: customerName,
                customer_email: customerEmail,
                subtotal: createdOrder.subtotal,
                discount_amount: createdOrder.discountAmount,
                coupon_code: couponCode || '',
                total_amount: createdOrder.totalAmount,
                payment_provider: 'paypal',
                payment_reference: transactionRef.trim(),
                payment_status: 'paid',
                order_status: 'completed',
              },
              { onConflict: 'order_number' }
            )
            .select('id')
            .single();

          if (sbOrder?.id && res.downloads?.length) {
            await supabase.from('order_items').insert(
              res.downloads.map((dl) => {
                const matched = cartSnapshot.find((p) => p.id === dl.productId);
                return {
                  order_id: sbOrder.id,
                  user_id: sbAuth.user.id,
                  product_id: dl.productId,
                  title: dl.title,
                  price: matched ? matched.discount_price ?? matched.price : 0,
                  file_format: dl.fileFormat || matched?.file_format || 'ZIP',
                };
              })
            );
          }
        } catch {
          // Non-fatal if Supabase SQL schema has not been executed yet
        }
      })();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification failed.', 'error');
    } finally {
      setConfirming(false);
    }
  };

  if (completedDownloads) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <SeoHead
          title="Payment Successful — ATOZ Market"
          description="Your digital products are unlocked and ready for instant download."
        />
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-5">
          <CheckCircle2 className="w-14 h-14 text-[#00C6B8] mx-auto" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Payment Successful!
            </h1>
            <p className="mt-1 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Your digital products are ready. Order <strong>{createdOrder?.orderNumber}</strong> has been unlocked.
            </p>
          </div>

          <div className="space-y-3 text-left pt-4 border-t border-slate-200 dark:border-slate-800">
            {completedDownloads.map((dl) => {
              const isAudioItem = dl.categorySlug === 'music' || dl.categorySlug === 'audio';
              return (
                <div
                  key={dl.productId}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {dl.title}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={`/api/downloads/file/${dl.downloadToken}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-xs font-bold whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      {isAudioItem ? `Master (${dl.fileFormat || 'WAV/FLAC'})` : 'Download Now'}
                    </a>
                    {isAudioItem && (
                      <a
                        href={`/api/downloads/file/${dl.downloadToken}?format=mp3_320`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold whitespace-nowrap"
                      >
                        <Download className="w-4 h-4" />
                        MP3 320 kbps
                      </a>
                    )}
                    {!isAudioItem && dl.editableInStudio !== false && (
                      <button
                        type="button"
                        onClick={() => navigate(`/studio/product/${dl.productId}`)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00C6B8] hover:bg-[#00b0a3] text-slate-950 text-xs font-extrabold whitespace-nowrap"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        Open in Design Studio
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/account/downloads')}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold"
            >
              Open My Download Library
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold"
            >
              Continue Exploring
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0 && !createdOrder) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          No items in checkout
        </h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-4 px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
        >
          Browse Marketplace
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead
        title="Secure Digital Checkout — ATOZ Market"
        description="Complete your digital product purchase securely via PayPal for instant download delivery."
      />

      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mb-2">
        Secure Digital Checkout
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400 mb-8 flex items-center gap-1.5">
        <Lock className="w-4 h-4 text-[#00C6B8]" />
        Digital-only checkout · No physical shipping required · Instant encrypted delivery
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Customer Info & PayPal Payment */}
        <div className="lg:col-span-7 space-y-6">
          {!user && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-bold text-sm text-amber-900 dark:text-amber-200">
                  Sign in required for Download Library access
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                  Create an account or sign in so your purchased digital files stay accessible anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="px-4 py-2 rounded-xl bg-[#2B2BD6] text-white text-xs font-bold whitespace-nowrap shrink-0"
              >
                Sign In / Register
              </button>
            </div>
          )}

          {/* Step 1: Customer Information */}
          <form
            onSubmit={handleCreateOrder}
            className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              1. Customer Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Email Address (for receipt & download link)
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Promo Code (Optional)
              </label>
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="WELCOME10 or DIGIAZ20"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm uppercase"
              />
            </div>

            {!createdOrder && (
              <button
                type="submit"
                disabled={creatingOrder || !user}
                className="w-full py-3 px-5 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-bold disabled:opacity-50"
              >
                {creatingOrder ? 'Preparing Order...' : 'Continue to PayPal Payment'}
              </button>
            )}
          </form>

          {/* Step 2: PayPal Payment Options */}
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#2B2BD6] dark:text-[#00C6B8]" />
                2. Pay Securely with PayPal
              </h2>
              {createdOrder && (
                <span className="text-xs font-mono-tabular font-semibold text-[#00C6B8]">
                  Order {createdOrder.orderNumber}
                </span>
              )}
            </div>

            {/* Official Stacked PayPal Hosted Buttons Container */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">
                Option A — PayPal Stacked Checkout Buttons
              </p>
              <div
                ref={paypalContainerRef}
                id={`paypal-container-${createdOrder?.paypalHostedButtonId || 'ERGCM7QQCC36W'}`}
                className="min-h-[54px]"
              />
              {paypalSdkStatus === 'loading' && (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Loading PayPal Hosted Buttons...
                </p>
              )}
              {paypalSdkStatus === 'unavailable' && (
                <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                  PayPal inline buttons could not load in this browser session (blocked by privacy extensions or offline preview). Use Option B below to pay directly via PayPal.
                </p>
              )}
            </div>

            {/* Single Direct PayPal Payment Button */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Option B — Single PayPal Payment Link
              </p>
              <a
                href={createdOrder?.paypalUrl || 'https://www.paypal.com/ncp/payment/ERGCM7QQCC36W'}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-5 rounded-xl bg-[#F4B400] hover:bg-[#e5a800] text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                Pay with PayPal
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>

            {/* Confirm PayPal Transaction Reference to unlock download tokens */}
            {createdOrder && (
              <form
                onSubmit={handleConfirmPayPal}
                className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
              >
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  After completing your PayPal payment for <strong>${createdOrder.totalAmount.toFixed(2)}</strong>, enter your PayPal Transaction ID / Receipt Reference below to unlock your encrypted instant download links:
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="Enter PayPal Transaction ID (e.g. 9AB12345CD678901E)"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-tabular"
                  />
                  <button
                    type="submit"
                    disabled={confirming}
                    className="px-5 py-2.5 rounded-xl bg-[#00C6B8] hover:bg-[#00b0a3] text-slate-950 text-sm font-extrabold whitespace-nowrap"
                  >
                    {confirming ? 'Verifying...' : 'Verify & Unlock Downloads'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Order Summary ({cart.length} {cart.length === 1 ? 'item' : 'items'})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {cart.map((item) => {
              const p =
                item.discount_price !== null && item.discount_price < item.price
                  ? item.discount_price
                  : item.price;
              return (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.file_format} · {item.license_type}</p>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                    ${p.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-sm tabular-nums">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Subtotal</span>
              <span>${(createdOrder?.subtotal ?? subtotal).toFixed(2)}</span>
            </div>
            {createdOrder && createdOrder.discountAmount > 0 && (
              <div className="flex justify-between text-[#00C6B8] font-semibold">
                <span>Coupon Discount</span>
                <span>-${createdOrder.discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-800">
              <span>Total (USD)</span>
              <span>${(createdOrder?.totalAmount ?? subtotal).toFixed(2)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
