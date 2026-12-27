import React, { useState } from 'react';
import { MonitorDown, WifiOff, X } from 'lucide-react';
import { isDesktopApp, useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Already running as an installed standalone desktop/mobile app
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 whitespace-nowrap cursor-pointer"
      >
        <MonitorDown className="w-4 h-4 text-emerald-700" aria-hidden="true" />
        <span>Install app</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <h2 id="install-guide-title" className="text-lg font-bold text-slate-900">
                Install PixelShip on Your {isIOS ? 'iPhone / iPad' : 'Desktop'}
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-sm text-slate-700 list-decimal pl-5">
                <li>Tap the <strong>Share</strong> button in Safari.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to create the PixelShip icon.</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm text-slate-700">
                <p>
                  Open the published PixelShip link directly in <strong>Chrome</strong> or <strong>Edge</strong> (not inside a preview frame) so your browser shows the desktop install option:
                </p>
                <ol className="space-y-2 list-decimal pl-5">
                  <li>
                    Click the <strong>Install PixelShip</strong> icon on the right side of the address bar, or open the browser menu (⋮) and choose <strong>Cast, save, and share → Install page as app</strong> (Chrome) or <strong>Apps → Install this site as an app</strong> (Edge).
                  </li>
                  <li>
                    Allow it to create a <strong>Desktop shortcut</strong> so you can double-click the PixelShip icon anytime—even offline—to edit invoices and download A4 PDFs.
                  </li>
                </ol>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 min-h-[40px] rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline || isDesktopApp()) return null;
  return (
    <div
      role="status"
      className="no-print fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Offline mode — PixelShip continues to work locally.</span>
    </div>
  );
};
