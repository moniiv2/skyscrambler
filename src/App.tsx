import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { loadSensitivity, voiceDetector } from './audio/voiceDetector';
import { GameView } from './components/GameView';
import { HowToPlayModal } from './components/HowToPlayModal';
import { MainMenu } from './components/MainMenu';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useTheme } from './hooks/useTheme';
import {
  AudioSettings,
  ControlMode,
  DifficultyId,
  GameScreen,
  MicStatus,
} from './types/game';

export default function App() {
  const { theme, toggleTheme } = useTheme();

  const [screen, setScreen] = useState<GameScreen>('menu');
  const [difficulty, setDifficulty] = useState<DifficultyId>('easy');
  const [controlMode, setControlMode] = useState<ControlMode>('voice');
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);

  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => soundEngine.getSettings());
  const [micStatus, setMicStatus] = useState<MicStatus>(() => voiceDetector.getStatus());
  const [micError, setMicError] = useState<string>(() => voiceDetector.getErrorMessage());
  const [sensitivity, setSensitivity] = useState<number>(() => loadSensitivity());

  // Menu live voice preview meter values
  const [menuVoiceLevel, setMenuVoiceLevel] = useState(0);
  const [menuVoiceThreshold, setMenuVoiceThreshold] = useState(0.25);
  const [menuVoiceActive, setMenuVoiceActive] = useState(false);

  useEffect(() => {
    const unsub = voiceDetector.subscribe((status, err) => {
      setMicStatus(status);
      setMicError(err);
    });
    return unsub;
  }, []);

  // Poll voice meter smoothly only while on Main Menu (GameView polls inside its own RAF loop)
  useEffect(() => {
    if (screen !== 'menu') return;
    let rafId = 0;
    const poll = () => {
      const reading = voiceDetector.sample();
      setMenuVoiceLevel(reading.rawLevel);
      setMenuVoiceThreshold(reading.threshold);
      setMenuVoiceActive(reading.active);
      rafId = window.requestAnimationFrame(poll);
    };
    rafId = window.requestAnimationFrame(poll);
    return () => window.cancelAnimationFrame(rafId);
  }, [screen]);

  const handleRequestMic = useCallback(async () => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    await voiceDetector.requestMicrophone();
  }, []);

  const handleSensitivityChange = useCallback((value: number) => {
    setSensitivity(value);
    voiceDetector.setSensitivity(value);
  }, []);

  const handleAudioChange = useCallback((partial: Partial<AudioSettings>) => {
    soundEngine.unlock();
    const updated = soundEngine.updateSettings(partial);
    setAudioSettings(updated);
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const updated = soundEngine.toggleMute();
    setAudioSettings(updated);
  }, []);

  const handleSelectDifficulty = useCallback((id: DifficultyId) => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    setDifficulty(id);
  }, []);

  const handleSelectControlMode = useCallback((mode: ControlMode) => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    setControlMode(mode);
    if (mode === 'manual') {
      voiceDetector.stop();
    } else if (voiceDetector.getStatus() === 'idle' || voiceDetector.getStatus() === 'disconnected') {
      void voiceDetector.requestMicrophone();
    }
  }, []);

  const handleStartGame = useCallback(async () => {
    soundEngine.unlock();
    soundEngine.playSfx('startup');
    if (controlMode === 'voice') {
      await voiceDetector.requestMicrophone();
    }
    setScreen('playing');
  }, [controlMode]);

  const handleReturnToMenu = useCallback(() => {
    soundEngine.stopMusic();
    setScreen('menu');
  }, []);

  return (
    <>
      {screen === 'menu' ? (
        <MainMenu
          difficulty={difficulty}
          onSelectDifficulty={handleSelectDifficulty}
          controlMode={controlMode}
          onSelectControlMode={handleSelectControlMode}
          theme={theme}
          onToggleTheme={() => {
            soundEngine.unlock();
            soundEngine.playSfx('click');
            toggleTheme();
          }}
          micStatus={micStatus}
          micError={micError}
          voiceLevel={menuVoiceLevel}
          voiceThreshold={menuVoiceThreshold}
          voiceActive={menuVoiceActive}
          sensitivity={sensitivity}
          onSensitivityChange={handleSensitivityChange}
          onRequestMic={handleRequestMic}
          audioSettings={audioSettings}
          onAudioChange={handleAudioChange}
          onToggleMute={handleToggleMute}
          onOpenHowToPlay={() => {
            soundEngine.unlock();
            soundEngine.playSfx('click');
            setHowToPlayOpen(true);
          }}
          onStartGame={handleStartGame}
        />
      ) : (
        <GameView
          difficulty={difficulty}
          theme={theme}
          onToggleTheme={() => {
            soundEngine.unlock();
            soundEngine.playSfx('click');
            toggleTheme();
          }}
          controlMode={controlMode}
          onSelectControlMode={handleSelectControlMode}
          micStatus={micStatus}
          micError={micError}
          sensitivity={sensitivity}
          onSensitivityChange={handleSensitivityChange}
          onRequestMic={handleRequestMic}
          audioSettings={audioSettings}
          onAudioChange={handleAudioChange}
          onToggleMute={handleToggleMute}
          onReturnToMenu={handleReturnToMenu}
        />
      )}

      <HowToPlayModal open={howToPlayOpen} onClose={() => setHowToPlayOpen(false)} />
      <OfflineIndicator />
    </>
  );
}
