import React from 'react';
import {
  Sun,
  Moon,
  Mic,
  Keyboard,
  HelpCircle,
  HardDrive,
  Trophy,
} from 'lucide-react';
import { DIFFICULTY_LIST } from '../config/difficulties';
import { loadHighScore } from '../game/engine';
import {
  AudioSettings,
  ControlMode,
  DifficultyId,
  MicStatus,
  ThemeMode,
} from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';
import { SoundControls } from './SoundControls';
import { VoiceMeter } from './VoiceMeter';

interface SettingsScreenProps {
  difficulty: DifficultyId;
  onSelectDifficulty: (id: DifficultyId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  controlMode: ControlMode;
  onSelectControlMode: (mode: ControlMode) => void;
  micStatus: MicStatus;
  micError: string;
  voiceLevel: number;
  voiceThreshold: number;
  voiceActive: boolean;
  sensitivity: number;
  onSensitivityChange: (value: number) => void;
  onRequestMic: () => void;
  audioSettings: AudioSettings;
  onAudioChange: (partial: Partial<AudioSettings>) => void;
  onToggleMute: () => void;
  onOpenHowToPlay: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  difficulty,
  onSelectDifficulty,
  theme,
  onToggleTheme,
  controlMode,
  onSelectControlMode,
  micStatus,
  micError,
  voiceLevel,
  voiceThreshold,
  voiceActive,
  sensitivity,
  onSensitivityChange,
  onRequestMic,
  audioSettings,
  onAudioChange,
  onToggleMute,
  onOpenHowToPlay,
}) => {
  return (
    <main className="w-full max-w-4xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10 space-y-4 sm:space-y-5">
      <div>
        <h1 className="font-arcade text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
          Tune voice detection, audio levels, flight difficulty, and display theme.
        </p>
      </div>

      {/* Difficulty */}
      <section className="arcade-panel bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <h2 className="font-arcade text-xl font-bold text-slate-900 dark:text-white">
          Flight Difficulty
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {DIFFICULTY_LIST.map((cfg) => {
            const active = difficulty === cfg.id;
            const best = loadHighScore(cfg.id);
            return (
              <button
                key={cfg.id}
                type="button"
                onClick={() => onSelectDifficulty(cfg.id)}
                className={`p-3 text-left border-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 ring-2 ring-sky-400'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-slate-900 dark:hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-arcade text-lg font-bold text-slate-900 dark:text-white">
                    {cfg.name}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                    <Trophy className="w-3 h-3" />
                    {best}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {cfg.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Voice & Controls */}
      <section className="arcade-panel bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-arcade text-xl font-bold text-slate-900 dark:text-white">
            Voice & Flight Controls
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectControlMode('voice')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-2 cursor-pointer ${
                controlMode === 'voice'
                  ? 'bg-sky-500 text-white border-slate-900 dark:border-sky-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Voice + Keys</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectControlMode('manual')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-2 cursor-pointer ${
                controlMode === 'manual'
                  ? 'bg-amber-400 text-slate-950 border-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Keys / Touch</span>
            </button>
          </div>
        </div>

        <VoiceMeter
          micStatus={micStatus}
          errorMessage={micError}
          voiceLevel={voiceLevel}
          voiceThreshold={voiceThreshold}
          voiceActive={voiceActive}
          sensitivity={sensitivity}
          onSensitivityChange={onSensitivityChange}
          onRequestMic={onRequestMic}
        />
      </section>

      {/* Audio & Appearance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <section className="arcade-panel bg-white dark:bg-slate-900 p-4 sm:p-5">
          <SoundControls
            settings={audioSettings}
            onChange={onAudioChange}
            onToggleMute={onToggleMute}
          />
        </section>

        <section className="arcade-panel bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <h2 className="font-arcade text-xl font-bold text-slate-900 dark:text-white">
            Display & App
          </h2>

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Color Theme
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {theme === 'dark' ? 'Night Arcade Mode' : 'Bright Sky Mode'}
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              className="arcade-btn flex items-center gap-1.5 px-3 py-2 bg-amber-300 dark:bg-slate-800 text-slate-950 dark:text-amber-300 text-xs font-bold cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t-2 border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onOpenHowToPlay}
              className="arcade-btn flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-sky-500" />
              <span>How to Play</span>
            </button>
            <PWAInstallButton />
          </div>
        </section>
      </div>

      {/* Honest Local Save Status */}
      <section className="arcade-panel bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-start gap-3">
        <HardDrive className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="font-arcade text-lg font-bold text-slate-900 dark:text-white leading-tight">
            Save & Account Status
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Saved locally on this device in browser storage (coins, XP, unlocked levels, missions, skins, and power-ups). No account sign-in or cloud sync is configured in this version.
          </p>
        </div>
      </section>
    </main>
  );
};
