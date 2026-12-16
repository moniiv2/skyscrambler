import React from 'react';
import { Mic, MicOff, AlertTriangle } from 'lucide-react';
import { MicStatus } from '../types/game';

interface VoiceMeterProps {
  micStatus: MicStatus;
  errorMessage?: string;
  voiceLevel: number; // 0..1
  voiceThreshold: number; // 0..1
  voiceActive: boolean;
  sensitivity: number; // 10..100
  onSensitivityChange: (value: number) => void;
  onRequestMic: () => void;
  compact?: boolean;
}

const STATUS_LABELS: Record<MicStatus, string> = {
  idle: 'Mic Off',
  requesting: 'Connecting...',
  listening: 'Mic Live',
  denied: 'Mic Blocked',
  unavailable: 'No Mic Found',
  insecure: 'HTTPS Needed',
  disconnected: 'Disconnected',
  error: 'Mic Error',
};

export const VoiceMeter: React.FC<VoiceMeterProps> = ({
  micStatus,
  errorMessage,
  voiceLevel,
  voiceThreshold,
  voiceActive,
  sensitivity,
  onSensitivityChange,
  onRequestMic,
  compact = false,
}) => {
  const isListening = micStatus === 'listening';
  const hasIssue =
    micStatus === 'denied' ||
    micStatus === 'unavailable' ||
    micStatus === 'insecure' ||
    micStatus === 'disconnected' ||
    micStatus === 'error';

  const percent = Math.min(100, Math.round(voiceLevel * 100));
  const thresholdPercent = Math.min(95, Math.max(5, Math.round(voiceThreshold * 100)));

  const compactLabel = isListening
    ? voiceActive
      ? 'Voice'
      : 'Silent'
    : STATUS_LABELS[micStatus];

  const fullStatusLabel = isListening
    ? voiceActive
      ? 'Mic Active · Voice Detected'
      : 'Mic Active · Silence'
    : STATUS_LABELS[micStatus];

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <button
          type="button"
          onClick={onRequestMic}
          title={
            isListening
              ? voiceActive
                ? 'Microphone active: voice detected'
                : 'Microphone active: waiting for voice'
              : 'Enable microphone'
          }
          className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-semibold border-2 border-slate-900 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isListening
              ? voiceActive
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-sky-100 dark:bg-slate-800 text-slate-900 dark:text-sky-300'
              : 'bg-amber-100 dark:bg-slate-800 text-slate-900 dark:text-amber-300'
          }`}
        >
          {isListening ? <Mic className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : <MicOff className="w-3 h-3 sm:w-3.5 sm:h-3.5" />}
          <span>{compactLabel}</span>
        </button>

        <div
          className="relative w-14 sm:w-28 h-3.5 sm:h-4 bg-slate-200 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-600 overflow-hidden shrink-0"
          aria-label={`Voice level ${percent}%`}
        >
          <div
            className={`h-full ${
              voiceActive ? 'bg-emerald-500' : 'bg-sky-500'
            }`}
            style={{ width: `${percent}%` }}
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-rose-500"
            style={{ left: `${thresholdPercent}%` }}
            title="Voice activation threshold"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isListening ? (
            <Mic
              className={`w-4 h-4 shrink-0 ${
                voiceActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-sky-600 dark:text-sky-400'
              }`}
            />
          ) : hasIssue ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          ) : (
            <MicOff className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          )}
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {fullStatusLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={onRequestMic}
          disabled={micStatus === 'requesting'}
          className={`arcade-btn px-3 py-1.5 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer ${
            isListening
              ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
              : 'bg-sky-500 text-white hover:bg-sky-400'
          }`}
        >
          {micStatus === 'requesting'
            ? 'Requesting...'
            : isListening
              ? 'Mic Active'
              : 'Enable Microphone'}
        </button>
      </div>

      {/* Live audio level meter with threshold pin */}
      <div>
        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-1">
          <span>
            {!isListening
              ? 'Enable mic to test your voice'
              : voiceActive
                ? 'Voice Detected — Climbing!'
                : 'Silence — Plane Descends'}
          </span>
          <span className="font-mono-tabular">{percent}%</span>
        </div>
        <div
          className="relative w-full h-5 bg-slate-200 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-600 overflow-hidden"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Live microphone volume meter"
        >
          <div
            className={`h-full ${
              voiceActive ? 'bg-emerald-500' : 'bg-sky-500'
            }`}
            style={{ width: `${percent}%` }}
          />
          <div
            className="absolute top-0 bottom-0 w-1 bg-rose-500"
            style={{ left: `${thresholdPercent}%` }}
            title="Activation threshold"
          />
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
          Red line marks the climb threshold. Processed locally in your browser — never recorded.
        </p>
      </div>

      {/* Sensitivity slider */}
      <div>
        <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          <label htmlFor="mic-sensitivity-slider">Mic Sensitivity</label>
          <span className="font-mono-tabular">{sensitivity}%</span>
        </div>
        <input
          id="mic-sensitivity-slider"
          type="range"
          min={10}
          max={100}
          step={1}
          value={sensitivity}
          onChange={(e) => onSensitivityChange(Number(e.target.value))}
          className="w-full accent-sky-500 cursor-pointer h-2"
        />
        <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
          <span>Noisy Room</span>
          <span>Quiet Room</span>
        </div>
      </div>

      {hasIssue && errorMessage && (
        <div className="p-2.5 text-xs bg-amber-50 dark:bg-amber-950/50 border-2 border-amber-500 text-amber-900 dark:text-amber-200">
          {errorMessage}
        </div>
      )}
    </div>
  );
};
