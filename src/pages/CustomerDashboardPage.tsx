import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Heart,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Trash2,
  Upload,
  User as UserIcon,
  Wand2,
  X,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch, getAuthToken } from '../lib/api';
import {
  deleteUserStorageFile,
  getDashboardCountsFromSupabase,
  listUserStorageFiles,
  supabase,
  SUPABASE_STORAGE_BUCKET,
  uploadUserFileToStorage,
  upsertProfileToSupabase,
  type SupabaseDashboardCounts,
  type SupabaseStorageFolder,
  type SupabaseUserFileRecord,
} from '../lib/supabaseClient';
import type {
  AiProcessingRequest,
  DesignExport,
  DesignProject,
  DownloadItem,
  Order,
  StudioTemplate,
} from '../types';

export const CustomerDashboardPage: React.FC<{
  initialTab?: 'overview' | 'downloads' | 'studio' | 'files' | 'orders' | 'profile';
}> = ({ initialTab = 'overview' }) => {
  const { user, seller, logout, navigate, notify, refreshUser } = useApp();
  const [tab, setTab] = useState<'overview' | 'downloads' | 'studio' | 'files' | 'orders' | 'profile'>(initialTab);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [supabaseCounts, setSupabaseCounts] = useState<SupabaseDashboardCounts | null>(null);
  const [cloudFiles, setCloudFiles] = useState<SupabaseUserFileRecord[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<SupabaseStorageFolder>('attachments');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [studioData, setStudioData] = useState<{
    profile?: { ai_credits: number; studio_plan: string };
    purchasedTemplates: Array<{
      product_id: number;
      title: string;
      slug: string;
      thumbnail_url: string;
      file_format: string;
      order_number: string;
    }>;
    projects: DesignProject[];
    exports: DesignExport[];
    aiHistory: AiProcessingRequest[];
    templates: StudioTemplate[];
  } | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [refundOrder, setRefundOrder] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState('');

  // Profile fields
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [marketingConsent, setMarketingConsent] = useState(Boolean(user?.marketing_consent));
  const [newEmail, setNewEmail] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadStudio = () => {
    apiFetch<{
      profile?: { ai_credits: number; studio_plan: string };
      purchasedTemplates: Array<{
        product_id: number;
        title: string;
        slug: string;
        thumbnail_url: string;
        file_format: string;
        order_number: string;
      }>;
      projects: DesignProject[];
      exports: DesignExport[];
      aiHistory: AiProcessingRequest[];
      templates: StudioTemplate[];
    }>('/api/studio/my-studio')
      .then((res) => setStudioData(res))
      .catch(() => {});
  };

  const loadSupabaseDashboardData = async () => {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data?.user) return;
      const [counts, files] = await Promise.all([
        getDashboardCountsFromSupabase(data.user.id),
        listUserStorageFiles(),
      ]);
      setSupabaseCounts(counts);
      setCloudFiles(files);
    } catch {
      // ignore non-fatal Supabase query errors before schema migration
    }
  };

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name);
    setAvatarUrl(user.avatar_url || '');
    setMarketingConsent(Boolean(user.marketing_consent));
    apiFetch<{ downloads: DownloadItem[] }>('/api/downloads')
      .then((res) => setDownloads(res.downloads || []))
      .catch(() => {});
    apiFetch<{ orders: Order[] }>('/api/orders')
      .then((res) => setOrders(res.orders || []))
      .catch(() => {});
    loadStudio();
    void loadSupabaseDashboardData();
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Sign in to access your Account
        </h1>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="mt-4 px-6 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSecureDownload = async (orderItemId: number, format: 'master' | 'mp3_320' = 'master') => {
    try {
      const res = await apiFetch<{ downloadUrl: string; expiresInHours: number }>(
        `/api/downloads/request-token/${orderItemId}`,
        { method: 'POST', body: JSON.stringify({ format }) }
      );
      const a = document.createElement('a');
      a.href = res.downloadUrl;
      a.download = '';
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify(`Secure expiring link issued (valid ${res.expiresInHours}h). Download started.`, 'success');
      // refresh download count
      const fresh = await apiFetch<{ downloads: DownloadItem[] }>('/api/downloads');
      setDownloads(fresh.downloads || []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to start download.', 'error');
    }
  };

  const handleDownloadStudioExport = async (exp: DesignExport) => {
    try {
      const token = getAuthToken();
      const resp = await fetch(`/api/studio/exports/${exp.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Unable to download export.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${exp.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${exp.format === 'transparent-png' ? 'png' : exp.format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export download failed.', 'error');
    }
  };

  const handleResendVerification = async () => {
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: user.email }),
      });
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to resend verification.', 'error');
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, marketingConsent, avatarUrl }),
      });
      const { data } = await supabase.auth.getUser();
      if (data?.user) {
        await supabase.auth.updateUser({ data: { full_name: fullName, avatar_url: avatarUrl } });
        await upsertProfileToSupabase(data.user, {
          full_name: fullName,
          avatar_url: avatarUrl,
          marketing_consent: marketingConsent,
        });
      }
      await refreshUser();
      notify('Account settings updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadUserFileToStorage('avatars', file);
      const nextUrl = uploaded.signedUrl || uploaded.publicUrl;
      setAvatarUrl(nextUrl);
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, marketingConsent, avatarUrl: nextUrl }),
      });
      const { data } = await supabase.auth.getUser();
      if (data?.user) {
        await supabase.auth.updateUser({ data: { avatar_url: nextUrl } });
        await upsertProfileToSupabase(data.user, { full_name: fullName, avatar_url: nextUrl });
      }
      await refreshUser();
      await loadSupabaseDashboardData();
      notify('Profile avatar uploaded to your personal cloud folder.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Avatar upload failed.', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCloudFileUpload = async (file: File) => {
    setUploadingFile(true);
    try {
      await uploadUserFileToStorage(selectedFolder, file);
      await loadSupabaseDashboardData();
      notify(`Uploaded "${file.name}" to ${selectedFolder} folder.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cloud upload failed.', 'error');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDeleteCloudFile = async (filePath: string) => {
    try {
      await deleteUserStorageFile(filePath);
      await loadSupabaseDashboardData();
      notify('File removed from your storage folder.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.auth.updateUser({ email: newEmail.trim().toLowerCase() });
      if (error) throw error;
      notify(`Confirmation sent to ${newEmail}. Please confirm both emails if prompted.`, 'info');
      setNewEmail('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Email change request failed.', 'error');
    }
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrder) return;
    try {
      const res = await apiFetch<{ message: string }>(`/api/orders/${refundOrder.id}/refund-request`, {
        method: 'POST',
        body: JSON.stringify({ reason: refundReason }),
      });
      notify(res.message, 'success');
      setRefundOrder(null);
      setRefundReason('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Refund request failed.', 'error');
    }
  };

  const isAdmin = ['super_admin', 'admin', 'email_admin', 'support_staff'].includes(user.role);
  const purchasedProductsCount = Math.max(downloads.length, supabaseCounts?.downloadsCount ?? 0);
  const totalOrdersCount = Math.max(orders.length, supabaseCounts?.ordersCount ?? 0);
  const studioProjectsCount = Math.max(
    studioData?.projects.length ?? 0,
    supabaseCounts?.studioProjectsCount ?? 0
  );
  const uploadedFilesCount = supabaseCounts?.uploadedFilesCount ?? cloudFiles.length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead title="My Account & Downloads — ATOZ Market" description="Manage your digital purchases, expiring downloads, orders, and account settings." />

      {/* Email Verification Notice */}
      {!user.email_verified && (
        <div className="mb-6 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Mail className="w-5 h-5 text-amber-600 shrink-0" />
            <div className="text-sm text-amber-900 dark:text-amber-200">
              <strong>Verify your email ({user.email})</strong> to receive purchase receipts and password recovery.
            </div>
          </div>
          <button
            type="button"
            onClick={handleResendVerification}
            className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold whitespace-nowrap shrink-0"
          >
            Resend Verification Email
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 space-y-1">
          <div className="px-3 py-3 border-b border-slate-200 dark:border-slate-800 mb-2 flex items-center gap-3">
            {avatarUrl || user.avatar_url ? (
              <img
                src={avatarUrl || user.avatar_url}
                alt={user.full_name}
                className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#2B2BD6]/15 text-[#2B2BD6] dark:text-[#00C6B8] font-bold flex items-center justify-center shrink-0">
                {(user.full_name || user.email || 'U').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display font-bold text-slate-900 dark:text-white truncate">{user.full_name}</p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#00C6B8]">
                {user.email_verified ? 'Verified Account' : 'Unverified Email'}
              </p>
            </div>
          </div>

          {(
            [
              { id: 'overview', label: 'Dashboard', icon: UserIcon },
              { id: 'downloads', label: `My Downloads (${purchasedProductsCount})`, icon: Download },
              { id: 'studio', label: `My Design Studio (${studioProjectsCount})`, icon: Wand2 },
              { id: 'files', label: `My Cloud Files (${uploadedFilesCount})`, icon: FolderOpen },
              { id: 'orders', label: `Orders & Invoices (${totalOrdersCount})`, icon: ShoppingBag },
              { id: 'profile', label: 'Account Settings', icon: ShieldCheck },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                tab === item.id
                  ? 'bg-[#2B2BD6] text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => navigate('/wishlist')}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Heart className="w-4 h-4 shrink-0" />
            Wishlist
          </button>

          {seller && (
            <button
              type="button"
              onClick={() => navigate('/seller-dashboard')}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#2B2BD6] dark:text-[#00C6B8] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Store className="w-4 h-4 shrink-0" />
              Seller Studio
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#F4B400] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Admin Console
            </button>
          )}

          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            Logout
          </button>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
                  <p className="text-xs text-slate-500">Purchased Downloads</p>
                  <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                    {purchasedProductsCount}
                  </p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
                  <p className="text-xs text-slate-500">Total Orders</p>
                  <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                    {totalOrdersCount}
                  </p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
                  <p className="text-xs text-slate-500">Studio Designs</p>
                  <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                    {studioProjectsCount}
                  </p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
                  <p className="text-xs text-slate-500">Cloud Files ({SUPABASE_STORAGE_BUCKET})</p>
                  <p className="font-display text-2xl font-extrabold text-[#00C6B8] tabular-nums mt-1">
                    {uploadedFilesCount}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Recent Downloads Ready
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('downloads')}
                    className="text-xs font-semibold text-[#2B2BD6] dark:text-[#00C6B8]"
                  >
                    View All
                  </button>
                </div>
                {downloads.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No digital purchases yet. Visit the{' '}
                    <button type="button" onClick={() => navigate('/shop')} className="text-[#2B2BD6] underline">
                      marketplace
                    </button>{' '}
                    to get started.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {downloads.slice(0, 4).map((d) => (
                      <div
                        key={d.order_item_id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img src={d.thumbnail_url} alt={d.title} className="w-12 h-10 rounded-lg object-cover shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">{d.title}</p>
                            <p className="text-xs text-slate-500">
                              {d.file_format} · {d.file_size_label} · Order {d.order_number}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {(d.category_slug === 'music' || d.category_slug === 'audio') ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleSecureDownload(d.order_item_id, 'master')}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B2BD6] text-white text-xs font-bold"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Master ({d.file_format})
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSecureDownload(d.order_item_id, 'mp3_320')}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                              >
                                <Download className="w-3.5 h-3.5" />
                                MP3 320 kbps
                              </button>
                            </>
                          ) : (
                            <>
                              {d.editable_in_studio !== 0 && (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/studio/product/${d.product_id}`)}
                                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#00C6B8] text-slate-950 text-xs font-extrabold"
                                >
                                  <Wand2 className="w-3.5 h-3.5" />
                                  Customize Design
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleSecureDownload(d.order_item_id, 'master')}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-xs font-bold"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download Now
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'downloads' && (
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-4">
                My Download Library
              </h2>
              {downloads.length === 0 ? (
                <p className="text-sm text-slate-500">You have no verified digital downloads yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-4">Product</th>
                        <th className="py-2.5 px-3">Format</th>
                        <th className="py-2.5 px-3">Purchased</th>
                        <th className="py-2.5 px-3">Downloads</th>
                        <th className="py-2.5 pl-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {downloads.map((d) => (
                        <tr key={d.order_item_id}>
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                            {d.title}
                            <span className="block text-xs font-normal text-slate-500">
                              v{d.version} · {d.order_number}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-xs">{d.file_format} ({d.file_size_label})</td>
                          <td className="py-3 px-3 text-xs tabular-nums">{d.purchased_at.slice(0, 10)}</td>
                          <td className="py-3 px-3 text-xs tabular-nums">{d.times_downloaded}</td>
                          <td className="py-3 pl-3 text-right">
                            {(d.category_slug === 'music' || d.category_slug === 'audio') ? (
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleSecureDownload(d.order_item_id, 'master')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2B2BD6] text-white text-xs font-bold"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  {d.file_format} Master
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleSecureDownload(d.order_item_id, 'mp3_320')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  MP3 320k
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                {d.editable_in_studio !== 0 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => navigate(`/studio/product/${d.product_id}`)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00C6B8] text-slate-950 text-xs font-extrabold"
                                    >
                                      <Wand2 className="w-3.5 h-3.5" />
                                      Customize Design
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => navigate(`/studio/product/${d.product_id}`)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      Edit Image
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleSecureDownload(d.order_item_id, 'master')}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#2B2BD6] text-white text-xs font-bold"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Download Now
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'studio' && (
            <div className="space-y-6">
              {/* Studio Summary Banner */}
              <div className="rounded-2xl bg-gradient-to-r from-[#2B2BD6] to-[#1a1a9e] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#00C6B8]">
                    ATOZ DESIGN STUDIO · Create It. Customize It. Download It.
                  </p>
                  <h2 className="font-display text-2xl font-extrabold mt-1">My Design Studio</h2>
                  <p className="text-xs text-slate-200 mt-1">
                    AI Credits: <strong className="text-[#F4B400]">{studioData?.profile?.ai_credits ?? 10}</strong> · Plan:{' '}
                    <strong className="uppercase">{studioData?.profile?.studio_plan || 'free'}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="px-5 py-3 rounded-xl bg-[#00C6B8] hover:bg-[#00b0a3] text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Open Design Studio
                </button>
              </div>

              {/* Purchased Editable Products */}
              <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Purchased Designs Ready to Customize ({studioData?.purchasedTemplates.length || 0})
                </h3>
                {!studioData?.purchasedTemplates.length ? (
                  <p className="text-sm text-slate-500">
                    Purchase any artwork, template, graphic, or wallpaper to unlock instant customization.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {studioData.purchasedTemplates.map((pt) => (
                      <div
                        key={pt.product_id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-900"
                      >
                        <img src={pt.thumbnail_url} alt={pt.title} className="w-full h-32 object-cover" />
                        <div className="p-3.5 space-y-2">
                          <p className="font-bold text-sm truncate">{pt.title}</p>
                          <p className="text-xs text-slate-500">{pt.file_format} · {pt.order_number}</p>
                          <button
                            type="button"
                            onClick={() => navigate(`/studio/product/${pt.product_id}`)}
                            className="w-full py-2 rounded-lg bg-[#2B2BD6] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            Customize Design
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Saved & Recently Edited Projects */}
              <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Saved Projects &amp; Recently Edited ({studioData?.projects.length || 0})
                </h3>
                {!studioData?.projects.length ? (
                  <p className="text-sm text-slate-500">
                    No saved studio projects yet. Open any template or purchased design to save your work!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {studioData.projects.map((proj) => (
                      <div
                        key={proj.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-900 flex flex-col"
                      >
                        {proj.preview_image_url ? (
                          <img src={proj.preview_image_url} alt={proj.title} className="w-full h-36 object-cover bg-slate-950" />
                        ) : (
                          <div className="w-full h-36 bg-slate-800 flex items-center justify-center text-xs text-slate-400">
                            {proj.width}×{proj.height}
                          </div>
                        )}
                        <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-bold text-sm truncate">{proj.title}</p>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/studio/projects/${proj.id}`, {
                                    method: 'PUT',
                                    body: JSON.stringify({ isFavorite: !proj.is_favorite }),
                                  });
                                  loadStudio();
                                }}
                                title="Favorite"
                              >
                                <Star className={`w-4 h-4 ${proj.is_favorite ? 'fill-[#F4B400] text-[#F4B400]' : 'text-slate-400'}`} />
                              </button>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {proj.width}×{proj.height}px · {proj.edit_count} edits
                            </p>
                          </div>
                          <div className="flex gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => navigate(`/studio/project/${proj.id}`)}
                              className="flex-1 py-2 rounded-lg bg-[#2B2BD6] text-white text-xs font-bold"
                            >
                              Open in Studio
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/studio/projects/${proj.id}`, { method: 'DELETE' });
                                loadStudio();
                                notify('Project deleted.', 'info');
                              }}
                              className="p-2 rounded-lg border border-red-300 dark:border-red-900 text-red-500"
                              title="Delete project"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Downloaded Customized Designs */}
              <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Exported &amp; Downloaded Designs ({studioData?.exports.length || 0})
                </h3>
                {!studioData?.exports.length ? (
                  <p className="text-sm text-slate-500">Exported PNG, JPG, WEBP, PDF, or SVG files will appear here.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {studioData.exports.map((exp) => (
                      <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-sm">{exp.title}</p>
                          <p className="text-slate-500">
                            {exp.format.toUpperCase()} · {exp.width}×{exp.height}px · {Math.max(1, Math.round(exp.file_size_bytes / 1024))} KB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDownloadStudioExport(exp)}
                          className="px-3.5 py-2 rounded-lg bg-[#00C6B8] text-slate-950 font-extrabold inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* AI Editing History */}
              {studioData && studioData.aiHistory.length > 0 && (
                <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                  <h3 className="font-display text-base font-bold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#00C6B8]" />
                    Recent AI Editing Activity
                  </h3>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {studioData.aiHistory.slice(0, 10).map((log) => (
                      <div key={log.id} className="py-2 flex items-center justify-between gap-2">
                        <span>
                          <strong className="uppercase">{log.operation.replace('_', ' ')}</strong>
                          {log.prompt ? ` · ${log.prompt.slice(0, 60)}` : ''}
                        </span>
                        <span className={log.status === 'completed' ? 'text-[#00C6B8] font-bold' : 'text-red-400'}>
                          {log.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'files' && (
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    My Private Cloud Files ({cloudFiles.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Stored privately in bucket <code className="font-mono">{SUPABASE_STORAGE_BUCKET}</code> under your personal user folder.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedFolder}
                    onChange={(e) => setSelectedFolder(e.target.value as SupabaseStorageFolder)}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                  >
                    <option value="attachments">Attachments</option>
                    <option value="avatars">Avatars</option>
                    <option value="covers">Covers</option>
                    <option value="studio">Studio Assets</option>
                  </select>
                  <label className="cursor-pointer px-4 py-2 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-xs font-bold inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingFile ? 'Uploading...' : 'Upload File'}
                    <input
                      type="file"
                      disabled={uploadingFile}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleCloudFileUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              {cloudFiles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
                  No personal files uploaded yet. Upload avatars, covers, or attachments into your private folder above.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {cloudFiles.map((cf) => (
                    <div key={cf.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">{cf.file_name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          Folder: <span className="font-semibold">{cf.folder}</span> ·{' '}
                          {Math.max(1, Math.round((cf.file_size_bytes || 1024) / 1024))} KB
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {cf.public_url && (
                          <a
                            href={cf.public_url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#00C6B8] text-slate-950 text-xs font-bold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteCloudFile(cf.file_path)}
                          className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                          title="Delete file"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Orders & Printable Invoices
              </h2>
              {orders.length === 0 ? (
                <p className="text-sm text-slate-500">No orders placed yet.</p>
              ) : (
                <div className="space-y-3">
                  {orders.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-mono-tabular font-bold text-sm text-slate-900 dark:text-white">
                          {o.order_number} · ${o.total_amount.toFixed(2)}
                        </p>
                        <p className="text-xs text-slate-500">
                          Status: <strong>{o.payment_status}</strong> · Date: {o.created_at.slice(0, 10)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(o)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          View / Print Invoice
                        </button>
                        {o.payment_status === 'paid' && (
                          <button
                            type="button"
                            onClick={() => setRefundOrder(o)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                          >
                            Request Refund
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-6">
              <form
                onSubmit={handleProfileSave}
                className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Profile & Email Preferences
                </h2>

                <div className="flex items-center gap-4 py-1">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={fullName}
                      className="w-16 h-16 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-[#2B2BD6]/15 text-[#2B2BD6] dark:text-[#00C6B8] font-bold text-xl flex items-center justify-center">
                      {(fullName || user.email || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold">
                      <Camera className="w-3.5 h-3.5" />
                      {uploadingAvatar ? 'Uploading Avatar...' : 'Upload Profile Avatar'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingAvatar}
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleAvatarUpload(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Saved privately to your Supabase avatars folder.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => setMarketingConsent(e.target.checked)}
                    className="accent-[#2B2BD6]"
                  />
                  Subscribe to marketing offers and creator roundup emails
                </label>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold">
                  Save Changes
                </button>
              </form>

              <form
                onSubmit={handleChangeEmail}
                className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Change Email Address
                </h2>
                <p className="text-xs text-slate-500">
                  Current email: <strong>{user.email}</strong> ({user.email_verified ? 'Verified' : 'Unverified'})
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Enter new email address"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <button type="submit" className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold whitespace-nowrap">
                    Verify New Email
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Printable Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  ATOZ Market Invoice
                </h3>
                <p className="text-xs font-mono-tabular text-slate-500">INV-{invoiceOrder.order_number}</p>
              </div>
              <button type="button" onClick={() => setInvoiceOrder(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm space-y-2">
              <p><strong>Customer:</strong> {invoiceOrder.customer_name} ({invoiceOrder.customer_email})</p>
              <p><strong>Date:</strong> {invoiceOrder.created_at}</p>
              <p><strong>Payment Reference:</strong> {invoiceOrder.payment_reference || 'Pending'}</p>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                {(invoiceOrder.items || []).map((item) => (
                  <div key={item.id} className="flex justify-between tabular-nums">
                    <span>{item.title}</span>
                    <span>${item.price.toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between font-bold text-base tabular-nums">
                <span>Total Paid (USD)</span>
                <span>${invoiceOrder.total_amount.toFixed(2)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2B2BD6] text-white text-xs font-bold"
              >
                <Printer className="w-4 h-4" /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Refund Request Modal */}
      {refundOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Request Refund ({refundOrder.order_number})
            </h3>
            <form onSubmit={handleRefundSubmit} className="mt-4 space-y-3">
              <textarea
                required
                rows={4}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Explain the technical issue or reason for refund..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRefundOrder(null)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#2B2BD6] text-white text-xs font-bold">
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
