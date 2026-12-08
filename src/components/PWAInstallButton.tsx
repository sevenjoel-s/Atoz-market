import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { pwaInstallable, pwaInstalled, isIOS, triggerPwaInstall, navigate } = useApp();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (pwaInstalled) return null;

  if (pwaInstallable) {
    return (
      <button
        type="button"
        onClick={() => void triggerPwaInstall()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#2B2BD6] hover:text-[#2B2BD6] dark:hover:border-[#00C6B8] dark:hover:text-[#00C6B8] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        {compact ? 'Install App' : 'Install ATOZ App'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Install ATOZ Market on iPhone / iPad
              </h3>
              <ol className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal pl-5">
                <li>Tap the <strong>Share</strong> icon in the Safari toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch ATOZ Market as an app.</li>
              </ol>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowIOSGuide(false);
                    navigate('/download');
                  }}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#2B2BD6] text-white text-sm font-semibold"
                >
                  Open Download Center
                </button>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="py-2 px-4 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const { isOnline } = useApp();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-4 h-4" />
      <span>Offline Mode — Viewing cached marketplace shell</span>
    </div>
  );
};
