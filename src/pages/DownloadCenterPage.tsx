import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  Laptop,
  Monitor,
  QrCode,
  Share2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { AppRelease } from '../types';

function detectDevicePlatform(): AppRelease['platform'] {
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/android/.test(ua)) return 'android';
  if (/cros/.test(ua)) return 'chromebook';
  if (/macintosh|mac os x/.test(ua)) return 'macos';
  if (/windows/.test(ua)) return 'windows';
  if (/linux/.test(ua)) return 'linux';
  return 'web';
}

export const DownloadCenterPage: React.FC = () => {
  const { pwaInstallable, pwaInstalled, triggerPwaInstall, notify, navigate } = useApp();
  const [releases, setReleases] = useState<AppRelease[]>([]);
  const [copied, setCopied] = useState(false);

  const detectedPlatform = useMemo(() => detectDevicePlatform(), []);

  useEffect(() => {
    apiFetch<{ releases: AppRelease[] }>('/api/app/releases')
      .then((res) => setReleases(res.releases || []))
      .catch(() => {});
  }, []);

  const downloadUrl = `${window.location.origin}/download`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(downloadUrl);
      setCopied(true);
      notify('Official download link copied to clipboard.', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      notify('Unable to copy automatically. Copy the URL from your address bar.', 'info');
    }
  };

  const shareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Download ATOZ Market App',
          text: 'Discover, download, and manage digital products on ATOZ Market across all your devices.',
          url: downloadUrl,
        });
      } catch {
        // cancelled
      }
    } else {
      await copyLink();
    }
  };

  const handleReleaseAction = async (rel: AppRelease) => {
    if (rel.platform === 'web' || rel.platform === 'chromebook') {
      if (pwaInstallable) {
        const ok = await triggerPwaInstall();
        if (ok) notify('ATOZ Market installed as an app!', 'success');
      } else {
        notify(rel.install_instructions, 'info');
      }
      return;
    }

    if (rel.hasBinary) {
      window.location.href = `/api/app/download/${rel.id}`;
      return;
    }

    if (pwaInstallable) {
      await triggerPwaInstall();
    } else {
      notify(rel.install_instructions, 'info');
    }
  };

  const recommended = releases.find((r) => r.platform === detectedPlatform) || releases[0];

  const platformIcon = (p: AppRelease['platform']) => {
    if (p === 'android' || p === 'ios') return Smartphone;
    if (p === 'windows' || p === 'linux') return Monitor;
    if (p === 'macos' || p === 'chromebook') return Laptop;
    return Globe;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SeoHead
        title="Download ATOZ Market App — Android, iOS, Windows, macOS, Linux & PWA"
        description="Install ATOZ Market on Android, iPhone, iPad, Windows, macOS, Linux, Chromebook, or as a Progressive Web App."
      />

      {/* Hero Header */}
      <div className="rounded-2xl bg-[#2B2BD6] text-white p-8 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Atoz_app_icon_1b4e4c10.png"
              alt="ATOZ App Icon"
              className="w-12 h-12 rounded-xl shadow-md"
            />
            <div>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold">
                Download ATOZ Market App
              </h1>
              <p className="text-sm text-white/80">
                Discover, purchase, and access your digital downloads across every device.
              </p>
            </div>
          </div>

          {recommended && (
            <div className="p-4 rounded-xl bg-white/10 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#F4B400]">
                  Recommended for your device ({detectedPlatform.toUpperCase()})
                </p>
                <p className="font-display font-bold text-base mt-0.5">{recommended.title}</p>
                <p className="text-xs text-white/80 mt-0.5">{recommended.install_instructions}</p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {pwaInstallable && !pwaInstalled && (
                  <button
                    type="button"
                    onClick={() => void triggerPwaInstall()}
                    className="px-4 py-2.5 rounded-xl bg-[#F4B400] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    Install ATOZ PWA
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="px-4 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-bold"
                >
                  Open Web Store
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              Copy Download Link
            </button>
            <button
              type="button"
              onClick={() => void shareLink()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share Download Link
            </button>
          </div>
        </div>

        {/* Scannable QR Code */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center bg-white text-slate-900 rounded-2xl p-6 text-center">
          <img
            src="/api/app/qr?format=svg"
            alt="Scan QR code to open ATOZ Market Download Center"
            className="w-36 h-36"
          />
          <p className="mt-2 text-xs font-bold flex items-center gap-1.5 text-[#2B2BD6]">
            <QrCode className="w-4 h-4" />
            Scan with Phone Camera
          </p>
          <div className="mt-2 flex gap-3 text-[11px] font-semibold text-slate-600">
            <a href="/api/app/qr?format=png" download="atoz-download-qr.png" className="hover:underline">
              Save PNG
            </a>
            <span>·</span>
            <a href="/api/app/qr?format=svg" download="atoz-download-qr.svg" className="hover:underline">
              Save SVG
            </a>
          </div>
        </div>
      </div>

      {/* Platform Cards */}
      <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {releases.map((rel) => {
          const Icon = platformIcon(rel.platform);
          const hasDownloadable = rel.hasBinary || (rel.external_url && rel.external_url !== '/') || rel.platform === 'web' || rel.platform === 'chromebook';

          return (
            <div
              key={rel.id}
              className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#2B2BD6]/10 dark:bg-[#00C6B8]/10 text-[#2B2BD6] dark:text-[#00C6B8] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {rel.title}
                      </h2>
                      <p className="text-xs text-slate-500">
                        v{rel.version} · {rel.channel} · {rel.release_date}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                  {rel.release_notes}
                </p>

                <div className="text-xs space-y-1 text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div><strong>Min OS:</strong> {rel.min_os_version}</div>
                  <div><strong>Package:</strong> {rel.file_size_label}</div>
                  {rel.sha256_checksum && (
                    <div className="truncate font-mono-tabular text-[11px]">
                      <strong>SHA-256:</strong> {rel.sha256_checksum}
                    </div>
                  )}
                  <div className="pt-1 text-slate-600 dark:text-slate-300">
                    <strong>Guide:</strong> {rel.install_instructions}
                  </div>
                </div>
              </div>

              <div className="pt-2">
                {rel.platform === 'ios' ? (
                  <button
                    type="button"
                    onClick={() => notify(rel.install_instructions, 'info')}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
                  >
                    iOS Safari Home Screen Guide
                  </button>
                ) : !rel.hasBinary && rel.external_url && rel.external_url !== '/' && rel.platform !== 'web' && rel.platform !== 'chromebook' ? (
                  <a
                    href={rel.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    {`Download for ${rel.platform.toUpperCase()}`}
                  </a>
                ) : hasDownloadable ? (
                  <button
                    type="button"
                    onClick={() => void handleReleaseAction(rel)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    {rel.platform === 'web' || rel.platform === 'chromebook'
                      ? pwaInstallable
                        ? 'Install as PWA'
                        : 'Launch Web App'
                      : `Download for ${rel.platform.toUpperCase()}`}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => notify('Native installer package coming soon — use "Install as PWA" or Web App in the meantime.', 'info')}
                    className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                  >
                    Native Binary Coming Soon (Use PWA)
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-10 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
        <ShieldCheck className="w-5 h-5 text-[#00C6B8] shrink-0" />
        <span>
          Only download official ATOZ Market installers from this verified page. Uploaded native binaries include SHA-256 checksums managed by administrators.
        </span>
      </div>
    </div>
  );
};
