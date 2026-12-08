import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  Package,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  Tag,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch, getAuthToken } from '../lib/api';
import type { User } from '../types';

type AdminTab =
  | 'overview'
  | 'products'
  | 'upload'
  | 'studio'
  | 'users'
  | 'sellers'
  | 'orders'
  | 'catalog'
  | 'email'
  | 'apps'
  | 'settings';

type EmailSubTab =
  | 'overview'
  | 'providers'
  | 'test'
  | 'templates'
  | 'campaigns'
  | 'logs'
  | 'automations';

interface OverviewData {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    avgOrderValue: number;
    platformCommission: number;
    totalCustomers: number;
    totalSellers: number;
    totalProducts: number;
    pendingProducts: number;
    refundRequests: number;
    totalDownloads: number;
  };
  salesByCategory: Array<{ category_slug: string; category_name: string; sales: number; revenue: number }>;
  topProducts: Array<{
    id: number;
    title: string;
    category_slug: string;
    price: number;
    discount_price: number | null;
    sales_count: number;
    download_count: number;
    rating: number;
  }>;
  topSellers: Array<{
    id: number;
    store_name: string;
    status: string;
    followers_count: number;
    rating: number;
    earnings: number;
  }>;
  recentSalesSeries: Array<{ day: string; orders: number; revenue: number }>;
}

interface AdminProductRow {
  id: number;
  title: string;
  slug: string;
  category_slug: string;
  category_name: string;
  seller_name: string;
  price: number;
  discount_price: number | null;
  file_format: string;
  file_size_label: string;
  status: string;
  badge: string;
  is_featured: number;
  sales_count: number;
  download_count: number;
  created_at: string;
}

interface AdminSellerRow {
  id: number;
  store_name: string;
  slug: string;
  owner_email: string;
  owner_name: string;
  country: string;
  payout_email: string;
  status: string;
  product_count: number;
  rating: number;
  created_at: string;
}

interface AdminOrderRow {
  id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  subtotal: number;
  discount_amount: number;
  total_amount: number;
  payment_provider: string;
  payment_status: string;
  order_status: string;
  created_at: string;
}

interface RefundRow {
  id: number;
  order_id: number;
  order_number: string;
  total_amount: number;
  customer_email: string;
  customer_name: string;
  reason: string;
  status: string;
  admin_note: string;
  created_at: string;
}

interface PayoutRow {
  id: number;
  seller_id: number;
  store_name: string;
  amount: number;
  method?: string;
  destination?: string;
  payout_email: string;
  status: string;
  reference_note: string;
  created_at: string;
}

interface CouponRow {
  id: number;
  code: string;
  discount_type: string;
  discount_value: number;
  min_purchase: number;
  used_count: number;
  max_uses: number | null;
  expires_at: string | null;
  active: number;
}

interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  icon: string;
  description: string;
}

interface ReviewRow {
  id: number;
  product_title: string;
  reviewer_name: string;
  rating: number;
  title: string;
  comment: string;
  status: string;
  created_at: string;
}

interface AuditLogRow {
  id: number;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

interface ContentReportRow {
  id: number;
  product_title: string;
  reporter_email: string;
  report_type: string;
  details: string;
  status: string;
  created_at: string;
}

interface ContactMessageRow {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}

interface EmailOverviewData {
  metrics: {
    totalSent: number;
    accepted: number;
    failed: number;
    bounced: number;
    unsubscribes: number;
    subscribers: number;
    verificationRate: number;
    verifiedUsers: number;
    totalUsers: number;
  };
  logs: Array<{
    id: number;
    recipient_email: string;
    template_key: string;
    subject: string;
    provider_key: string;
    status: string;
    error_detail: string;
    created_at: string;
  }>;
  verifications: Array<{
    id: number;
    full_name: string;
    email: string;
    email_verified: number;
    last_token_sent: string | null;
    created_at: string;
  }>;
}

interface EmailProviderRow {
  id: number;
  provider_key: string;
  display_name: string;
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  encryption: string;
  from_email: string;
  from_name: string;
  reply_to: string;
  is_active: number;
  hasPassword: boolean;
}

interface EmailTemplateRow {
  id: number;
  template_key: string;
  name: string;
  subject: string;
  heading: string;
  body_html: string;
  cta_label: string;
  cta_url_var: string;
}

interface EmailCampaignRow {
  id: number;
  name: string;
  subject: string;
  template_key: string;
  subscriber_group: string;
  status: string;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  failed_count: number;
  created_at: string;
}

interface EmailSubscriberRow {
  id: number;
  email: string;
  full_name: string;
  group_name: string;
  consented: number;
  unsubscribed: number;
  subscribed_at: string;
}

interface AutomationRuleRow {
  id: number;
  event_key: string;
  name: string;
  template_key: string;
  enabled: number;
  delay_minutes?: number;
}

interface AppReleaseAdminRow {
  id: number;
  version: string;
  channel: string;
  platform: string;
  title: string;
  min_os_version: string;
  file_path: string;
  external_url: string;
  file_size_label: string;
  sha256_checksum: string;
  is_latest: number;
  is_recommended: number;
  is_published: number;
  download_count: number;
  release_date: string;
}

interface AdminStudioOverviewData {
  metrics: {
    totalProjects: number;
    totalExports: number;
    totalAiRequests: number;
    activeProUsers: number;
    studioRevenue: number;
  };
  settings: Record<string, string>;
  templates: Array<{
    id: number;
    name: string;
    slug: string;
    category: string;
    width: number;
    height: number;
    thumbnail_url: string;
    is_premium: number;
    is_active: number;
  }>;
  editableProducts: Array<{
    id: number;
    title: string;
    slug: string;
    category_slug: string;
    price: number;
    discount_price: number | null;
    editable_in_studio: number;
    studio_access_tier: string;
    supported_export_formats: string;
    thumbnail_url: string;
  }>;
  recentProjects: Array<{
    id: number;
    title: string;
    width: number;
    height: number;
    edit_count: number;
    updated_at: string;
    user_name: string;
    user_email: string;
    product_title: string | null;
  }>;
  recentAiLogs: Array<{
    id: number;
    user_email: string;
    operation: string;
    model_used: string;
    credits_used: number;
    status: string;
    error_message: string | null;
    created_at: string;
  }>;
  usersStudio: Array<{
    id: number;
    full_name: string;
    email: string;
    role: string;
    ai_credits: number;
    studio_plan: string;
    studio_access: number;
  }>;
}

const ADMIN_ROLES = new Set(['super_admin', 'admin', 'email_admin', 'support_staff']);

export const AdminDashboardPage: React.FC = () => {
  const { user, setSession, logout, navigate, notify } = useApp();

  // Bootstrap & Auth gates
  const [bootLoading, setBootLoading] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [envPasscodeRequired, setEnvPasscodeRequired] = useState(false);

  // Claim Super Admin state
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimPasscode, setClaimPasscode] = useState('');
  const [claiming, setClaiming] = useState(false);

  // Admin Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard navigation
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [emailSubTab, setEmailSubTab] = useState<EmailSubTab>('overview');
  const [loadingTab, setLoadingTab] = useState(false);

  // Data states
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [productStatusFilter, setProductStatusFilter] = useState('all');
  const [editingProduct, setEditingProduct] = useState<AdminProductRow | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [sellers, setSellers] = useState<AdminSellerRow[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [refunds, setRefunds] = useState<RefundRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [contentReports, setContentReports] = useState<ContentReportRow[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessageRow[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});

  // Register new admin form
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminRole, setNewAdminRole] = useState('admin');

  // Admin direct product upload form
  const [upTitle, setUpTitle] = useState('');
  const [upCategory, setUpCategory] = useState('ebooks');
  const [upEvent, setUpEvent] = useState('Creator Launch Event');
  const [upPrice, setUpPrice] = useState('14.99');
  const [upDiscount, setUpDiscount] = useState('');
  const [upDescription, setUpDescription] = useState('');
  const [upLicense, setUpLicense] = useState('Commercial License');
  const [upVersion, setUpVersion] = useState('1.0.0');
  const [upBadge, setUpBadge] = useState('New');
  const [upStatus, setUpStatus] = useState('published');
  const [upFeatured, setUpFeatured] = useState(true);
  const [upTags, setUpTags] = useState('');
  const [upFeatures, setUpFeatures] = useState('');
  const [upThumb, setUpThumb] = useState<File | null>(null);
  const [upDigitalFile, setUpDigitalFile] = useState<File | null>(null);
  const [upProgress, setUpProgress] = useState(0);
  const [uploadingProduct, setUploadingProduct] = useState(false);

  // Catalog forms
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'fixed'>('percent');
  const [couponVal, setCouponVal] = useState('15');
  const [couponMin, setCouponMin] = useState('0');
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('Folder');
  const [catDesc, setCatDesc] = useState('');

  // Email management state
  const [emailOverview, setEmailOverview] = useState<EmailOverviewData | null>(null);
  const [providers, setProviders] = useState<EmailProviderRow[]>([]);
  const [selectedProviderKey, setSelectedProviderKey] = useState('gmail');
  const [providerForm, setProviderForm] = useState({
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPassword: '',
    encryption: 'TLS',
    fromEmail: 'noreply@atozmarket.com',
    fromName: 'ATOZ Market',
    replyTo: 'support@atozmarket.com',
    isActive: false,
  });
  const [testRecipient, setTestRecipient] = useState('');
  const [testProviderKey, setTestProviderKey] = useState('');
  const [testTemplateKey, setTestTemplateKey] = useState('welcome_email');
  const [testResult, setTestResult] = useState<{ ok: boolean; message?: string; error?: string } | null>(null);

  const [templates, setTemplates] = useState<EmailTemplateRow[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplateRow | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);

  const [campaigns, setCampaigns] = useState<EmailCampaignRow[]>([]);
  const [subscribers, setSubscribers] = useState<EmailSubscriberRow[]>([]);
  const [automations, setAutomations] = useState<AutomationRuleRow[]>([]);
  const [campForm, setCampForm] = useState({
    name: '',
    subject: '',
    subscriberGroup: 'All',
    contentHtml: '<p>Discover new digital toolkits, music packs, and templates on ATOZ Market.</p>',
  });
  const [subForm, setSubForm] = useState({ email: '', fullName: '', groupName: 'General' });

