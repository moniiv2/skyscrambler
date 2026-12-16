import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { loadSensitivity, voiceDetector } from './audio/voiceDetector';
import { GameView } from './components/GameView';
import { HowToPlayModal } from './components/HowToPlayModal';
import { MainMenu } from './components/MainMenu';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ShopScreen } from './components/ShopScreen';
import { ECONOMY_CONFIG } from './config/economy';
import { useTheme } from './hooks/useTheme';
import { playerProgressStore } from './storage/playerProgress';
import {
  AudioSettings,
  ControlMode,
  DifficultyId,
  GameScreen,
  MicStatus,
  PlaneSkinId,
  PlayerProgress,
} from './types/game';

export default function App() {
  const { theme, toggleTheme } = useTheme();

  const [screen, setScreen] = useState<GameScreen>('menu');
  const [difficulty, setDifficulty] = useState<DifficultyId>('easy');
  const [controlMode, setControlMode] = useState<ControlMode>('voice');
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);

  const [progress, setProgress] = useState<PlayerProgress>(() => playerProgressStore.getState());
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => soundEngine.getSettings());
  const [micStatus, setMicStatus] = useState<MicStatus>(() => voiceDetector.getStatus());
  const [micError, setMicError] = useState<string>(() => voiceDetector.getErrorMessage());
  const [sensitivity, setSensitivity] = useState<number>(() => loadSensitivity());

  // Menu live voice preview meter values
  const [menuVoiceLevel, setMenuVoiceLevel] = useState(0);
  const [menuVoiceThreshold, setMenuVoiceThreshold] = useState(0.25);
  const [menuVoiceActive, setMenuVoiceActive] = useState(false);

  useEffect(() => {
    const unsubMic = voiceDetector.subscribe((status, err) => {
      setMicStatus(status);
      setMicError(err);
    });
    const unsubProgress = playerProgressStore.subscribe((next) => {
      setProgress(next);
    });
    return () => {
      unsubMic();
      unsubProgress();
    };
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
    voiceDetector.unlockFromGesture();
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
      voiceDetector.unlockFromGesture();
      void voiceDetector.requestMicrophone();
    }
  }, []);

  const handleStartGame = useCallback(async () => {
    soundEngine.unlock();
    voiceDetector.unlockFromGesture();
    soundEngine.playSfx('startup');
    if (controlMode === 'voice') {
      await voiceDetector.requestMicrophone();
    }
    setScreen('playing');
  }, [controlMode]);

  const handleOpenShop = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    setScreen('shop');
  }, []);

  const handleReturnToMenu = useCallback(() => {
    soundEngine.stopMusic();
    setScreen('menu');
  }, []);

  const handleCoinCollected = useCallback((amount: number) => {
    playerProgressStore.addCoins(amount);
  }, []);

  const handleSpendReviveCoins = useCallback((): boolean => {
    const res = playerProgressStore.spendCoinsForRevive(ECONOMY_CONFIG.reviveCost);
    return res.ok;
  }, []);

  const handlePurchaseSkin = useCallback((skinId: PlaneSkinId) => {
    soundEngine.unlock();
    const res = playerProgressStore.purchaseSkin(skinId);
    if (res.ok) {
      soundEngine.playSfx('purchase');
    }
    return { ok: res.ok, reason: res.reason };
  }, []);

  const handleEquipSkin = useCallback((skinId: PlaneSkinId) => {
    soundEngine.unlock();
    const res = playerProgressStore.equipSkin(skinId);
    if (res.ok) {
      soundEngine.playSfx('click');
    }
  }, []);

  const handleToggleTheme = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    toggleTheme();
  }, [toggleTheme]);

  return (
    <>
      {screen === 'menu' ? (
        <MainMenu
          difficulty={difficulty}
          onSelectDifficulty={handleSelectDifficulty}
          controlMode={controlMode}
          onSelectControlMode={handleSelectControlMode}
          theme={theme}
          onToggleTheme={handleToggleTheme}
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
          onOpenShop={handleOpenShop}
          onStartGame={handleStartGame}
          progress={progress}
        />
      ) : screen === 'shop' ? (
        <ShopScreen
          progress={progress}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onPurchaseSkin={handlePurchaseSkin}
          onEquipSkin={handleEquipSkin}
          onBack={handleReturnToMenu}
        />
      ) : (
        <GameView
          difficulty={difficulty}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          controlMode={controlMode}
          onSelectControlMode={handleSelectControlMode}
          skinId={progress.equippedSkin}
          totalCoins={progress.coins}
          onCoinCollected={handleCoinCollected}
          onSpendReviveCoins={handleSpendReviveCoins}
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
