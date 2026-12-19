import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { loadSensitivity, voiceDetector } from './audio/voiceDetector';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { GameView } from './components/GameView';
import { HomeDashboard } from './components/HomeDashboard';
import { HowToPlayModal } from './components/HowToPlayModal';
import { LevelsScreen } from './components/LevelsScreen';
import { MissionsScreen } from './components/MissionsScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SettingsScreen } from './components/SettingsScreen';
import { ShopScreen } from './components/ShopScreen';
import { ECONOMY_CONFIG } from './config/economy';
import { loadHighScore } from './game/engine';
import { useTheme } from './hooks/useTheme';
import { playerProgressStore } from './storage/playerProgress';
import {
  AudioSettings,
  ControlMode,
  DifficultyId,
  GameScreen,
  MicStatus,
  MissionConfig,
  PlaneSkinId,
  PlayerProgress,
  PowerUpId,
} from './types/game';

export default function App() {
  const { theme, toggleTheme } = useTheme();

  const [screen, setScreen] = useState<GameScreen>('menu');
  const [difficulty, setDifficulty] = useState<DifficultyId>('easy');
  const [controlMode, setControlMode] = useState<ControlMode>('voice');
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);

  const [progress, setProgress] = useState<PlayerProgress>(() => playerProgressStore.getState());
  const [selectedLevelId, setSelectedLevelId] = useState<number | null>(
    () => playerProgressStore.getState().currentLevel
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => soundEngine.getSettings());
  const [micStatus, setMicStatus] = useState<MicStatus>(() => voiceDetector.getStatus());
  const [micError, setMicError] = useState<string>(() => voiceDetector.getErrorMessage());
  const [sensitivity, setSensitivity] = useState<number>(() => loadSensitivity());

  // Live voice preview meter values for Home & Settings screens
  const [previewVoiceLevel, setPreviewVoiceLevel] = useState(0);
  const [previewVoiceThreshold, setPreviewVoiceThreshold] = useState(0.25);
  const [previewVoiceActive, setPreviewVoiceActive] = useState(false);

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

  // Poll voice meter smoothly on Home and Settings screens
  useEffect(() => {
    if (screen !== 'menu' && screen !== 'settings') return;
    let rafId = 0;
    const poll = () => {
      const reading = voiceDetector.sample();
      setPreviewVoiceLevel(reading.rawLevel);
      setPreviewVoiceThreshold(reading.threshold);
      setPreviewVoiceActive(reading.active);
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

  const handleNavigate = useCallback((target: Exclude<GameScreen, 'playing'>) => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    soundEngine.stopMusic();
    setScreen(target);
  }, []);

  const handleSelectLevel = useCallback((levelId: number | null) => {
    setSelectedLevelId(levelId);
    if (levelId !== null) {
      playerProgressStore.setCurrentLevel(levelId);
    }
  }, []);

  const handlePlayLevel = useCallback(
    async (levelId: number) => {
      soundEngine.unlock();
      voiceDetector.unlockFromGesture();
      soundEngine.playSfx('startup');
      playerProgressStore.setCurrentLevel(levelId);
      setSelectedLevelId(levelId);
      if (controlMode === 'voice') {
        await voiceDetector.requestMicrophone();
      }
      setScreen('playing');
    },
    [controlMode]
  );

  const handlePlayFreeFlight = useCallback(async () => {
    soundEngine.unlock();
    voiceDetector.unlockFromGesture();
    soundEngine.playSfx('startup');
    setSelectedLevelId(null);
    if (controlMode === 'voice') {
      await voiceDetector.requestMicrophone();
    }
    setScreen('playing');
  }, [controlMode]);

  const handleCoinCollected = useCallback((amount: number) => {
    playerProgressStore.addCoins(amount);
  }, []);

  const handleMissionProgress = useCallback((missionId: string, value: number) => {
    playerProgressStore.recordMissionProgress(missionId, value);
  }, []);

  const handleMissionCompleted = useCallback((levelId: number, mission: MissionConfig) => {
    const res = playerProgressStore.completeMission(levelId, mission.id);
    if (res.levelCompletedNow && res.unlockedLevelNow) {
      playerProgressStore.setCurrentLevel(res.unlockedLevelNow);
    }
    return {
      newlyCompleted: res.newlyCompleted,
      levelCompletedNow: res.levelCompletedNow,
    };
  }, []);

  const handleRunFinished = useCallback((score: number, survivalSeconds: number): number => {
    const xp = Math.max(
      0,
      Math.floor(score / ECONOMY_CONFIG.xpPerRunScoreDivisor) +
        Math.floor(survivalSeconds * ECONOMY_CONFIG.xpPerSecondBonus)
    );
    if (xp > 0) {
      playerProgressStore.addXp(xp);
    }
    return xp;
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

  const handlePurchasePowerUp = useCallback((powerUpId: PowerUpId, currency: 'coins' | 'xp') => {
    soundEngine.unlock();
    const res = playerProgressStore.purchasePowerUp(powerUpId, currency);
    if (res.ok) {
      soundEngine.playSfx('purchase');
    }
    return { ok: res.ok, reason: res.reason };
  }, []);

  const handleConsumePowerUp = useCallback((powerUpId: PowerUpId): boolean => {
    const res = playerProgressStore.consumePowerUp(powerUpId);
    return res.ok;
  }, []);

  const handlePurchaseExchangePack = useCallback((packId: string) => {
    soundEngine.unlock();
    const res = playerProgressStore.purchaseExchangePack(packId);
    if (res.ok) {
      soundEngine.playSfx('purchase');
    }
    return { ok: res.ok, reason: res.reason };
  }, []);

  const handleToggleTheme = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    toggleTheme();
  }, [toggleTheme]);

  const highScore = loadHighScore(difficulty);

  if (screen === 'playing') {
    return (
      <>
        <GameView
          difficulty={difficulty}
          levelId={selectedLevelId}
          progress={progress}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          controlMode={controlMode}
          onSelectControlMode={handleSelectControlMode}
          onCoinCollected={handleCoinCollected}
          onMissionProgress={handleMissionProgress}
          onMissionCompleted={handleMissionCompleted}
          onRunFinished={handleRunFinished}
          onConsumePowerUp={handleConsumePowerUp}
          onSpendReviveCoins={handleSpendReviveCoins}
          onSelectLevel={handleSelectLevel}
          onOpenLevels={() => handleNavigate('levels')}
          micStatus={micStatus}
          micError={micError}
          sensitivity={sensitivity}
          onSensitivityChange={handleSensitivityChange}
          onRequestMic={handleRequestMic}
          audioSettings={audioSettings}
          onAudioChange={handleAudioChange}
          onToggleMute={handleToggleMute}
          onReturnToMenu={() => handleNavigate('menu')}
        />
        <HowToPlayModal open={howToPlayOpen} onClose={() => setHowToPlayOpen(false)} />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-sky-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <AppHeader
        activeScreen={screen}
        progress={progress}
        theme={theme}
        onNavigate={handleNavigate}
        onToggleTheme={handleToggleTheme}
      />

      <div className="flex-1">
        {screen === 'menu' && (
          <HomeDashboard
            progress={progress}
            difficulty={difficulty}
            highScore={highScore}
            theme={theme}
            controlMode={controlMode}
            micStatus={micStatus}
            voiceLevel={previewVoiceLevel}
            voiceThreshold={previewVoiceThreshold}
            voiceActive={previewVoiceActive}
            onSelectControlMode={handleSelectControlMode}
            onRequestMic={handleRequestMic}
            onPlayLevel={(id) => void handlePlayLevel(id)}
            onPlayFreeFlight={() => void handlePlayFreeFlight()}
            onOpenLevels={() => handleNavigate('levels')}
            onOpenMissions={() => handleNavigate('missions')}
            onOpenShop={() => handleNavigate('shop')}
          />
        )}

        {screen === 'levels' && (
          <LevelsScreen
            progress={progress}
            onSelectLevel={(id) => playerProgressStore.setCurrentLevel(id)}
            onPlayLevel={(id) => void handlePlayLevel(id)}
          />
        )}

        {screen === 'missions' && (
          <MissionsScreen
            progress={progress}
            onPlayLevel={(id) => void handlePlayLevel(id)}
          />
        )}

        {screen === 'shop' && (
          <ShopScreen
            progress={progress}
            theme={theme}
            onPurchaseSkin={handlePurchaseSkin}
            onEquipSkin={handleEquipSkin}
            onPurchasePowerUp={handlePurchasePowerUp}
            onPurchaseExchangePack={handlePurchaseExchangePack}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            difficulty={difficulty}
            onSelectDifficulty={handleSelectDifficulty}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            controlMode={controlMode}
            onSelectControlMode={handleSelectControlMode}
            micStatus={micStatus}
            micError={micError}
            voiceLevel={previewVoiceLevel}
            voiceThreshold={previewVoiceThreshold}
            voiceActive={previewVoiceActive}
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
          />
        )}
      </div>

      <BottomNav activeScreen={screen} onNavigate={handleNavigate} />
      <HowToPlayModal open={howToPlayOpen} onClose={() => setHowToPlayOpen(false)} />
      <OfflineIndicator />
    </div>
  );
}