  // App releases management
  const [appReleases, setAppReleases] = useState<AppReleaseAdminRow[]>([]);
  const [relPlatform, setRelPlatform] = useState('android');
  const [relVersion, setRelVersion] = useState('2.1.0');
  const [relChannel, setRelChannel] = useState('Stable');
  const [relTitle, setRelTitle] = useState('ATOZ Market Android App');
  const [relMinOs, setRelMinOs] = useState('Android 9.0+');
  const [relExternalUrl, setRelExternalUrl] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [relInstructions, setRelInstructions] = useState('');
  const [relFile, setRelFile] = useState<File | null>(null);
  const [uploadingRelease, setUploadingRelease] = useState(false);

  // Design Studio admin state
  const [studioData, setStudioData] = useState<AdminStudioOverviewData | null>(null);
  const [studioSettingsForm, setStudioSettingsForm] = useState<Record<string, string>>({});
  const [studioProductSearch, setStudioProductSearch] = useState('');
  const [savingStudioSettings, setSavingStudioSettings] = useState(false);
  const [newTplName, setNewTplName] = useState('');
  const [newTplCategory, setNewTplCategory] = useState('Social Post');
  const [newTplWidth, setNewTplWidth] = useState('1080');
  const [newTplHeight, setNewTplHeight] = useState('1080');
  const [newTplPremium, setNewTplPremium] = useState(false);

