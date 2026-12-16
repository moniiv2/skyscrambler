import React from 'react';
import { Play, RotateCcw, Home } from 'lucide-react';
import { AudioSettings } from '../types/game';
import { SoundControls } from './SoundControls';

interface PauseModalProps {
  open: boolean;
  sensitivity: number;
  onSensitivityChange: (value: number) => void;
  audioSettings: AudioSettings;
  onAudioChange: (partial: Partial<AudioSettings>) => void;
  onToggleMute: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  sensitivity,
  onSensitivityChange,
  audioSettings,
  onAudioChange,
  onToggleMute,
  onResume,
  onRestart,
  onMainMenu,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="arcade-panel w-full max-w-md bg-white dark:bg-slate-900 p-6 text-slate-900 dark:text-slate-100 space-y-5">
        <div className="text-center border-b-2 border-slate-200 dark:border-slate-800 pb-3">
          <h2 id="pause-title" className="font-arcade text-3xl font-bold">
            Game Paused
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Catch your breath, Pilot
          </p>
        </div>

        {/* Quick Mic Sensitivity */}
        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            <label htmlFor="pause-mic-sensitivity">Mic Sensitivity</label>
            <span className="font-mono-tabular">{sensitivity}%</span>
          </div>
          <input
            id="pause-mic-sensitivity"
            type="range"
            min={10}
            max={100}
            value={sensitivity}
            onChange={(e) => onSensitivityChange(Number(e.target.value))}
            className="w-full accent-sky-500 cursor-pointer h-2"
          />
        </div>

        {/* Sound Settings */}
        <div className="pt-2 border-t-2 border-slate-200 dark:border-slate-800">
          <SoundControls
            settings={audioSettings}
            onChange={onAudioChange}
            onToggleMute={onToggleMute}
          />
        </div>

        {/* Actions */}
        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            onClick={onResume}
            className="arcade-btn w-full flex items-center justify-center gap-2 py-3 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-arcade text-lg font-bold cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Resume Flight</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="arcade-btn flex items-center justify-center gap-1.5 py-2.5 bg-amber-300 hover:bg-amber-200 text-slate-950 font-arcade text-base font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="arcade-btn flex items-center justify-center gap-1.5 py-2.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-arcade text-base font-bold cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Main Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
