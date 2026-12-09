import React, { useEffect } from 'react';
import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { testConnection } from './lib/firebase';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { OfflineIndicator } from './components/PWAInstallButton';
import { HomePage } from './pages/HomePage';
import { MarketplacePage } from './pages/MarketplacePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage, CheckoutPage } from './pages/CartAndCheckoutPage';
import {
  CategoriesPage,
  ForgotResetPasswordPage,
  LoginPage,
  RegisterPage,
  VerifyEmailPage,
  WishlistPage,
} from './pages/AuthPages';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { BecomeSellerPage, SellerDashboardPage } from './pages/SellerPortalPage';
import { DownloadCenterPage } from './pages/DownloadCenterPage';
import {
  AboutPage,
  BlogPage,
  ContactPage,
  FaqPage,
  LegalPage,
  SellerStorefrontPage,
  UnsubscribePage,
} from './pages/ContentPages';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { DesignStudioPage } from './pages/DesignStudioPage';

const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border p-3.5 shadow-lg backdrop-blur-md text-sm ${
            t.type === 'success'
              ? 'bg-emerald-50/95 dark:bg-emerald-950/95 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
              : t.type === 'error'
              ? 'bg-red-50/95 dark:bg-red-950/95 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100'
              : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
          }`}
        >
          {t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : t.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[#2B2BD6] dark:text-[#00C6B8] shrink-0 mt-0.5" />
          )}
          <span className="flex-1 leading-snug">{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="opacity-70 hover:opacity-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

const AppShell: React.FC = () => {
  const { currentPath } = useApp();
  const pathname = currentPath.split('?')[0].replace(/\/+$/, '') || '/';

  // Private Admin Dashboard has its own isolated shell (never exposed in customer navbar)
  if (pathname === '/admin') {
    return (
      <>
        <AdminDashboardPage />
        <ToastStack />
        <OfflineIndicator />
      </>
    );
  }

  // Full-height ATOZ Design Studio Workspace
  if (pathname === '/studio' || pathname.startsWith('/studio/')) {
    let productIdParam: number | null = null;
    let projectIdParam: number | null = null;
    if (pathname.startsWith('/studio/product/')) {
      productIdParam = Number(pathname.slice('/studio/product/'.length)) || null;
    } else if (pathname.startsWith('/studio/project/')) {
      projectIdParam = Number(pathname.slice('/studio/project/'.length)) || null;
    }
    return (
      <div className="min-h-screen flex flex-col bg-[#0B0F19] text-slate-100">
        <Navbar />
        <DesignStudioPage productIdParam={productIdParam} projectIdParam={projectIdParam} />
        <ToastStack />
        <OfflineIndicator />
      </div>
    );
  }

  const renderPage = () => {
    if (pathname === '/') return <HomePage />;
    if (pathname === '/shop') return <MarketplacePage />;
    if (pathname === '/categories') return <CategoriesPage />;
    if (pathname.startsWith('/product/')) {
      const slugOrId = decodeURIComponent(pathname.slice('/product/'.length));
      return <ProductDetailPage slugOrId={slugOrId} />;
    }
    if (pathname === '/cart') return <CartPage />;
    if (pathname === '/checkout') return <CheckoutPage />;
    if (pathname === '/login') return <LoginPage />;
    if (pathname === '/register') return <RegisterPage />;
    if (pathname === '/verify-email') return <VerifyEmailPage />;
    if (pathname === '/forgot-password') return <ForgotResetPasswordPage mode="forgot" />;
    if (pathname === '/reset-password') return <ForgotResetPasswordPage mode="reset" />;
    if (pathname === '/wishlist') return <WishlistPage />;
    if (pathname === '/account') return <CustomerDashboardPage initialTab="overview" />;
    if (pathname === '/account/downloads') return <CustomerDashboardPage initialTab="downloads" />;
    if (pathname === '/account/studio') return <CustomerDashboardPage initialTab="studio" />;
    if (pathname === '/sell') return <BecomeSellerPage />;
    if (pathname === '/seller-dashboard') return <SellerDashboardPage />;
    if (pathname.startsWith('/seller/')) {
      const slugOrId = decodeURIComponent(pathname.slice('/seller/'.length));
      return <SellerStorefrontPage slugOrId={slugOrId} />;
    }
    if (pathname === '/download') return <DownloadCenterPage />;
    if (pathname === '/about') return <AboutPage />;
    if (pathname === '/contact') return <ContactPage />;
    if (pathname === '/faq') return <FaqPage />;
    if (pathname === '/blog' || pathname.startsWith('/blog/')) return <BlogPage />;
    if (pathname.startsWith('/legal/')) {
      const docType = decodeURIComponent(pathname.slice('/legal/'.length));
      return <LegalPage docType={docType} />;
    }
    if (pathname === '/unsubscribe') return <UnsubscribePage />;

    // Fallback to Marketplace Home
    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100">
      <Navbar />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
      <ToastStack />
      <OfflineIndicator />
    </div>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0F19] p-6 text-center">
          <div className="max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  useEffect(() => {
    void testConnection();
  }, []);

  return (
    <AppErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </AppErrorBoundary>
  );
}
