import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  DollarSign,
  Download,
  Package,
  ShoppingBag,
  Store,
  Upload,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch, getAuthToken } from '../lib/api';
import { supabase, uploadUserFileToStorage } from '../lib/supabaseClient';
import type { Category, Product, SellerProfile } from '../types';

export const BecomeSellerPage: React.FC = () => {
  const { user, seller, refreshUser, navigate, notify } = useApp();
  const [storeName, setStoreName] = useState('');
  const [description, setDescription] = useState('');
  const [country, setCountry] = useState('United States');
  const [payoutEmail, setPayoutEmail] = useState(user?.email || '');
  const [payoutMethod, setPayoutMethod] = useState('PayPal');
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user && !payoutEmail) setPayoutEmail(user.email);
  }, [user, payoutEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/seller/register', {
        method: 'POST',
        body: JSON.stringify({
          storeName,
          description,
          country,
          payoutEmail,
          payoutMethod,
          agreed,
        }),
      });
      await refreshUser();
      notify(res.message, 'success');
      navigate('/seller-dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Seller registration failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (seller) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <Store className="w-12 h-12 text-[#2B2BD6] dark:text-[#00C6B8] mx-auto mb-3" />
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          Your Creator Store: {seller.store_name}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Current Status: <strong className="uppercase">{seller.status}</strong>
        </p>
        <button
          type="button"
          onClick={() => navigate('/seller-dashboard')}
          className="mt-5 px-6 py-3 rounded-xl bg-[#2B2BD6] text-white text-sm font-bold"
        >
          Open Seller Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <SeoHead
        title="Become a Seller — Sell Digital Products on ATOZ Market"
        description="Launch your digital storefront on ATOZ Market and earn 80% revenue share on eBooks, music, videos, images, and templates."
      />
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-7 sm:p-10">
        <p className="text-xs font-bold text-[#2B2BD6] dark:text-[#00C6B8] uppercase tracking-wider mb-2">
          ATOZ Creator Program · 80% Creator Revenue Share
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Become a Seller on ATOZ Market
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Sell your original eBooks, music, 4K videos, photography, templates, graphics, and presets globally with automated digital delivery.
        </p>

        {!user ? (
          <div className="mt-6 p-5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Sign in or create a free customer account first to link your creator store.
            </p>
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-xs font-bold whitespace-nowrap shrink-0"
            >
              Create Account
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="e.g. Studio Horizon"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Country
                </label>
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Store Description
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the digital products you create..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Payout Method
                </label>
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  <option value="PayPal">PayPal</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Payout Email / Account
                </label>
                <input
                  type="email"
                  required
                  value={payoutEmail}
                  onChange={(e) => setPayoutEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 pt-1">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 accent-[#2B2BD6]"
              />
              <span>
                I confirm that all digital products I upload are my original work or properly licensed for commercial resale, and I agree to the{' '}
                <button type="button" onClick={() => navigate('/legal/seller-agreement')} className="text-[#2B2BD6] underline">
                  ATOZ Seller Agreement
                </button>.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-sm font-bold disabled:opacity-60"
            >
              {submitting ? 'Submitting Application...' : 'Submit Seller Application'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

interface SellerDashboardData {
  seller: SellerProfile;
  products: Product[];
  orders: Array<{
    order_number: string;
    customer_name: string;
    created_at: string;
    payment_status: string;
    title: string;
    price: number;
    seller_earning: number;
  }>;
  payouts: Array<{
    id: number;
    amount: number;
    method: string;
    destination: string;
    status: string;
    created_at: string;
  }>;
  metrics: {
    totalSales: number;
    ordersCount: number;
    grossRevenue: number;
    netEarnings: number;
    availableBalance: number;
    downloadsTotal: number;
  };
}

export const SellerDashboardPage: React.FC = () => {
  const { user, navigate, notify } = useApp();
  const [data, setData] = useState<SellerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tab, setTab] = useState<'overview' | 'products' | 'upload' | 'orders' | 'earnings'>('overview');

  // Upload form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('ebooks');
  const [eventName, setEventName] = useState('Creator Launch Event');
  const [price, setPrice] = useState('14.99');
  const [discountPrice, setDiscountPrice] = useState('');
  const [license, setLicense] = useState('Commercial License');
  const [version, setVersion] = useState('1.0.0');
  const [tags, setTags] = useState('');
  const [features, setFeatures] = useState('');
  const [statusChoice, setStatusChoice] = useState<'pending' | 'draft'>('pending');
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [digitalFile, setDigitalFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  // Payout form
  const [payoutAmount, setPayoutAmount] = useState('');

  const loadDashboard = () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<SellerDashboardData>('/api/seller/dashboard')
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!digitalFile) {
      notify('Please select your digital product file to upload.', 'error');
      return;
    }

    setUploading(true);
    setUploadProgress(10);

    // Mirror seller files privately inside their own Supabase Storage folder (`${uid}/seller-...`)
    let sbThumbUrl = '';
    let sbAssetPath = '';
    try {
      const { data: sbAuth } = await supabase.auth.getUser();
      if (sbAuth?.user) {
        if (thumbnailFile) {
          const thumbUpload = await uploadUserFileToStorage('seller-thumbnails', thumbnailFile);
          sbThumbUrl = thumbUpload.signedUrl || thumbUpload.publicUrl;
        }
        const assetUpload = await uploadUserFileToStorage('seller-assets', digitalFile);
        sbAssetPath = assetUpload.path;

        const slug = `${title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 60)}-${Date.now()}`;
        await supabase.from('products').insert({
          user_id: sbAuth.user.id,
          title,
          slug,
          description,
          category_slug: category,
          event_name: eventName,
          price: Number(price) || 0,
          discount_price: discountPrice ? Number(discountPrice) : null,
          thumbnail_url: sbThumbUrl,
          storage_file_path: sbAssetPath,
          license_type: license,
          version,
          status: statusChoice,
        });
      }
    } catch {
      // Non-fatal if bucket policies/schema are not yet applied in Supabase
    }

    const fd = new FormData();
    fd.append('title', title);
    fd.append('description', description);
    fd.append('category', category);
    fd.append('eventName', eventName);
    fd.append('price', price);
    if (discountPrice) fd.append('discountPrice', discountPrice);
    fd.append('license', license);
    fd.append('version', version);
    fd.append('tags', tags);
    fd.append('features', features);
    fd.append('status', statusChoice);
    if (thumbnailFile) fd.append('thumbnail', thumbnailFile);
    fd.append('digitalFile', digitalFile);

    setUploadProgress(25);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/seller/products');
    const token = getAuthToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };
    xhr.onload = () => {
      setUploading(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        notify(
          statusChoice === 'draft'
            ? 'Product saved as draft.'
            : 'Product uploaded to cloud storage and submitted for admin review.',
          'success'
        );
        setTitle('');
        setDescription('');
        setDigitalFile(null);
        setThumbnailFile(null);
        setUploadProgress(0);
        setTab('products');
        loadDashboard();
      } else {
        try {
          const parsed = JSON.parse(xhr.responseText) as { error?: string };
          notify(parsed.error || 'Upload failed.', 'error');
        } catch {
          notify('Upload failed.', 'error');
        }
      }
    };
    xhr.onerror = () => {
      setUploading(false);
      notify('Network error during file upload.', 'error');
    };
    xhr.send(fd);
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/seller/payouts', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(payoutAmount) }),
      });
      notify(res.message, 'success');
      setPayoutAmount('');
      loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Payout request failed.', 'error');
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Sign in to access Seller Studio</h1>
        <button type="button" onClick={() => navigate('/login')} className="mt-4 px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold">
          Sign In
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-48 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">No Seller Store Found</h1>
        <button type="button" onClick={() => navigate('/sell')} className="mt-4 px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold">
          Apply to Become a Seller
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead title="Seller Dashboard — ATOZ Market" description="Manage your digital products, sales analytics, orders, and payouts." />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800 mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {data.seller.store_name}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Store Status: <strong className="text-[#2B2BD6] dark:text-[#00C6B8] uppercase">{data.seller.status}</strong> · {data.seller.payout_method} ({data.seller.payout_email})
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'products', label: 'Products' },
              { id: 'upload', label: '+ Upload Product' },
              { id: 'orders', label: 'Orders' },
              { id: 'earnings', label: 'Earnings & Payouts' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#2B2BD6] text-white'
                  : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
            <DollarSign className="w-5 h-5 text-[#00C6B8] mb-2" />
            <p className="text-xs text-slate-500">Verified Net Earnings (80%)</p>
            <p className="font-display text-2xl font-extrabold tabular-nums mt-1">
              ${data.metrics.netEarnings.toFixed(2)}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
            <ShoppingBag className="w-5 h-5 text-[#2B2BD6] mb-2" />
            <p className="text-xs text-slate-500">Total Sales</p>
            <p className="font-display text-2xl font-extrabold tabular-nums mt-1">
              {data.metrics.totalSales}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
            <Package className="w-5 h-5 text-[#F4B400] mb-2" />
            <p className="text-xs text-slate-500">Published / Total Products</p>
            <p className="font-display text-2xl font-extrabold tabular-nums mt-1">
              {data.products.length}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
            <Download className="w-5 h-5 text-[#00C6B8] mb-2" />
            <p className="text-xs text-slate-500">Customer Downloads</p>
            <p className="font-display text-2xl font-extrabold tabular-nums mt-1">
              {data.metrics.downloadsTotal}
            </p>
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold">Your Digital Products</h2>
            <button
              type="button"
              onClick={() => setTab('upload')}
              className="px-4 py-2 rounded-xl bg-[#2B2BD6] text-white text-xs font-bold"
            >
              + Upload Product
            </button>
          </div>
          {data.products.length === 0 ? (
            <p className="text-sm text-slate-500">No products uploaded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Title</th>
                    <th className="py-2 px-3">Format</th>
                    <th className="py-2 px-3">Price</th>
                    <th className="py-2 px-3">Sales</th>
                    <th className="py-2 pl-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 font-semibold">{p.title}</td>
                      <td className="py-3 px-3 text-xs">{p.file_format} · {p.file_size_label}</td>
                      <td className="py-3 px-3 tabular-nums">${(p.discount_price ?? p.price).toFixed(2)}</td>
                      <td className="py-3 px-3 tabular-nums">{p.sales_count}</td>
                      <td className="py-3 pl-3 text-xs font-semibold uppercase">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'upload' && (
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 max-w-3xl">
          <h2 className="font-display text-xl font-bold mb-2 flex items-center gap-2">
            <Upload className="w-5 h-5 text-[#2B2BD6] dark:text-[#00C6B8]" />
            Upload Digital Product
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            Supported: PDF, EPUB, JPG, PNG, SVG, WAV, FLAC, MP3, AAC, M4A, MP4, ZIP, PSD, AI, DOCX, PPTX, GLTF, XMP (max 100MB). Original files are stored in isolated private storage.
          </p>

          {data.seller.status !== 'approved' ? (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-sm text-amber-900 dark:text-amber-200">
              Your seller store status is currently <strong>{data.seller.status}</strong>. An administrator must approve your store before publishing files.
            </div>
          ) : (
            <form onSubmit={handleUpload} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Product Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Event / Collection</label>
                  <input
                    type="text"
                    list="seller-event-options"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="Creator Launch Event"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <datalist id="seller-event-options">
                    <option value="Creator Launch Event" />
                    <option value="Brand & Design Summit" />
                    <option value="Film, Music & Audio Showcase" />
                    <option value="Photography & 3D Expo" />
                    <option value="Business & Education Week" />
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Price (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.50"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Discount Price (Optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">License</label>
                  <select
                    value={license}
                    onChange={(e) => setLicense(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    <option value="Commercial License">Commercial License</option>
                    <option value="Personal License">Personal License</option>
                    <option value="Extended Commercial License">Extended Commercial License</option>
                    <option value="Royalty-Free License">Royalty-Free License</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Thumbnail Image (JPG/PNG)</label>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    onChange={(e) => setThumbnailFile(e.target.files?.[0] || null)}
                    className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-200 dark:file:bg-slate-800 file:font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    {category === 'music' || category === 'audio'
                      ? 'Master Audio File (WAV or FLAC Recommended) *'
                      : 'Main Digital File (Required)'}
                  </label>
                  <input
                    type="file"
                    required
                    accept={category === 'music' || category === 'audio' ? '.wav,.flac,.mp3,.aac,.m4a' : undefined}
                    onChange={(e) => setDigitalFile(e.target.files?.[0] || null)}
                    className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#2B2BD6] file:text-white file:font-semibold"
                  />
                  {(category === 'music' || category === 'audio') && (
                    <p className="mt-1.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                      Upload master: WAV or FLAC recommended — 30s MP3/AAC streaming preview & 320 kbps MP3 paid download are generated automatically.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="Tags (comma-separated: ebook, guide, marketing)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
                <input
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="Version (e.g. 1.0.0)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>

              <textarea
                rows={2}
                value={features}
                onChange={(e) => setFeatures(e.target.value)}
                placeholder="Key features (one per line)"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />

              {uploading && (
                <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-[#00C6B8] h-full transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  disabled={uploading}
                  onClick={() => setStatusChoice('pending')}
                  className="px-6 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-bold disabled:opacity-60"
                >
                  {uploading ? `Uploading ${uploadProgress}%...` : 'Submit for Review'}
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  onClick={() => setStatusChoice('draft')}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold"
                >
                  Save as Draft
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="font-display text-lg font-bold mb-4">Customer Orders</h2>
          {data.orders.length === 0 ? (
            <p className="text-sm text-slate-500">No sales recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Order</th>
                    <th className="py-2 px-3">Customer</th>
                    <th className="py-2 px-3">Product</th>
                    <th className="py-2 px-3">Earning (80%)</th>
                    <th className="py-2 pl-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.orders.map((o, idx) => (
                    <tr key={`${o.order_number}-${idx}`}>
                      <td className="py-2.5 pr-4 font-mono-tabular text-xs">{o.order_number}</td>
                      <td className="py-2.5 px-3 text-xs">{o.customer_name}</td>
                      <td className="py-2.5 px-3 text-xs">{o.title}</td>
                      <td className="py-2.5 px-3 font-bold tabular-nums">${o.seller_earning.toFixed(2)}</td>
                      <td className="py-2.5 pl-3 text-xs uppercase">{o.payment_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'earnings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleRequestPayout}
            className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold">Request Payout</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Available verified balance:{' '}
              <strong className="text-xl text-[#00C6B8] tabular-nums">
                ${data.metrics.availableBalance.toFixed(2)}
              </strong>
            </p>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              placeholder="Amount in USD"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm tabular-nums"
            />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-bold">
              Request Payout via {data.seller.payout_method}
            </button>
          </form>

          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="font-display text-lg font-bold mb-3">Payout History</h2>
            {data.payouts.length === 0 ? (
              <p className="text-sm text-slate-500">No payouts requested yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.payouts.map((p) => (
                  <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs">
                    <div>
                      <strong className="tabular-nums text-sm">${p.amount.toFixed(2)}</strong> via {p.method}
                      <span className="block text-slate-500">{p.created_at.slice(0, 10)}</span>
                    </div>
                    <span className="font-bold uppercase flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#00C6B8]" />
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
