import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          soundEngine.unlock();
          soundEngine.playSfx('click');
          void install();
        }}
        className="arcade-btn flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-semibold bg-sky-500 hover:bg-sky-400 text-white whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            soundEngine.unlock();
            soundEngine.playSfx('click');
            setShowIOSGuide(true);
          }}
          className="arcade-btn flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-semibold bg-sky-500 hover:bg-sky-400 text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="arcade-panel w-full max-w-sm bg-white dark:bg-slate-900 p-5 text-slate-900 dark:text-slate-100 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b-2 border-slate-200 dark:border-slate-800 pb-3">
                <h3 id="ios-install-title" className="font-arcade text-xl font-bold">
                  Install SkyScrambler
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="arcade-btn p-1.5 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                1. Tap the <Share className="inline w-4 h-4 mx-0.5 text-sky-600 dark:text-sky-400" /> <strong>Share</strong> button in Safari.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="arcade-btn w-full py-2.5 bg-sky-500 text-white font-arcade text-base font-bold cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
