import React from 'react';
import { Volume2, VolumeX, Music } from 'lucide-react';
import { AudioSettings } from '../types/game';

interface SoundControlsProps {
  settings: AudioSettings;
  onChange: (partial: Partial<AudioSettings>) => void;
  onToggleMute: () => void;
}

export const SoundControls: React.FC<SoundControlsProps> = ({
  settings,
  onChange,
  onToggleMute,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Arcade Audio
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          className={`arcade-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
            settings.muted
              ? 'bg-rose-500 text-white hover:bg-rose-400'
              : 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-600'
          }`}
        >
          {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span>{settings.muted ? 'Muted' : 'Audio On'}</span>
        </button>
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            <label htmlFor="sfx-volume" className="flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Sound Effects</span>
            </label>
            <span className="font-mono-tabular">{Math.round(settings.sfxVolume * 100)}%</span>
          </div>
          <input
            id="sfx-volume"
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.sfxVolume * 100)}
            onChange={(e) => onChange({ sfxVolume: Number(e.target.value) / 100 })}
            className="w-full accent-sky-500 cursor-pointer h-2"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            <label htmlFor="music-volume" className="flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Arcade Music</span>
            </label>
            <span className="font-mono-tabular">{Math.round(settings.musicVolume * 100)}%</span>
          </div>
          <input
            id="music-volume"
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.musicVolume * 100)}
            onChange={(e) => onChange({ musicVolume: Number(e.target.value) / 100 })}
            className="w-full accent-amber-500 cursor-pointer h-2"
          />
        </div>
      </div>
    </div>
  );
};