  const isAdminUser = Boolean(user && ADMIN_ROLES.has(user.role));

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch<{ hasAdmin: boolean; envPasscodeRequired: boolean }>(
          '/api/admin/bootstrap-status'
        );
        if (!active) return;
        setHasAdmin(res.hasAdmin);
        setEnvPasscodeRequired(res.envPasscodeRequired);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to check admin status.', 'error');
      } finally {
        if (active) setBootLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [notify]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await apiFetch<{ categories: CategoryRow[] }>('/api/categories');
      setCategories(res.categories || []);
    } catch {
      // ignore
    }
  }, []);

  const loadTabData = useCallback(
    async (activeTab: AdminTab) => {
      if (!isAdminUser) return;
      setLoadingTab(true);
      try {
        if (activeTab === 'overview') {
          const data = await apiFetch<OverviewData>('/api/admin/overview');
          setOverview(data);
        } else if (activeTab === 'products') {
          const data = await apiFetch<{ products: AdminProductRow[] }>('/api/admin/products');
          setProducts(data.products || []);
        } else if (activeTab === 'upload') {
          await loadCategories();
        } else if (activeTab === 'users') {
          const data = await apiFetch<{ users: User[] }>('/api/admin/users');
          setUsers(data.users || []);
        } else if (activeTab === 'sellers') {
          const [sRes, pRes] = await Promise.all([
            apiFetch<{ sellers: AdminSellerRow[] }>('/api/admin/sellers'),
            apiFetch<{ payouts: PayoutRow[] }>('/api/admin/payouts'),
          ]);
          setSellers(sRes.sellers || []);
          setPayouts(pRes.payouts || []);
        } else if (activeTab === 'orders') {
          const [oRes, rRes] = await Promise.all([
            apiFetch<{ orders: AdminOrderRow[] }>('/api/admin/orders'),
            apiFetch<{ refunds: RefundRow[] }>('/api/admin/refunds'),
          ]);
          setOrders(oRes.orders || []);
          setRefunds(rRes.refunds || []);
        } else if (activeTab === 'catalog') {
          const [cRes, catRes, revRes, logRes] = await Promise.all([
            apiFetch<{ coupons: CouponRow[] }>('/api/admin/coupons'),
            apiFetch<{ categories: CategoryRow[] }>('/api/categories'),
            apiFetch<{ reviews: ReviewRow[] }>('/api/admin/reviews'),
            apiFetch<{
              logs: AuditLogRow[];
              reports: ContentReportRow[];
              messages: ContactMessageRow[];
            }>('/api/admin/audit-logs'),
          ]);
          setCoupons(cRes.coupons || []);
          setCategories(catRes.categories || []);
          setReviews(revRes.reviews || []);
          setContentReports(logRes.reports || []);
          setContactMessages(logRes.messages || []);
        } else if (activeTab === 'email') {
          const ov = await apiFetch<EmailOverviewData>('/api/admin/email/overview');
          setEmailOverview(ov);
          const autoRes = await apiFetch<{ rules: AutomationRuleRow[] }>('/api/admin/email/automations');
          setAutomations(autoRes.rules || []);
          if (user && ['super_admin', 'admin', 'email_admin'].includes(user.role)) {
            const [provRes, tplRes, campRes, subRes] = await Promise.all([
              apiFetch<{ providers: EmailProviderRow[] }>('/api/admin/email/providers'),
              apiFetch<{ templates: EmailTemplateRow[] }>('/api/admin/email/templates'),
              apiFetch<{ campaigns: EmailCampaignRow[] }>('/api/admin/email/campaigns'),
              apiFetch<{ subscribers: EmailSubscriberRow[] }>('/api/admin/email/subscribers'),
            ]);
            setProviders(provRes.providers || []);
            setTemplates(tplRes.templates || []);
            if (!selectedTemplate && tplRes.templates?.length) {
              setSelectedTemplate(tplRes.templates[0]);
            }
            setCampaigns(campRes.campaigns || []);
            setSubscribers(subRes.subscribers || []);
            const firstProv =
              provRes.providers.find((p) => p.is_active) || provRes.providers[0];
            if (firstProv) {
              setSelectedProviderKey(firstProv.provider_key);
              setProviderForm({
                smtpHost: firstProv.smtp_host || '',
                smtpPort: firstProv.smtp_port || 587,
                smtpUser: firstProv.smtp_user || '',
                smtpPassword: '',
                encryption: firstProv.encryption || 'TLS',
                fromEmail: firstProv.from_email || 'noreply@atozmarket.com',
                fromName: firstProv.from_name || 'ATOZ Market',
                replyTo: firstProv.reply_to || 'support@atozmarket.com',
                isActive: Boolean(firstProv.is_active),
              });
            }
          }
        } else if (activeTab === 'apps') {
          const res = await apiFetch<{ releases: AppReleaseAdminRow[] }>('/api/admin/app-releases');
          setAppReleases(res.releases || []);
        } else if (activeTab === 'studio') {
          const data = await apiFetch<AdminStudioOverviewData>('/api/admin/studio/overview');
          setStudioData(data);
          setStudioSettingsForm(data.settings || {});
        } else if (activeTab === 'settings') {
          const [sRes, lRes] = await Promise.all([
            apiFetch<{ settings: Record<string, string> }>('/api/admin/settings'),
            apiFetch<{ logs: AuditLogRow[] }>('/api/admin/audit-logs'),
          ]);
          setSettings(sRes.settings || {});
          setAuditLogs(lRes.logs || []);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to load admin data.', 'error');
      } finally {
        setLoadingTab(false);
      }
    },
    [isAdminUser, loadCategories, notify, selectedTemplate, user]
  );

  useEffect(() => {
    if (isAdminUser) {
      void loadTabData(tab);
    }
  }, [isAdminUser, tab, loadTabData]);

  const handleClaimSuperAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    try {
      const res = await apiFetch<{ ok: boolean; user: User; token: string }>('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({
          fullName: claimName,
          email: claimEmail,
          password: claimPassword,
          passcode: claimPasscode,
        }),
      });
      setSession(res.user, res.token);
      setHasAdmin(true);
      notify('Super Admin account claimed and activated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to claim Super Admin account.', 'error');
    } finally {
      setClaiming(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const res = await apiFetch<{ user: User; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      if (!ADMIN_ROLES.has(res.user.role)) {
        notify('This account does not have administrator permissions.', 'error');
        setLoggingIn(false);
        return;
      }
      setSession(res.user, res.token);
      notify('Signed in to ATOZ Admin Portal.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid administrator credentials.', 'error');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const token = getAuthToken();
      const res = await fetch('/api/admin/reports/csv', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to export CSV');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'atoz-market-orders-report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Sales report CSV downloaded.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'CSV export failed.', 'error');
    }
  };

  const handleUploadAdminProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upDigitalFile) {
      notify('Please attach the downloadable digital product file.', 'error');
      return;
    }
    setUploadingProduct(true);
    setUpProgress(15);
    const fd = new FormData();
    fd.append('title', upTitle);
    fd.append('category', upCategory);
    fd.append('eventName', upEvent);
    fd.append('price', upPrice);
    if (upDiscount) fd.append('discountPrice', upDiscount);
    fd.append('description', upDescription);
    fd.append('license', upLicense);
    fd.append('version', upVersion);
    fd.append('badge', upBadge);
    fd.append('status', upStatus);
    fd.append('isFeatured', String(upFeatured));
    fd.append('tags', upTags);
    fd.append('features', upFeatures);
    if (upThumb) fd.append('thumbnail', upThumb);
    fd.append('digitalFile', upDigitalFile);

    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/admin/products');
        const token = getAuthToken();
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUpProgress(Math.min(95, Math.round((ev.loaded / ev.total) * 100)));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            setUpProgress(100);
            resolve();
          } else {
            try {
              const errJson = JSON.parse(xhr.responseText);
              reject(new Error(errJson.error || 'Upload failed'));
            } catch {
              reject(new Error('Upload failed'));
            }
          }
        };
        xhr.onerror = () => reject(new Error('Network error during upload'));
        xhr.send(fd);
      });
      notify('Digital product uploaded and posted to ATOZ Market!', 'success');
      setUpTitle('');
      setUpDescription('');
      setUpDiscount('');
      setUpTags('');
      setUpFeatures('');
      setUpThumb(null);
      setUpDigitalFile(null);
      setUpProgress(0);
      setTab('products');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to upload product.', 'error');
    } finally {
      setUploadingProduct(false);
    }
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/api/admin/email/providers/${selectedProviderKey}`, {
        method: 'PUT',
        body: JSON.stringify(providerForm),
      });
      notify(`Saved ${selectedProviderKey} SMTP settings.`, 'success');
      void loadTabData('email');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save SMTP settings.', 'error');
    }
  };

  const handleUploadAppRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadingRelease(true);
    const fd = new FormData();
    fd.append('platform', relPlatform);
    fd.append('version', relVersion);
    fd.append('channel', relChannel);
    fd.append('title', relTitle);
    fd.append('minOsVersion', relMinOs);
    fd.append('externalUrl', relExternalUrl);
    fd.append('releaseNotes', relNotes);
    fd.append('installInstructions', relInstructions);
    fd.append('isLatest', 'true');
    fd.append('isRecommended', 'true');
    fd.append('isPublished', 'true');
    if (relFile) fd.append('binaryFile', relFile);

    try {
      await apiFetch('/api/admin/app-releases', {
        method: 'POST',
        body: fd,
      });
      notify('App release package published with SHA-256 verification.', 'success');
      setRelFile(null);
      setRelNotes('');
      void loadTabData('apps');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to publish release.', 'error');
    } finally {
      setUploadingRelease(false);
    }
  };

  // 1. Loading bootstrap state
  if (bootLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0F19]">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-2 border-[#2B2BD6] border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-slate-600 dark:text-slate-400">Verifying ATOZ Admin Portal...</p>
        </div>
      </div>
    );
  }

  // 2. First-run Super Admin Registration & Claim Panel
  if (!hasAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] flex items-center justify-center p-4">
        <SeoHead title="Super Admin Setup | ATOZ Market" description="Claim initial Super Admin access for ATOZ Market." />
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <img
              src="/assets/aistudio/Atoz_app_icon_1b4e4c10.png"
              alt="ATOZ Market"
              className="w-10 h-10 rounded-xl"
              referrerPolicy="no-referrer"
            />
            <div>
              <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                Claim Super Admin
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Private First-Run Marketplace Initialization
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
            No administrator exists yet. Register the primary Super Admin account to manage products,
            sellers, orders, email providers, and native app releases.
          </p>

          <form onSubmit={handleClaimSuperAdmin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={claimName}
                onChange={(e) => setClaimName(e.target.value)}
                placeholder="Marketplace Owner"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                placeholder="owner@atozmarket.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Strong Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
            </div>
            {envPasscodeRequired && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Bootstrap Passcode (from Environment Secret)
                </label>
                <input
                  type="password"
                  required
                  value={claimPasscode}
                  onChange={(e) => setClaimPasscode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={claiming}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2B2BD6] hover:bg-[#2323B5] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {claiming ? 'Activating Super Admin...' : 'Register & Claim Super Admin'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-5 w-full text-center text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Return to ATOZ Marketplace
          </button>
        </div>
      </div>
    );
  }

  // 3. Private Admin Sign-In Gate
  if (!isAdminUser) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] flex items-center justify-center p-4">
        <SeoHead title="Admin Sign In | ATOZ Market" description="Private administration portal for ATOZ Market." />
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-[#2B2BD6]/10 text-[#2B2BD6] dark:text-[#00C6B8] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                ATOZ Admin Portal
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Restricted Marketplace Operations Access
              </p>
            </div>
          </div>

          {user && (
            <div className="mb-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
              Currently signed in as <strong>{user.email}</strong> ({user.role}). Sign in with an
              administrator account to access this console.
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2B2BD6] hover:bg-[#2323B5] text-white text-sm font-semibold"
            >
              {loggingIn ? 'Authenticating...' : 'Sign In to Admin Portal'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-5 w-full text-center text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Back to Public Storefront
          </button>
        </div>
      </div>
    );
  }

  // Filter helpers
  const filteredProducts = products.filter((p) => {
    const matchText =
      !productSearch.trim() ||
      p.title.toLowerCase().includes(productSearch.toLowerCase()) ||
      (p.seller_name || '').toLowerCase().includes(productSearch.toLowerCase());
    const matchStatus = productStatusFilter === 'all' || p.status === productStatusFilter;
    return matchText && matchStatus;
  });

  const filteredOrders = orders.filter(
    (o) =>
      !orderSearch.trim() ||
      o.order_number.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.customer_email.toLowerCase().includes(orderSearch.toLowerCase())
  );

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview & Analytics', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'products', label: 'Products Management', icon: <Package className="w-4 h-4" /> },
    { id: 'upload', label: 'Upload & Post Product', icon: <Upload className="w-4 h-4" /> },
    { id: 'studio', label: 'Design Studio', icon: <Wand2 className="w-4 h-4" /> },
    { id: 'users', label: 'Users & Admin Staff', icon: <Users className="w-4 h-4" /> },
    { id: 'sellers', label: 'Sellers & Payouts', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders & Refunds', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'catalog', label: 'Coupons & Moderation', icon: <Tag className="w-4 h-4" /> },
    { id: 'email', label: 'Email Management', icon: <Mail className="w-4 h-4" /> },
    { id: 'apps', label: 'Apps & QR Releases', icon: <Smartphone className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings & Audit Log', icon: <Settings className="w-4 h-4" /> },
  ];

  const maxChartRevenue = Math.max(
    1,
    ...(overview?.recentSalesSeries || []).map((d) => Number(d.revenue || 0))
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex">
      <SeoHead title="Admin Console | ATOZ Market" description="Private marketplace administration dashboard." />

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/Atoz_app_icon_1b4e4c10.png"
              alt="ATOZ"
              className="w-8 h-8 rounded-lg"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                ATOZ Admin
              </div>
              <div className="text-[11px] text-[#2B2BD6] dark:text-[#00C6B8] font-semibold uppercase tracking-wide">
                {user?.role.replace('_', ' ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                tab === item.id
                  ? 'bg-[#2B2BD6] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Public Storefront
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 lg:px-8 bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadTabData(tab)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTab ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B2BD6] text-white text-xs font-semibold hover:bg-[#2323B5]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* OVERVIEW & ANALYTICS */}
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Gross Revenue', value: `$${overview.kpis.totalRevenue.toFixed(2)}`, sub: `${overview.kpis.totalOrders} paid orders` },
                  { label: 'Platform Commission (20%)', value: `$${overview.kpis.platformCommission.toFixed(2)}`, sub: `Avg order $${overview.kpis.avgOrderValue.toFixed(2)}` },
                  { label: 'Published & Pending Products', value: String(overview.kpis.totalProducts), sub: `${overview.kpis.pendingProducts} awaiting review` },
                  { label: 'Total Digital Downloads', value: String(overview.kpis.totalDownloads), sub: `${overview.kpis.totalCustomers} customers · ${overview.kpis.totalSellers} sellers` },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5"
                  >
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                    <p className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {kpi.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Inline SVG Bar Chart */}
                <div className="lg:col-span-2 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-base font-bold flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-[#2B2BD6] dark:text-[#00C6B8]" />
                      Recent Daily Sales Revenue
                    </h2>
                    <span className="text-xs text-slate-500 tabular-nums">Last 14 active days</span>
                  </div>
                  {overview.recentSalesSeries.length === 0 ? (
                    <p className="text-sm text-slate-500 py-10 text-center">No paid order history yet.</p>
                  ) : (
                    <div className="space-y-2">
                      <svg viewBox="0 0 600 180" className="w-full h-44 overflow-visible">
                        {overview.recentSalesSeries.map((pt, idx) => {
                          const count = overview.recentSalesSeries.length;
                          const slotWidth = 600 / Math.max(1, count);
                          const barWidth = Math.max(12, Math.min(34, slotWidth * 0.58));
                          const h = Math.max(8, (Number(pt.revenue) / maxChartRevenue) * 135);
                          const x = idx * slotWidth + (slotWidth - barWidth) / 2;
                          const y = 150 - h;
                          return (
                            <g key={pt.day}>
                              <rect
                                x={x}
                                y={y}
                                width={barWidth}
                                height={h}
                                rx={4}
                                fill="#2B2BD6"
                              />
                              <text
                                x={x + barWidth / 2}
                                y={170}
                                textAnchor="middle"
                                fontSize="9"
                                fill="#64748B"
                              >
                                {pt.day.slice(5)}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  )}
                </div>

                {/* Sales by Category */}
                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
                  <h2 className="font-display text-base font-bold mb-4">Revenue by Category</h2>
                  <div className="space-y-3">
                    {overview.salesByCategory.map((cat) => (
                      <div key={cat.category_slug} className="flex items-center justify-between text-sm">
                        <span className="text-slate-700 dark:text-slate-300 truncate pr-2">
                          {cat.category_name || cat.category_slug}
                        </span>
                        <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                          ${Number(cat.revenue || 0).toFixed(2)} ({cat.sales})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Top Products & Sellers */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
                  <h2 className="font-display text-base font-bold mb-4">Top Performing Products</h2>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.topProducts.map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between text-sm">
                        <div className="min-w-0 pr-3">
                          <div className="font-medium truncate">{p.title}</div>
                          <div className="text-xs text-slate-500">{p.category_slug} · {p.sales_count} sales</div>
                        </div>
                        <span className="font-bold tabular-nums shrink-0">
                          ${(p.discount_price ?? p.price).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
                  <h2 className="font-display text-base font-bold mb-4">Top Creators & Sellers</h2>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.topSellers.map((s) => (
                      <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                        <div className="min-w-0 pr-3">
                          <div className="font-medium truncate">{s.store_name}</div>
                          <div className="text-xs text-slate-500">
                            {s.followers_count} followers · ★ {Number(s.rating || 5).toFixed(1)}
                          </div>
                        </div>
                        <span className="font-bold tabular-nums text-[#00C6B8]">
                          ${Number(s.earnings || 0).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS MANAGEMENT */}
          {tab === 'products' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Filter products by title or seller..."
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-sm w-64"
                  />
                  <select
                    value={productStatusFilter}
                    onChange={(e) => setProductStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-sm"
                  >
                    <option value="all">All statuses</option>
                    <option value="published">Published</option>
                    <option value="pending">Pending Review</option>
                    <option value="draft">Draft</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('upload')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold hover:bg-[#2323B5]"
                >
                  <Plus className="w-4 h-4" />
                  Upload & Post New Product
                </button>
              </div>

              <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Category / Format</th>
                      <th className="px-4 py-3">Seller</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-medium">
                          <div>{p.title}</div>
                          <div className="text-xs text-slate-500">
                            {p.sales_count} sales · {p.download_count} downloads
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {p.category_name || p.category_slug} · {p.file_format} ({p.file_size_label})
                        </td>
                        <td className="px-4 py-3 text-xs">{p.seller_name || 'ATOZ Official'}</td>
                        <td className="px-4 py-3 tabular-nums font-semibold">
                          ${(p.discount_price ?? p.price).toFixed(2)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
                              p.status === 'published'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : p.status === 'pending'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          {p.status !== 'published' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/products/${p.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({ status: 'published' }),
                                });
                                notify('Product published.', 'success');
                                void loadTabData('products');
                              }}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditingProduct(p)}
                            className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/products/${p.id}`, { method: 'DELETE' });
                              notify('Product deleted.', 'info');
                              void loadTabData('products');
                            }}
                            className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            aria-label="Delete product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {editingProduct && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                  <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">Edit Product</h3>
                      <button type="button" onClick={() => setEditingProduct(null)}>
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold">
                        Title
                        <input
                          type="text"
                          value={editingProduct.title}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, title: e.target.value })
                          }
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block text-xs font-semibold">
                          Regular Price ($)
                          <input
                            type="number"
                            step="0.01"
                            value={editingProduct.price}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                price: Number(e.target.value),
                              })
                            }
                            className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          Discount Price ($)
                          <input
                            type="number"
                            step="0.01"
                            value={editingProduct.discount_price ?? ''}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                discount_price: e.target.value ? Number(e.target.value) : null,
                              })
                            }
                            className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block text-xs font-semibold">
                          Status
                          <select
                            value={editingProduct.status}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, status: e.target.value })
                            }
                            className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                          >
                            <option value="published">published</option>
                            <option value="pending">pending</option>
                            <option value="draft">draft</option>
                            <option value="rejected">rejected</option>
                          </select>
                        </label>
                        <label className="block text-xs font-semibold">
                          Badge
                          <input
                            type="text"
                            value={editingProduct.badge || ''}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, badge: e.target.value })
                            }
                            className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                          />
                        </label>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.is_featured)}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              is_featured: e.target.checked ? 1 : 0,
                            })
                          }
                        />
                        Feature on Homepage
                      </label>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingProduct(null)}
                        className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/products/${editingProduct.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({
                              title: editingProduct.title,
                              price: editingProduct.price,
                              discountPrice: editingProduct.discount_price,
                              status: editingProduct.status,
                              badge: editingProduct.badge,
                              isFeatured: Boolean(editingProduct.is_featured),
                            }),
                          });
                          notify('Product updated.', 'success');
                          setEditingProduct(null);
                          void loadTabData('products');
                        }}
                        className="px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold"
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ADMIN DIRECT PRODUCT UPLOAD & POST */}
          {tab === 'upload' && (
            <form
              onSubmit={handleUploadAdminProduct}
              className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-5 max-w-3xl"
            >
              <div>
                <h2 className="font-display text-lg font-bold">Upload & Post Digital Product</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Publish eBooks, Images, Music, Videos, Templates, Software, or 3D packs directly to ATOZ Official Store.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Product Title</label>
                  <input
                    type="text"
                    required
                    value={upTitle}
                    onChange={(e) => setUpTitle(e.target.value)}
                    placeholder="e.g., 2026 Digital Creator Finance Playbook (PDF)"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <select
                    value={upCategory}
                    onChange={(e) => setUpCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    {(categories.length > 0
                      ? categories
                      : [
                          { slug: 'ebooks', name: 'eBooks & Guides' },
                          { slug: 'images', name: 'Images & Photos' },
                          { slug: 'music', name: 'Music & Audio' },
                          { slug: 'videos', name: 'Videos & Motion' },
                          { slug: 'templates', name: 'Templates' },
                          { slug: 'graphics-icons', name: 'Graphics & Icons' },
                        ]
                    ).map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Event / Collection</label>
                  <input
                    type="text"
                    list="atoz-event-options"
                    value={upEvent}
                    onChange={(e) => setUpEvent(e.target.value)}
                    placeholder="e.g., Creator Launch Event"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                  <datalist id="atoz-event-options">
                    <option value="Creator Launch Event" />
                    <option value="Brand & Design Summit" />
                    <option value="Film, Music & Audio Showcase" />
                    <option value="Photography & 3D Expo" />
                    <option value="Business & Education Week" />
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">License Type</label>
                  <select
                    value={upLicense}
                    onChange={(e) => setUpLicense(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="Personal License">Personal License</option>
                    <option value="Commercial License">Commercial License</option>
                    <option value="Extended Commercial License">Extended Commercial License</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Regular Price (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.50"
                    required
                    value={upPrice}
                    onChange={(e) => setUpPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Sale / Discount Price (Optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={upDiscount}
                    onChange={(e) => setUpDiscount(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Status</label>
                  <select
                    value={upStatus}
                    onChange={(e) => setUpStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="published">Publish Immediately</option>
                    <option value="draft">Save as Draft</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Version & Badge</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={upVersion}
                      onChange={(e) => setUpVersion(e.target.value)}
                      placeholder="1.0.0"
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <input
                      type="text"
                      value={upBadge}
                      onChange={(e) => setUpBadge(e.target.value)}
                      placeholder="New / Top Pick"
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Detailed Description</label>
                  <textarea
                    rows={4}
                    required
                    value={upDescription}
                    onChange={(e) => setUpDescription(e.target.value)}
                    placeholder="Describe contents, file resolution, formats included, and ideal use cases..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={upTags}
                    onChange={(e) => setUpTags(e.target.value)}
                    placeholder="pdf, ebook, business, guide"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Key Features (one per line)</label>
                  <textarea
                    rows={2}
                    value={upFeatures}
                    onChange={(e) => setUpFeatures(e.target.value)}
                    placeholder="Instant digital download&#10;Commercial rights included"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Cover / Thumbnail Image</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setUpThumb(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {upCategory === 'music' || upCategory === 'audio'
                      ? 'Audio Master File (WAV or FLAC Recommended) *'
                      : 'Digital Download File (PDF, WAV, FLAC, MP3, MP4, ZIP, SVG...) *'}
                  </label>
                  <input
                    type="file"
                    required
                    accept={upCategory === 'music' || upCategory === 'audio' ? '.wav,.flac,.mp3,.aac,.m4a' : undefined}
                    onChange={(e) => setUpDigitalFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#2B2BD6]/10 file:text-[#2B2BD6] dark:file:text-[#00C6B8] file:font-semibold"
                  />
                  {(upCategory === 'music' || upCategory === 'audio') && (
                    <p className="mt-1.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                      Upload master: WAV or FLAC recommended — 30s MP3/AAC streaming preview & 320 kbps MP3 paid download are generated automatically.
                    </p>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={upFeatured}
                  onChange={(e) => setUpFeatured(e.target.checked)}
                />
                Promote in Featured Marketplace Showcase
              </label>

              {uploadingProduct && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Uploading encrypted asset to private vault...</span>
                    <span className="tabular-nums">{upProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#2B2BD6] transition-all"
                      style={{ width: `${upProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={uploadingProduct}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2B2BD6] hover:bg-[#2323B5] text-white text-sm font-semibold disabled:opacity-60"
              >
                <Upload className="w-4 h-4" />
                {uploadingProduct ? 'Uploading & Publishing...' : 'Upload & Publish Product'}
              </button>
            </form>
          )}

          {/* USERS & ADMIN STAFF REGISTRATION */}
          {tab === 'users' && (
            <div className="space-y-6">
              {user?.role === 'super_admin' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await apiFetch('/api/admin/register-admin', {
                        method: 'POST',
                        body: JSON.stringify({
                          fullName: newAdminName,
                          email: newAdminEmail,
                          password: newAdminPassword,
                          role: newAdminRole,
                        }),
                      });
                      notify('New administrator account registered.', 'success');
                      setNewAdminName('');
                      setNewAdminEmail('');
                      setNewAdminPassword('');
                      void loadTabData('users');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Unable to register admin.', 'error');
                    }
                  }}
                  className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
                >
                  <h2 className="font-display text-base font-bold flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-[#2B2BD6] dark:text-[#00C6B8]" />
                    Register New Administrator / Staff Account
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="Full Name"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <input
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="staff@atozmarket.com"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="Password (8+ chars)"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <div className="flex gap-2">
                      <select
                        value={newAdminRole}
                        onChange={(e) => setNewAdminRole(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      >
                        <option value="admin">Store Admin</option>
                        <option value="email_admin">Email Admin</option>
                        <option value="support_staff">Support Staff</option>
                        <option value="super_admin">Super Admin</option>
                      </select>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold whitespace-nowrap"
                      >
                        Add Staff
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Verified</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-medium">{u.full_name}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.email}</td>
                        <td className="px-4 py-3">
                          {u.email_verified ? (
                            <span className="text-emerald-600 font-semibold text-xs">Verified</span>
                          ) : (
                            <span className="text-amber-600 text-xs">Pending</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            onChange={async (e) => {
                              try {
                                await apiFetch(`/api/admin/users/${u.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({ role: e.target.value }),
                                });
                                notify('User role updated.', 'success');
                                void loadTabData('users');
                              } catch (err) {
                                notify(err instanceof Error ? err.message : 'Update failed', 'error');
                              }
                            }}
                            className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          >
                            <option value="customer">customer</option>
                            <option value="seller">seller</option>
                            <option value="support_staff">support_staff</option>
                            <option value="email_admin">email_admin</option>
                            <option value="admin">admin</option>
                            <option value="super_admin">super_admin</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.status || 'active'}
                            onChange={async (e) => {
                              try {
                                await apiFetch(`/api/admin/users/${u.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({ status: e.target.value }),
                                });
                                notify('User status updated.', 'success');
                                void loadTabData('users');
                              } catch (err) {
                                notify(err instanceof Error ? err.message : 'Update failed', 'error');
                              }
                            }}
                            className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          >
                            <option value="active">active</option>
                            <option value="suspended">suspended</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SELLERS & PAYOUTS */}
          {tab === 'sellers' && (
            <div className="space-y-6">
              <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold">
                  Multi-Vendor Creators & Storefronts
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Storefront</th>
                      <th className="px-4 py-3">Owner / Payout Email</th>
                      <th className="px-4 py-3">Products</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sellers.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-medium">
                          <div>{s.store_name}</div>
                          <div className="text-xs text-slate-500">{s.country} · ★ {Number(s.rating || 5).toFixed(1)}</div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div>{s.owner_name || 'Verified Creator'}</div>
                          <div className="text-slate-500">{s.payout_email || s.owner_email}</div>
                        </td>
                        <td className="px-4 py-3 tabular-nums">{s.product_count}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                            {s.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/sellers/${s.id}`, {
                                method: 'PUT',
                                body: JSON.stringify({ status: 'approved' }),
                              });
                              notify('Seller approved.', 'success');
                              void loadTabData('sellers');
                            }}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/sellers/${s.id}`, {
                                method: 'PUT',
                                body: JSON.stringify({ status: 'suspended' }),
                              });
                              notify('Seller suspended.', 'info');
                              void loadTabData('sellers');
                            }}
                            className="px-2.5 py-1 rounded border border-red-300 text-red-600 text-xs font-semibold"
                          >
                            Suspend
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold">
                  Seller Payout Requests
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Seller</th>
                      <th className="px-4 py-3">Payout Email</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Process</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payouts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                          No payout requests queued.
                        </td>
                      </tr>
                    ) : (
                      payouts.map((po) => (
                        <tr key={po.id}>
                          <td className="px-4 py-3 font-medium">{po.store_name}</td>
                          <td className="px-4 py-3 text-xs">{po.destination || po.payout_email}</td>
                          <td className="px-4 py-3 font-bold tabular-nums">${Number(po.amount).toFixed(2)}</td>
                          <td className="px-4 py-3 text-xs font-semibold">{po.status}</td>
                          <td className="px-4 py-3 text-right">
                            {po.status === 'pending' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/payouts/${po.id}`, {
                                    method: 'PUT',
                                    body: JSON.stringify({
                                      status: 'paid',
                                      referenceNote: `PayPal payout dispatched ${new Date().toISOString().slice(0, 10)}`,
                                    }),
                                  });
                                  notify('Payout marked as paid.', 'success');
                                  void loadTabData('sellers');
                                }}
                                className="px-3 py-1 rounded bg-[#2B2BD6] text-white text-xs font-semibold"
                              >
                                Mark Paid
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ORDERS & REFUNDS */}
          {tab === 'orders' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order # or customer email..."
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-sm w-72"
                />
              </div>

              <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3">Order #</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3">Order Status</th>
                      <th className="px-4 py-3 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono text-xs font-bold">{o.order_number}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium">{o.customer_name}</div>
                          <div className="text-xs text-slate-500">{o.customer_email}</div>
                        </td>
                        <td className="px-4 py-3 font-bold tabular-nums">${Number(o.total_amount).toFixed(2)}</td>
                        <td className="px-4 py-3">
                          <select
                            value={o.payment_status}
                            onChange={async (e) => {
                              await apiFetch(`/api/admin/orders/${o.id}`, {
                                method: 'PUT',
                                body: JSON.stringify({
                                  paymentStatus: e.target.value,
                                  orderStatus: e.target.value === 'paid' ? 'delivered' : o.order_status,
                                }),
                              });
                              notify('Order payment status updated.', 'success');
                              void loadTabData('orders');
                            }}
                            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          >
                            <option value="pending">pending</option>
                            <option value="paid">paid</option>
                            <option value="refunded">refunded</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">{o.order_status}</td>
                        <td className="px-4 py-3 text-right text-xs text-slate-500 tabular-nums">
                          {new Date(o.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold">
                  Refund Requests
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Order</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {refunds.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                          No refund requests submitted.
                        </td>
                      </tr>
                    ) : (
                      refunds.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-mono text-xs">{r.order_number} (${Number(r.total_amount).toFixed(2)})</td>
                          <td className="px-4 py-3 text-xs">{r.customer_email}</td>
                          <td className="px-4 py-3 text-xs max-w-xs">{r.reason}</td>
                          <td className="px-4 py-3 text-xs font-semibold">{r.status}</td>
                          <td className="px-4 py-3 text-right space-x-2">
                            {r.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/refunds/${r.id}`, {
                                      method: 'PUT',
                                      body: JSON.stringify({ status: 'approved', adminNote: 'Refund approved via admin console' }),
                                    });
                                    notify('Refund approved.', 'success');
                                    void loadTabData('orders');
                                  }}
                                  className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/refunds/${r.id}`, {
                                      method: 'PUT',
                                      body: JSON.stringify({ status: 'rejected', adminNote: 'Digital download already accessed' }),
                                    });
                                    notify('Refund rejected.', 'info');
                                    void loadTabData('orders');
                                  }}
                                  className="px-2.5 py-1 rounded border border-red-300 text-red-600 text-xs font-semibold"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* COUPONS, CATEGORIES, REVIEWS & MODERATION */}
          {tab === 'catalog' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Coupons */}
                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <h2 className="font-display text-base font-bold flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#2B2BD6] dark:text-[#00C6B8]" />
                    Discount Coupons
                  </h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiFetch('/api/admin/coupons', {
                        method: 'POST',
                        body: JSON.stringify({
                          code: couponCode,
                          discountType: couponType,
                          discountValue: Number(couponVal),
                          minPurchase: Number(couponMin),
                        }),
                      });
                      notify('Coupon created.', 'success');
                      setCouponCode('');
                      void loadTabData('catalog');
                    }}
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="CODE25"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs uppercase font-mono"
                    />
                    <select
                      value={couponType}
                      onChange={(e) => setCouponType(e.target.value as 'percent' | 'fixed')}
                      className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="percent">% Off</option>
                      <option value="fixed">$ Fixed</option>
                    </select>
                    <input
                      type="number"
                      required
                      value={couponVal}
                      onChange={(e) => setCouponVal(e.target.value)}
                      placeholder="Value"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs tabular-nums"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-lg bg-[#2B2BD6] text-white text-xs font-semibold"
                    >
                      Add Coupon
                    </button>
                  </form>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {coupons.map((c) => (
                      <div key={c.id} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-bold text-[#2B2BD6] dark:text-[#00C6B8]">
                            {c.code}
                          </span>{' '}
                          — {c.discount_type === 'percent' ? `${c.discount_value}%` : `$${c.discount_value}`} off
                          (min ${c.min_purchase}) · Used {c.used_count}x
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
                            notify('Coupon removed.', 'info');
                            void loadTabData('catalog');
                          }}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Categories */}
                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <h2 className="font-display text-base font-bold flex items-center gap-2">
                    <FolderTree className="w-4 h-4 text-[#2B2BD6] dark:text-[#00C6B8]" />
                    Marketplace Categories ({categories.length})
                  </h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiFetch('/api/admin/categories', {
                        method: 'POST',
                        body: JSON.stringify({ name: catName, icon: catIcon, description: catDesc }),
                      });
                      notify('Category added.', 'success');
                      setCatName('');
                      setCatDesc('');
                      void loadTabData('catalog');
                    }}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder="Category Name"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                    />
                    <input
                      type="text"
                      value={catDesc}
                      onChange={(e) => setCatDesc(e.target.value)}
                      placeholder="Short description"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-lg bg-[#2B2BD6] text-white text-xs font-semibold"
                    >
                      Add Category
                    </button>
                  </form>
                  <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {categories.map((cat) => (
                      <div key={cat.id} className="py-2 flex items-center justify-between text-xs">
                        <span>{cat.name}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/categories/${cat.id}`, { method: 'DELETE' });
                            notify('Category deleted.', 'info');
                            void loadTabData('catalog');
                          }}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Reviews, DMCA Reports, Contact Messages */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
                  <h2 className="font-display text-base font-bold mb-3 flex items-center gap-2">
                    <Star className="w-4 h-4 text-[#F4B400]" />
                    Customer Reviews Moderation
                  </h2>
                  <div className="space-y-3 max-h-72 overflow-y-auto">
                    {reviews.map((r) => (
                      <div key={r.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                        <div className="flex items-center justify-between font-semibold">
                          <span>{r.product_title} — ★ {r.rating}</span>
                          <button
                            type="button"
                            onClick={async () => {
                              const next = r.status === 'published' ? 'hidden' : 'published';
                              await apiFetch(`/api/admin/reviews/${r.id}`, {
                                method: 'PUT',
                                body: JSON.stringify({ status: next }),
                              });
                              void loadTabData('catalog');
                            }}
                            className="text-[#2B2BD6] dark:text-[#00C6B8]"
                          >
                            {r.status === 'published' ? 'Hide' : 'Publish'}
                          </button>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{r.comment}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <h2 className="font-display text-base font-bold flex items-center gap-2">
                    <Shield className="w-4 h-4 text-red-500" />
                    DMCA Reports ({contentReports.length}) & Contact Inbox ({contactMessages.length})
                  </h2>
                  <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                    {contentReports.map((cr) => (
                      <div key={cr.id} className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900">
                        <div className="font-bold">DMCA: {cr.product_title} ({cr.report_type})</div>
                        <div className="text-slate-600 dark:text-slate-300">{cr.reporter_email} — {cr.details}</div>
                      </div>
                    ))}
                    {contactMessages.map((msg) => (
                      <div key={msg.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                        <div className="font-bold">{msg.subject} — {msg.name} ({msg.email})</div>
                        <div className="text-slate-600 dark:text-slate-300">{msg.message}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* EMAIL MANAGEMENT SYSTEM */}
          {tab === 'email' && (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                {[
                  { id: 'overview', label: 'Email Overview' },
                  { id: 'providers', label: 'SMTP Providers' },
                  { id: 'test', label: 'Test Center' },
                  { id: 'templates', label: '14 Templates & Preview' },
                  { id: 'campaigns', label: 'Campaigns & Subscribers' },
                  { id: 'logs', label: 'Delivery Logs & Verifications' },
                  { id: 'automations', label: 'Automations & DNS Guide' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setEmailSubTab(sub.id as EmailSubTab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      emailSubTab === sub.id
                        ? 'bg-[#2B2BD6] text-white'
                        : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {emailSubTab === 'overview' && emailOverview && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4">
                    <p className="text-xs text-slate-500">Total Emails Attempted</p>
                    <p className="text-2xl font-extrabold tabular-nums mt-1">{emailOverview.metrics.totalSent}</p>
                    <p className="text-xs text-emerald-600 mt-1">{emailOverview.metrics.accepted} accepted · {emailOverview.metrics.failed} failed</p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4">
                    <p className="text-xs text-slate-500">Account Verification Rate</p>
                    <p className="text-2xl font-extrabold tabular-nums mt-1">{emailOverview.metrics.verificationRate}%</p>
                    <p className="text-xs text-slate-500 mt-1">{emailOverview.metrics.verifiedUsers} / {emailOverview.metrics.totalUsers} verified</p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4">
                    <p className="text-xs text-slate-500">Active Subscribers</p>
                    <p className="text-2xl font-extrabold tabular-nums mt-1">{emailOverview.metrics.subscribers}</p>
                    <p className="text-xs text-slate-500 mt-1">{emailOverview.metrics.unsubscribes} unsubscribes</p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4">
                    <p className="text-xs text-slate-500">Bounces Logged</p>
                    <p className="text-2xl font-extrabold tabular-nums mt-1">{emailOverview.metrics.bounced}</p>
                    <p className="text-xs text-slate-500 mt-1">Real SMTP delivery tracking</p>
                  </div>
                </div>
              )}

              {emailSubTab === 'providers' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    <h3 className="font-display text-sm font-bold mb-2">Select Provider</h3>
                    {providers.map((p) => (
                      <button
                        key={p.provider_key}
                        type="button"
                        onClick={() => {
                          setSelectedProviderKey(p.provider_key);
                          setProviderForm({
                            smtpHost: p.smtp_host || '',
                            smtpPort: p.smtp_port || 587,
                            smtpUser: p.smtp_user || '',
                            smtpPassword: '',
                            encryption: p.encryption || 'TLS',
                            fromEmail: p.from_email || 'noreply@atozmarket.com',
                            fromName: p.from_name || 'ATOZ Market',
                            replyTo: p.reply_to || 'support@atozmarket.com',
                            isActive: Boolean(p.is_active),
                          });
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-between ${
                          selectedProviderKey === p.provider_key
                            ? 'bg-[#2B2BD6] text-white'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span>{p.display_name}</span>
                        {p.is_active ? <CheckCircle2 className="w-3.5 h-3.5 text-[#00C6B8]" /> : null}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={handleSaveProvider}
                    className="lg:col-span-2 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-bold">
                        Configure {selectedProviderKey.toUpperCase()} SMTP Credentials
                      </h3>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await apiFetch<{ ok: boolean; message?: string; error?: string }>(
                            `/api/admin/email/providers/${selectedProviderKey}/test-connection`,
                            { method: 'POST' }
                          );
                          notify(
                            res.ok ? res.message || 'SMTP connected!' : res.error || 'Connection failed',
                            res.ok ? 'success' : 'error'
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                      >
                        Test SMTP Connection
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="font-semibold">
                        SMTP Host
                        <input
                          type="text"
                          value={providerForm.smtpHost}
                          onChange={(e) => setProviderForm({ ...providerForm, smtpHost: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <label className="font-semibold">
                        SMTP Port & Encryption
                        <div className="mt-1 flex gap-2">
                          <input
                            type="number"
                            value={providerForm.smtpPort}
                            onChange={(e) => setProviderForm({ ...providerForm, smtpPort: Number(e.target.value) })}
                            className="w-24 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                          />
                          <select
                            value={providerForm.encryption}
                            onChange={(e) => setProviderForm({ ...providerForm, encryption: e.target.value })}
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                          >
                            <option value="TLS">STARTTLS (587)</option>
                            <option value="SSL">SSL/TLS (465)</option>
                          </select>
                        </div>
                      </label>
                      <label className="font-semibold">
                        SMTP Username
                        <input
                          type="text"
                          value={providerForm.smtpUser}
                          onChange={(e) => setProviderForm({ ...providerForm, smtpUser: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <label className="font-semibold">
                        SMTP Password / App Key (AES-256 encrypted)
                        <input
                          type="password"
                          value={providerForm.smtpPassword}
                          onChange={(e) => setProviderForm({ ...providerForm, smtpPassword: e.target.value })}
                          placeholder="Leave blank to keep stored secret"
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <label className="font-semibold">
                        From Name
                        <input
                          type="text"
                          value={providerForm.fromName}
                          onChange={(e) => setProviderForm({ ...providerForm, fromName: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <label className="font-semibold">
                        From Email
                        <input
                          type="email"
                          value={providerForm.fromEmail}
                          onChange={(e) => setProviderForm({ ...providerForm, fromEmail: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={providerForm.isActive}
                        onChange={(e) => setProviderForm({ ...providerForm, isActive: e.target.checked })}
                      />
                      Set as Active Transactional Email Provider
                    </label>

                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold"
                    >
                      Save Provider Settings
                    </button>
                  </form>
                </div>
              )}

              {emailSubTab === 'test' && (
                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 max-w-xl space-y-4">
                  <h3 className="font-display text-base font-bold">Real SMTP Email Test Center</h3>
                  <input
                    type="email"
                    value={testRecipient}
                    onChange={(e) => setTestRecipient(e.target.value)}
                    placeholder="recipient@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={testProviderKey}
                      onChange={(e) => setTestProviderKey(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="">Active Provider</option>
                      {providers.map((p) => (
                        <option key={p.provider_key} value={p.provider_key}>
                          {p.display_name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={testTemplateKey}
                      onChange={(e) => setTestTemplateKey(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      {templates.map((t) => (
                        <option key={t.template_key} value={t.template_key}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await apiFetch<{ ok: boolean; messageId?: string; error?: string }>(
                        '/api/admin/email/test-send',
                        {
                          method: 'POST',
                          body: JSON.stringify({
                            recipientEmail: testRecipient,
                            providerKey: testProviderKey,
                            templateKey: testTemplateKey,
                          }),
                        }
                      );
                      setTestResult({
                        ok: res.ok,
                        message: res.messageId ? `Delivered (Message ID: ${res.messageId})` : 'Accepted',
                        error: res.error,
                      });
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold"
                  >
                    <Send className="w-4 h-4" />
                    Send Test Email
                  </button>
                  {testResult && (
                    <div
                      className={`p-3 rounded-lg text-xs ${
                        testResult.ok
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                          : 'bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-300'
                      }`}
                    >
                      {testResult.ok ? testResult.message : testResult.error}
                    </div>
                  )}
                </div>
              )}

              {emailSubTab === 'templates' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 space-y-1.5 max-h-[520px] overflow-y-auto">
                    {templates.map((t) => (
                      <button
                        key={t.template_key}
                        type="button"
                        onClick={() => setSelectedTemplate(t)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium ${
                          selectedTemplate?.template_key === t.template_key
                            ? 'bg-[#2B2BD6] text-white'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                  {selectedTemplate && (
                    <div className="lg:col-span-2 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display font-bold">{selectedTemplate.name}</h3>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await apiFetch<{ html: string }>('/api/admin/email/templates/preview', {
                              method: 'POST',
                              body: JSON.stringify({
                                heading: selectedTemplate.heading,
                                bodyHtml: selectedTemplate.body_html,
                                ctaLabel: selectedTemplate.cta_label,
                              }),
                            });
                            setPreviewHtml(res.html);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                        >
                          Preview Branded HTML
                        </button>
                      </div>
                      <input
                        type="text"
                        value={selectedTemplate.subject}
                        onChange={(e) =>
                          setSelectedTemplate({ ...selectedTemplate, subject: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        placeholder="Email Subject"
                      />
                      <input
                        type="text"
                        value={selectedTemplate.heading}
                        onChange={(e) =>
                          setSelectedTemplate({ ...selectedTemplate, heading: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        placeholder="Email Heading"
                      />
                      <textarea
                        rows={6}
                        value={selectedTemplate.body_html}
                        onChange={(e) =>
                          setSelectedTemplate({ ...selectedTemplate, body_html: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/email/templates/${selectedTemplate.template_key}`, {
                            method: 'PUT',
                            body: JSON.stringify({
                              name: selectedTemplate.name,
                              subject: selectedTemplate.subject,
                              heading: selectedTemplate.heading,
                              bodyHtml: selectedTemplate.body_html,
                              ctaLabel: selectedTemplate.cta_label,
                              ctaUrlVar: selectedTemplate.cta_url_var,
                            }),
                          });
                          notify('Template saved.', 'success');
                        }}
                        className="px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold"
                      >
                        Save Template
                      </button>
                    </div>
                  )}
                </div>
              )}

              {emailSubTab === 'campaigns' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                    <h3 className="font-display font-bold">Create & Dispatch Campaign</h3>
                    <input
                      type="text"
                      value={campForm.name}
                      onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
                      placeholder="Campaign Name"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <input
                      type="text"
                      value={campForm.subject}
                      onChange={(e) => setCampForm({ ...campForm, subject: e.target.value })}
                      placeholder="Subject Line"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <textarea
                      rows={4}
                      value={campForm.contentHtml}
                      onChange={(e) => setCampForm({ ...campForm, contentHtml: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch('/api/admin/email/campaigns', {
                          method: 'POST',
                          body: JSON.stringify(campForm),
                        });
                        notify('Campaign created.', 'success');
                        setCampForm({ ...campForm, name: '', subject: '' });
                        void loadTabData('email');
                      }}
                      className="px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold"
                    >
                      Save Campaign Draft
                    </button>
                    <div className="pt-3 divide-y divide-slate-100 dark:divide-slate-800">
                      {campaigns.map((c) => (
                        <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-bold">{c.name} ({c.status})</div>
                            <div className="text-slate-500">Delivered {c.delivered_count} / {c.total_recipients}</div>
                          </div>
                          {c.status !== 'sent' && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await apiFetch<{ sent: number; failed: number }>(
                                  `/api/admin/email/campaigns/${c.id}/send`,
                                  { method: 'POST' }
                                );
                                notify(`Campaign dispatched: ${res.sent} sent, ${res.failed} failed.`, 'info');
                                void loadTabData('email');
                              }}
                              className="px-3 py-1 rounded bg-[#00C6B8] text-slate-950 font-semibold"
                            >
                              Send Now
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                    <h3 className="font-display font-bold">Consenting Subscribers ({subscribers.length})</h3>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={subForm.email}
                        onChange={(e) => setSubForm({ ...subForm, email: e.target.value })}
                        placeholder="subscriber@domain.com"
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch('/api/admin/email/subscribers', {
                            method: 'POST',
                            body: JSON.stringify(subForm),
                          });
                          setSubForm({ email: '', fullName: '', groupName: 'General' });
                          notify('Subscriber added.', 'success');
                          void loadTabData('email');
                        }}
                        className="px-3 py-2 rounded-lg bg-[#2B2BD6] text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {subscribers.map((s) => (
                        <div key={s.id} className="py-2 flex justify-between">
                          <span>{s.email} ({s.group_name})</span>
                          <span className={s.unsubscribed ? 'text-red-500' : 'text-emerald-600'}>
                            {s.unsubscribed ? 'Unsubscribed' : 'Subscribed'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {emailSubTab === 'logs' && emailOverview && (
                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Recipient</th>
                        <th className="px-4 py-3">Template</th>
                        <th className="px-4 py-3">Provider</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Error / Info</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {emailOverview.logs.map((l) => (
                        <tr key={l.id}>
                          <td className="px-4 py-2.5 font-medium">{l.recipient_email}</td>
                          <td className="px-4 py-2.5">{l.template_key}</td>
                          <td className="px-4 py-2.5">{l.provider_key}</td>
                          <td className="px-4 py-2.5 font-semibold">{l.status}</td>
                          <td className="px-4 py-2.5 text-slate-500">{l.error_detail || l.subject}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {emailSubTab === 'automations' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                    <h3 className="font-display font-bold">Transactional Automation Triggers</h3>
                    {automations.map((a) => (
                      <div key={a.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-xs">
                        <div>
                          <div className="font-semibold">{a.name}</div>
                          <div className="text-slate-500">{a.event_key} · Template: {a.template_key}</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(a.enabled)}
                          onChange={async (e) => {
                            await apiFetch(`/api/admin/email/automations/${a.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({ enabled: e.target.checked }),
                            });
                            void loadTabData('email');
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs">
                    <h3 className="font-display text-sm font-bold">DNS Deliverability Setup (SPF, DKIM, DMARC)</h3>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 font-mono space-y-2">
                      <p><strong>SPF TXT:</strong> v=spf1 include:_spf.google.com include:sendgrid.net ~all</p>
                      <p><strong>DMARC TXT (_dmarc):</strong> v=DMARC1; p=quarantine; rua=mailto:dmarc@atozmarket.com</p>
                      <p><strong>DKIM:</strong> Enable 2048-bit CNAME/TXT selector from your active SMTP provider.</p>
                    </div>
                  </div>
                </div>
              )}

              {previewHtml && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                  <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 overflow-hidden shadow-2xl">
                    <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="font-display font-bold text-sm">Branded Email HTML Preview</span>
                      <button type="button" onClick={() => setPreviewHtml(null)}>
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <iframe title="Email Preview" srcDoc={previewHtml} className="w-full h-[480px] bg-white" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* APPS & QR RELEASES */}
          {tab === 'apps' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={handleUploadAppRelease}
                className="lg:col-span-2 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
              >
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#2B2BD6] dark:text-[#00C6B8]" />
                  Upload Native App Installer (.APK, .EXE, .MSIX, .DMG, .AppImage, .DEB)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <select
                    value={relPlatform}
                    onChange={(e) => setRelPlatform(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="android">Android (.APK)</option>
                    <option value="windows">Windows (.EXE / .MSIX)</option>
                    <option value="macos">macOS (.DMG / .PKG)</option>
                    <option value="linux">Linux (.AppImage / .DEB)</option>
                    <option value="ios">iOS (App Store / Web PWA)</option>
                    <option value="chromebook">Chromebook</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={relVersion}
                    onChange={(e) => setRelVersion(e.target.value)}
                    placeholder="Version (e.g. 2.1.0)"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={relTitle}
                    onChange={(e) => setRelTitle(e.target.value)}
                    placeholder="Release Title"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                  <input
                    type="text"
                    value={relMinOs}
                    onChange={(e) => setRelMinOs(e.target.value)}
                    placeholder="Minimum OS (e.g., Windows 10+)"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                  <input
                    type="url"
                    value={relExternalUrl}
                    onChange={(e) => setRelExternalUrl(e.target.value)}
                    placeholder="Optional Play Store / App Store URL"
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                  <input
                    type="file"
                    onChange={(e) => setRelFile(e.target.files?.[0] || null)}
                    className="sm:col-span-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={uploadingRelease}
                  className="px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold"
                >
                  {uploadingRelease ? 'Publishing...' : 'Publish Release Package'}
                </button>
              </form>

              <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-center text-center space-y-3">
                <QrCode className="w-5 h-5 text-[#2B2BD6]" />
                <h3 className="font-display text-sm font-bold">Mobile Download Center QR</h3>
                <img
                  src="/api/app/qr?format=png"
                  alt="ATOZ Market Download QR"
                  className="w-44 h-44 rounded-lg border border-slate-200 dark:border-slate-700"
                />
                <div className="flex gap-2">
                  <a
                    href="/api/app/qr?format=png"
                    download="atoz-download-qr.png"
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                  >
                    Download PNG
                  </a>
                  <a
                    href="/api/app/qr?format=svg"
                    download="atoz-download-qr.svg"
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                  >
                    Download SVG
                  </a>
                </div>
              </div>

              <div className="lg:col-span-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Platform</th>
                      <th className="px-4 py-3">Title & Version</th>
                      <th className="px-4 py-3">Size / SHA-256</th>
                      <th className="px-4 py-3">Downloads</th>
                      <th className="px-4 py-3 text-right">Published</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {appReleases.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-semibold uppercase">{r.platform}</td>
                        <td className="px-4 py-3">{r.title} (v{r.version})</td>
                        <td className="px-4 py-3 font-mono">
                          {r.file_size_label} · {r.sha256_checksum ? `${r.sha256_checksum.slice(0, 14)}...` : 'PWA / Link'}
                        </td>
                        <td className="px-4 py-3 tabular-nums">{r.download_count}</td>
                        <td className="px-4 py-3 text-right">
                          <input
                            type="checkbox"
                            checked={Boolean(r.is_published)}
                            onChange={async (e) => {
                              await apiFetch(`/api/admin/app-releases/${r.id}`, {
                                method: 'PUT',
                                body: JSON.stringify({ isPublished: e.target.checked }),
                              });
                              void loadTabData('apps');
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DESIGN STUDIO MANAGEMENT */}
          {tab === 'studio' && studioData && (() => {
            let allowedExports: string[] = [];
            try {
              allowedExports = JSON.parse(studioSettingsForm.studio_allowed_exports || '[]');
            } catch {
              allowedExports = ['png', 'transparent-png', 'jpg', 'jpeg', 'webp', 'pdf', 'svg'];
            }
            let enabledAiTools: string[] = [];
            try {
              enabledAiTools = JSON.parse(studioSettingsForm.studio_enabled_ai_tools_json || '[]');
            } catch {
              enabledAiTools = ['remove_bg', 'enhance', 'restore', 'style_transfer', 'generate_variation', 'copy_assistant'];
            }
            const toggleExportFormat = (fmt: string) => {
              const next = allowedExports.includes(fmt)
                ? allowedExports.filter((x) => x !== fmt)
                : [...allowedExports, fmt];
              setStudioSettingsForm({ ...studioSettingsForm, studio_allowed_exports: JSON.stringify(next) });
            };
            const toggleAiTool = (toolKey: string) => {
              const next = enabledAiTools.includes(toolKey)
                ? enabledAiTools.filter((x) => x !== toolKey)
                : [...enabledAiTools, toolKey];
              setStudioSettingsForm({ ...studioSettingsForm, studio_enabled_ai_tools_json: JSON.stringify(next) });
            };
            const filteredStudioProducts = studioData.editableProducts.filter(
              (p) =>
                !studioProductSearch.trim() ||
                p.title.toLowerCase().includes(studioProductSearch.toLowerCase()) ||
                p.category_slug.toLowerCase().includes(studioProductSearch.toLowerCase())
            );

            return (
              <div className="space-y-6">
                {/* KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {[
                    { label: 'Saved Projects', value: studioData.metrics.totalProjects },
                    { label: 'Total Exports', value: studioData.metrics.totalExports },
                    { label: 'AI Requests', value: studioData.metrics.totalAiRequests },
                    { label: 'Active Pro Users', value: studioData.metrics.activeProUsers },
                    { label: 'Studio Revenue', value: `$${Number(studioData.metrics.studioRevenue || 0).toFixed(2)}` },
                  ].map((card) => (
                    <div
                      key={card.label}
                      className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4"
                    >
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        {card.label}
                      </div>
                      <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                        {card.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Settings & Template Creator */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setSavingStudioSettings(true);
                      try {
                        await apiFetch('/api/admin/studio/settings', {
                          method: 'PUT',
                          body: JSON.stringify(studioSettingsForm),
                        });
                        notify('Design Studio configuration saved.', 'success');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
                      } finally {
                        setSavingStudioSettings(false);
                      }
                    }}
                    className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
                  >
                    <h2 className="font-display text-base font-bold flex items-center gap-2">
                      <Wand2 className="w-4 h-4 text-[#2B2BD6]" />
                      Studio Policies & Monetization
                    </h2>
                    <div className="flex flex-wrap gap-4 text-xs font-semibold">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={studioSettingsForm.studio_enabled !== '0' && studioSettingsForm.studio_enabled !== 'false'}
                          onChange={(e) =>
                            setStudioSettingsForm({
                              ...studioSettingsForm,
                              studio_enabled: e.target.checked ? '1' : '0',
                            })
                          }
                        />
                        Enable ATOZ Design Studio
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={studioSettingsForm.studio_free_editing_after_purchase !== '0' && studioSettingsForm.studio_free_editing_after_purchase !== 'false'}
                          onChange={(e) =>
                            setStudioSettingsForm({
                              ...studioSettingsForm,
                              studio_free_editing_after_purchase: e.target.checked ? '1' : '0',
                            })
                          }
                        />
                        Free Basic Editing After Purchase
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs font-semibold">
                      <label>
                        Starter AI Credits
                        <input
                          type="number"
                          min={0}
                          value={studioSettingsForm.studio_default_credits || '10'}
                          onChange={(e) =>
                            setStudioSettingsForm({ ...studioSettingsForm, studio_default_credits: e.target.value })
                          }
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <label>
                        Pro Monthly Price ($)
                        <input
                          type="number"
                          step="0.01"
                          value={studioSettingsForm.studio_pro_monthly_price || '14.99'}
                          onChange={(e) =>
                            setStudioSettingsForm({ ...studioSettingsForm, studio_pro_monthly_price: e.target.value })
                          }
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <label>
                        Credits Pack Price ($)
                        <input
                          type="number"
                          step="0.01"
                          value={studioSettingsForm.studio_credits_pack_price || '9.99'}
                          onChange={(e) =>
                            setStudioSettingsForm({ ...studioSettingsForm, studio_credits_pack_price: e.target.value })
                          }
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <label>
                        Credits Per Pack
                        <input
                          type="number"
                          min={1}
                          value={studioSettingsForm.studio_credits_pack_amount || '50'}
                          onChange={(e) =>
                            setStudioSettingsForm({ ...studioSettingsForm, studio_credits_pack_amount: e.target.value })
                          }
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <label>
                        High-Res Add-on Price ($)
                        <input
                          type="number"
                          step="0.01"
                          value={studioSettingsForm.studio_highres_addon_price || '4.99'}
                          onChange={(e) =>
                            setStudioSettingsForm({ ...studioSettingsForm, studio_highres_addon_price: e.target.value })
                          }
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                      <label>
                        Max User Storage (MB)
                        <input
                          type="number"
                          min={50}
                          value={studioSettingsForm.studio_max_storage_mb || '500'}
                          onChange={(e) =>
                            setStudioSettingsForm({ ...studioSettingsForm, studio_max_storage_mb: e.target.value })
                          }
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </label>
                    </div>
                    <div>
                      <div className="text-xs font-semibold mb-1.5">Allowed Export Formats</div>
                      <div className="flex flex-wrap gap-2">
                        {['png', 'transparent-png', 'jpg', 'jpeg', 'webp', 'pdf', 'svg'].map((fmt) => (
                          <label
                            key={fmt}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={allowedExports.includes(fmt)}
                              onChange={() => toggleExportFormat(fmt)}
                            />
                            {fmt.toUpperCase()}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold mb-1.5">Enabled AI Tools</div>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { id: 'remove_bg', label: 'Remove BG' },
                          { id: 'enhance', label: 'Enhance' },
                          { id: 'restore', label: 'Restore' },
                          { id: 'style_transfer', label: 'Style Transfer' },
                          { id: 'generate_variation', label: 'Variation' },
                          { id: 'copy_assistant', label: 'Copy Assistant' },
                        ].map((tool) => (
                          <label
                            key={tool.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={enabledAiTools.includes(tool.id)}
                              onChange={() => toggleAiTool(tool.id)}
                            />
                            {tool.label}
                          </label>
                        ))}
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={savingStudioSettings}
                      className="px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold disabled:opacity-50"
                    >
                      {savingStudioSettings ? 'Saving...' : 'Save Studio Configuration'}
                    </button>
                  </form>

                  {/* Template Manager */}
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                    <h2 className="font-display text-base font-bold flex items-center gap-2">
                      <Plus className="w-4 h-4 text-[#00C6B8]" />
                      Studio Templates ({studioData.templates.length})
                    </h2>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newTplName.trim()) return;
                        try {
                          await apiFetch('/api/admin/studio/templates', {
                            method: 'POST',
                            body: JSON.stringify({
                              name: newTplName,
                              category: newTplCategory,
                              width: Number(newTplWidth) || 1080,
                              height: Number(newTplHeight) || 1080,
                              isPremium: newTplPremium,
                            }),
                          });
                          setNewTplName('');
                          notify('Studio template created.', 'success');
                          await loadTabData('studio');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Unable to create template.', 'error');
                        }
                      }}
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs"
                    >
                      <input
                        type="text"
                        placeholder="Template name"
                        value={newTplName}
                        onChange={(e) => setNewTplName(e.target.value)}
                        className="col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                        required
                      />
                      <select
                        value={newTplCategory}
                        onChange={(e) => setNewTplCategory(e.target.value)}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F19]"
                      >
                        <option>Social Post</option>
                        <option>Instagram Story</option>
                        <option>YouTube Thumbnail</option>
                        <option>Business Flyer</option>
                        <option>Certificate</option>
                        <option>E-Book Cover</option>
                        <option>Presentation Slide</option>
                        <option>Printable Poster</option>
                      </select>
                      <button
                        type="submit"
                        className="px-3 py-2 rounded-lg bg-[#2B2BD6] text-white font-semibold"
                      >
                        Add Template
                      </button>
                      <input
                        type="number"
                        placeholder="Width"
                        value={newTplWidth}
                        onChange={(e) => setNewTplWidth(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        type="number"
                        placeholder="Height"
                        value={newTplHeight}
                        onChange={(e) => setNewTplHeight(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                      />
                      <label className="col-span-2 inline-flex items-center gap-2 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newTplPremium}
                          onChange={(e) => setNewTplPremium(e.target.checked)}
                        />
                        Pro Tier Template
                      </label>
                    </form>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {studioData.templates.map((tpl) => (
                        <div key={tpl.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {tpl.name}{' '}
                              {tpl.is_premium ? (
                                <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                  PRO
                                </span>
                              ) : null}
                            </div>
                            <div className="text-slate-500">
                              {tpl.category} · {tpl.width}×{tpl.height}px
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/studio/templates/${tpl.id}`, { method: 'DELETE' });
                              notify('Template deleted.', 'success');
                              await loadTabData('studio');
                            }}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            title="Delete Template"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Product Studio Permissions */}
                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <h2 className="font-display text-base font-bold">
                      Product Editing Permissions ({filteredStudioProducts.length})
                    </h2>
                    <input
                      type="text"
                      placeholder="Filter products by title or category..."
                      value={studioProductSearch}
                      onChange={(e) => setStudioProductSearch(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs w-full sm:w-72"
                    />
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {filteredStudioProducts.slice(0, 60).map((p) => (
                      <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={p.thumbnail_url}
                            alt={p.title}
                            className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">{p.title}</div>
                            <div className="text-slate-500">
                              {p.category_slug} · ${Number(p.discount_price ?? p.price).toFixed(2)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(p.editable_in_studio)}
                              onChange={async (e) => {
                                await apiFetch(`/api/admin/studio/products/${p.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({
                                    editableInStudio: e.target.checked,
                                    studioAccessTier: p.studio_access_tier,
                                  }),
                                });
                                notify('Product studio permission updated.', 'success');
                                await loadTabData('studio');
                              }}
                            />
                            Editable
                          </label>
                          <select
                            value={p.studio_access_tier || 'included'}
                            onChange={async (e) => {
                              await apiFetch(`/api/admin/studio/products/${p.id}`, {
                                method: 'PUT',
                                body: JSON.stringify({
                                  editableInStudio: Boolean(p.editable_in_studio),
                                  studioAccessTier: e.target.value,
                                }),
                              });
                              notify('Access tier updated.', 'success');
                              await loadTabData('studio');
                            }}
                            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F19]"
                          >
                            <option value="included">Included</option>
                            <option value="pro">Pro Plan</option>
                            <option value="addon">Paid Add-on</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* User Credits & Recent AI Logs */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                    <h2 className="font-display text-base font-bold">Customer Studio Credits & Plans</h2>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {studioData.usersStudio.map((u) => (
                        <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{u.full_name}</div>
                            <div className="text-slate-500 truncate">
                              {u.email} · {u.studio_plan.toUpperCase()} · {u.ai_credits} credits
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/studio/users/${u.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({
                                    aiCredits: u.ai_credits + 25,
                                    studioPlan: u.studio_plan,
                                    studioAccess: Boolean(u.studio_access),
                                  }),
                                });
                                notify(`Added 25 AI credits to ${u.email}`, 'success');
                                await loadTabData('studio');
                              }}
                              className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 font-semibold hover:bg-slate-200"
                            >
                              +25 Credits
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const nextPlan = u.studio_plan === 'pro' ? 'free' : 'pro';
                                await apiFetch(`/api/admin/studio/users/${u.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({
                                    aiCredits: u.ai_credits,
                                    studioPlan: nextPlan,
                                    studioAccess: Boolean(u.studio_access),
                                  }),
                                });
                                notify(`Set ${u.email} to ${nextPlan.toUpperCase()}`, 'success');
                                await loadTabData('studio');
                              }}
                              className="px-2 py-1 rounded bg-[#2B2BD6]/10 text-[#2B2BD6] dark:text-[#00C6B8] font-semibold"
                            >
                              {u.studio_plan === 'pro' ? 'Set Free' : 'Grant Pro'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                    <h2 className="font-display text-base font-bold">Recent Studio Projects & AI Logs</h2>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {studioData.recentAiLogs.map((log) => (
                        <div key={`ai-${log.id}`} className="py-2">
                          <div className="flex items-center justify-between font-semibold">
                            <span>
                              AI {log.operation} ({log.status})
                            </span>
                            <span className="text-slate-500">{new Date(log.created_at).toLocaleString()}</span>
                          </div>
                          <div className="text-slate-500">
                            {log.user_email} · {log.model_used} · {log.credits_used} credits
                            {log.error_message ? ` · ${log.error_message}` : ''}
                          </div>
                        </div>
                      ))}
                      {studioData.recentProjects.map((proj) => (
                        <div key={`prj-${proj.id}`} className="py-2">
                          <div className="flex items-center justify-between font-semibold">
                            <span>Project: {proj.title}</span>
                            <span className="text-slate-500">{proj.edit_count} edits</span>
                          </div>
                          <div className="text-slate-500">
                            {proj.user_email} · {proj.width}×{proj.height}px
                            {proj.product_title ? ` · ${proj.product_title}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* PLATFORM SETTINGS & AUDIT LOG */}
          {tab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/settings', {
                    method: 'PUT',
                    body: JSON.stringify(settings),
                  });
                  notify('Marketplace settings saved.', 'success');
                }}
                className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
              >
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[#2B2BD6]" />
                  Platform Configuration
                </h2>
                {[
                  { key: 'commission_rate', label: 'Platform Commission Rate (e.g. 0.20 = 20%)' },
                  { key: 'default_download_limit', label: 'Max Downloads Per Purchased Item' },
                  { key: 'token_expiry_hours', label: 'Signed Download Token Expiry (Hours)' },
                  { key: 'paypal_link', label: 'Primary PayPal Checkout URL' },
                  { key: 'support_email', label: 'Public Support Email' },
                ].map((f) => (
                  <label key={f.key} className="block text-xs font-semibold">
                    {f.label}
                    <input
                      type="text"
                      value={settings[f.key] || ''}
                      onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </label>
                ))}
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold"
                >
                  Save Settings
                </button>
              </form>

              <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#00C6B8]" />
                  Security & Admin Audit Trail
                </h2>
                <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="py-2.5">
                      <div className="flex items-center justify-between font-semibold">
                        <span>{log.action}</span>
                        <span className="text-slate-500">{new Date(log.created_at).toLocaleString()}</span>
                      </div>
                      <div className="text-slate-500">
                        {log.actor_email} · {log.target_type} #{log.target_id} {log.details ? `(${log.details})` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
