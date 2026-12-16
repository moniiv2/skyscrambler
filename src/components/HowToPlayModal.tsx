import React from 'react';
import { X, Mic, Keyboard, Heart, ShieldAlert } from 'lucide-react';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-title"
    >
      <div className="arcade-panel w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between gap-4 pb-4 border-b-2 border-slate-200 dark:border-slate-800">
          <h2 id="how-to-play-title" className="font-arcade text-2xl sm:text-3xl font-bold">
            How to Play SkyScrambler
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instructions"
            className="arcade-btn p-2 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
          <div className="p-4 bg-sky-50 dark:bg-slate-800/70 border-2 border-slate-900 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 font-arcade text-lg font-bold text-sky-700 dark:text-sky-300">
              <Mic className="w-5 h-5" />
              <span>Voice Flight Control</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              Hum, sing, or speak steadily into your microphone to climb higher. Pause or lower your voice to glide downward smoothly.
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Tip: Adjust Mic Sensitivity so normal room noise stays below the red threshold line.
            </p>
          </div>

          <div className="p-4 bg-amber-50 dark:bg-slate-800/70 border-2 border-slate-900 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 font-arcade text-lg font-bold text-amber-700 dark:text-amber-300">
              <Keyboard className="w-5 h-5" />
              <span>Keyboard & Touch Backup</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              No mic or playing in quiet mode? Hold <strong className="font-mono-tabular">Space</strong>, <strong className="font-mono-tabular">W</strong>, or <strong className="font-mono-tabular">Up Arrow</strong> on desktop, or press and hold anywhere on screen on mobile.
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Press <strong className="font-mono-tabular">P</strong> or <strong className="font-mono-tabular">Esc</strong> anytime to pause.
            </p>
          </div>

          <div className="p-4 bg-rose-50 dark:bg-slate-800/70 border-2 border-slate-900 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 font-arcade text-lg font-bold text-rose-700 dark:text-rose-300">
              <ShieldAlert className="w-5 h-5" />
              <span>3-Scene Adventure</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong>1. Takeoff:</strong> The enemy jet scrambles off the runway first—your plane follows right behind!
              <br />
              <strong>2. Flight:</strong> Dodge incoming missiles (watch for the <strong className="text-rose-600 dark:text-rose-400">!</strong> launch warning) and crossing birds.
            </p>
          </div>

          <div className="p-4 bg-emerald-50 dark:bg-slate-800/70 border-2 border-slate-900 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 font-arcade text-lg font-bold text-emerald-700 dark:text-emerald-300">
              <Heart className="w-5 h-5" />
              <span>Hearts, Coins &amp; Revives</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              You start with 3 hearts. Collect spinning gold coins in the sky to unlock new airplane skins in the Plane Hangar or spend 20 coins for a one-time Emergency Revive after crashing!
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="arcade-btn px-6 py-2.5 bg-sky-500 text-white font-arcade text-base font-bold cursor-pointer"
          >
            Got It, Ready to Fly
          </button>
        </div>
      </div>
    </div>
  );
};
