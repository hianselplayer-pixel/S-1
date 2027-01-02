/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './game/GameEngine';
import { generateUpgradeOptions } from './game/upgrades';
import { sound } from './utils/audio';
import { GameState, GameStats, MetaUpgrades, UpgradeOption } from './types/game';
import { TopBar } from './components/TopBar';
import { HUD } from './components/HUD';
import { UpgradeModal } from './components/UpgradeModal';
import { GameOverModal } from './components/GameOverModal';
import { HangarModal } from './components/HangarModal';
import { CodexModal } from './components/CodexModal';
import { TitleMenu } from './components/TitleMenu';
import { VirtualControls } from './components/VirtualControls';
import { GachaModal } from './components/GachaModal';
import { SaveModal } from './components/SaveModal';
import { WorldMapModal } from './components/WorldMapModal';
import { NeuralNetModal } from './components/NeuralNetModal';
import { AchievementsModal } from './components/AchievementsModal';
import { NeuralConfig, loadNeuralConfig, saveNeuralConfig, sharedSerpentBrain } from './game/neuralNet';
import {
  countClaimableAchievements,
  loadClaimedAchievements,
  saveClaimedAchievements,
} from './game/achievements';
import { GachaInventory } from './types/gacha';
import {
  DEFAULT_INVENTORY,
  calculateCombatPower,
  getCombinedGachaStats,
  SERPENT_AVATARS,
} from './game/gachaCatalog';
import {
  CareerStats,
  DEFAULT_CAREER,
  DEFAULT_META,
  RunSnapshot,
  SaveDataBundle,
  SaveSlotSummary,
  deleteSlot,
  exportSaveToJsonFile,
  listSaveSlots,
  loadAutoSave,
  loadFromSlot,
  parseImportedSave,
  saveAutoSave,
  saveToSlot,
} from './utils/saveSystem';
import {
  CloudUser,
  downloadCloudSave,
  isCloudConfigured,
  pickBetterSave,
  signInEmail,
  signInWithGoogle,
  signOutCloud,
  signUpEmail,
  subscribeAuth,
  uploadCloudSave,
  downloadGlobalNeuralNet,
  uploadGlobalNeuralNet,
} from './utils/cloudSync';

function detectDefaultControlMode(): 'PC' | 'MOBILE' {
  if (typeof window === 'undefined') return 'PC';
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent);
  const coarseOnly =
    Boolean(window.matchMedia?.('(pointer: coarse)').matches) &&
    !Boolean(window.matchMedia?.('(pointer: fine)').matches);
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const shortTouchLandscape = hasTouch && window.innerHeight <= 540;
  return uaMobile || coarseOnly || shortTouchLandscape ? 'MOBILE' : 'PC';
}

export default function App() {
  const initialSave = useRef<SaveDataBundle | null>(null);
  if (!initialSave.current) {
    initialSave.current = loadAutoSave();
  }

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [isMuted, setIsMuted] = useState<boolean>(sound.getMuted());
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);
  const [showWorldMap, setShowWorldMap] = useState<boolean>(false);
  const [showNeuralModal, setShowNeuralModal] = useState<boolean>(false);
  const [showAchievementsModal, setShowAchievementsModal] = useState<boolean>(false);
  const [claimedAchievements, setClaimedAchievements] = useState<string[]>(() => loadClaimedAchievements());
  const [neuralConfig, setNeuralConfig] = useState<NeuralConfig>(() => loadNeuralConfig());
  const [aiAutoPilotLive, setAiAutoPilotLive] = useState<boolean>(false);
  const [controlMode, setControlMode] = useState<'PC' | 'MOBILE'>(() => detectDefaultControlMode());
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<string>(
    isCloudConfigured() ? '未綁定帳號（僅本機存檔）' : '離線本機存檔模式'
  );
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const cloudUploadTimerRef = useRef<number | null>(null);
  const [autoOptimalUpgrade, setAutoOptimalUpgrade] = useState<boolean>(false);
  const autoUpgradeRef = useRef<boolean>(false);
  useEffect(() => {
    autoUpgradeRef.current = autoOptimalUpgrade;
  }, [autoOptimalUpgrade]);
  const [lastSavedAt, setLastSavedAt] = useState<string>(initialSave.current.savedAt);
  const [saveSlots, setSaveSlots] = useState<SaveSlotSummary[]>(() => listSaveSlots());

  const [scrapCount, setScrapCount] = useState<number>(initialSave.current.scrapCount);
  const [unlockedStage, setUnlockedStage] = useState<number>(initialSave.current.unlockedStage);
  const [selectedStage, setSelectedStage] = useState<number>(initialSave.current.selectedStage);
  const [metaUpgrades, setMetaUpgrades] = useState<MetaUpgrades>(initialSave.current.metaUpgrades);
  const [gachaInventory, setGachaInventory] = useState<GachaInventory>(initialSave.current.gachaInventory);
  const [careerStats, setCareerStats] = useState<CareerStats>(initialSave.current.careerStats);
  const [activeRun, setActiveRun] = useState<RunSnapshot | null>(initialSave.current.activeRun);

  // Calculate live gear bonuses & CP
  const combatPower = calculateCombatPower(gachaInventory);
  const combinedGachaStats = getCombinedGachaStats(gachaInventory);
  const currentAvatar = SERPENT_AVATARS[gachaInventory.equippedAvatar] || SERPENT_AVATARS.vanguard_striker;

  // Upgrade drafting
  const [upgradeOptions, setUpgradeOptions] = useState<UpgradeOption[]>([]);
  const [rerollsAvailable, setRerollsAvailable] = useState<number>(2);

  // Game End stats
  const [finalStats, setFinalStats] = useState<GameStats | null>(null);
  const [isVictory, setIsVictory] = useState<boolean>(false);
  const [scrapsEarnedInRun, setScrapsEarnedInRun] = useState<number>(0);

  // Engine & Canvas refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [, setTick] = useState<number>(0); // For HUD re-renders

  // Build current SaveDataBundle (optionally capturing live engine state)
  const buildCurrentBundle = useCallback(
    (overrideRun?: RunSnapshot | null): SaveDataBundle => {
      const liveRun =
        overrideRun !== undefined
          ? overrideRun
          : (gameState === 'PLAYING' || gameState === 'UPGRADING') && engineRef.current
          ? engineRef.current.exportRunSnapshot()
          : activeRun;

      return {
        version: 2,
        savedAt: new Date().toISOString(),
        scrapCount,
        unlockedStage,
        selectedStage,
        metaUpgrades,
        gachaInventory,
        careerStats,
        activeRun: liveRun,
      };
    },
    [gameState, activeRun, scrapCount, unlockedStage, selectedStage, metaUpgrades, gachaInventory, careerStats]
  );

  const persistNow = useCallback(
    (overrideRun?: RunSnapshot | null) => {
      const bundle = buildCurrentBundle(overrideRun);
      if (saveAutoSave(bundle)) {
        setLastSavedAt(bundle.savedAt);
        if (overrideRun !== undefined) {
          setActiveRun(overrideRun);
        } else if (bundle.activeRun) {
          setActiveRun(bundle.activeRun);
        }
      }
      if (cloudUser) {
        if (cloudUploadTimerRef.current) window.clearTimeout(cloudUploadTimerRef.current);
        cloudUploadTimerRef.current = window.setTimeout(() => {
          setCloudSyncStatus('⏳ 雲端同步中...');
          uploadCloudSave(cloudUser.uid, bundle)
            .then(() => setCloudSyncStatus('🟢 雲端已同步'))
            .catch(() => setCloudSyncStatus('🟡 離線排隊中（連網自動同步）'));
        }, 700);
      }
    },
    [buildCurrentBundle, cloudUser]
  );

  // Listen for native PWA install prompt (Chrome / Edge / Android)
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstallPwa = useCallback(async () => {
    if (!deferredInstallPrompt) return;
    try {
      await deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
    } catch {
      // ignore dismissed prompt
    } finally {
      setDeferredInstallPrompt(null);
    }
  }, [deferredInstallPrompt]);

  // Subscribe to Firebase Auth & automatically reconcile cloud save across devices
  useEffect(() => {
    const unsub = subscribeAuth((user) => {
      setCloudUser(user);
      if (!user) {
        setCloudSyncStatus(isCloudConfigured() ? '未綁定帳號（僅本機存檔）' : '離線本機存檔模式');
        return;
      }
      setCloudSyncStatus('⏳ 正在檢查雲端存檔...');
      downloadCloudSave(user.uid)
        .then((cloudBundle) => {
          const localBundle = loadAutoSave();
          const { chosen, source } = pickBetterSave(localBundle, cloudBundle);
          if (source === 'cloud') {
            setScrapCount(chosen.scrapCount);
            setUnlockedStage(chosen.unlockedStage);
            setSelectedStage(chosen.selectedStage);
            setMetaUpgrades(chosen.metaUpgrades);
            setGachaInventory(chosen.gachaInventory);
            setCareerStats(chosen.careerStats);
            setActiveRun(chosen.activeRun);
            saveAutoSave(chosen);
            setLastSavedAt(chosen.savedAt);
            setCloudSyncStatus('🟢 已從雲端同步最新進度');
          } else {
            uploadCloudSave(user.uid, localBundle)
              .then(() => setCloudSyncStatus('🟢 雲端已同步'))
              .catch(() => setCloudSyncStatus('🟡 離線排隊中（連網自動同步）'));
          }
        })
        .catch(() => {
          setCloudSyncStatus('🟡 離線模式（連網自動同步）');
        });
    });
    return unsub;
  }, []);

  const handleForceCloudSync = useCallback(async () => {
    if (!cloudUser) return;
    setCloudSyncStatus('⏳ 雲端雙向同步中...');
    const localBundle = buildCurrentBundle();
    const cloudBundle = await downloadCloudSave(cloudUser.uid);
    const { chosen, source } = pickBetterSave(localBundle, cloudBundle);
    if (source === 'cloud') {
      setScrapCount(chosen.scrapCount);
      setUnlockedStage(chosen.unlockedStage);
      setSelectedStage(chosen.selectedStage);
      setMetaUpgrades(chosen.metaUpgrades);
      setGachaInventory(chosen.gachaInventory);
      setCareerStats(chosen.careerStats);
      setActiveRun(chosen.activeRun);
      saveAutoSave(chosen);
      setLastSavedAt(chosen.savedAt);
    } else {
      await uploadCloudSave(cloudUser.uid, localBundle);
    }
    setCloudSyncStatus('🟢 雲端已同步');
  }, [cloudUser, buildCurrentBundle]);

  // Sync control mode into active engine cleanly
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setControlMode(controlMode);
    }
  }, [controlMode]);

  // Sync Neural Network config & pull global shared brain on mount
  const handleUpdateNeuralConfig = useCallback((next: NeuralConfig) => {
    setNeuralConfig(next);
    saveNeuralConfig(next);
    if (engineRef.current) {
      engineRef.current.neuralConfig = next;
    }
  }, []);

  const handleSyncGlobalNeuralNet = useCallback(async (): Promise<string> => {
    try {
      const remote = await downloadGlobalNeuralNet();
      const merged = sharedSerpentBrain.mergeGlobal(remote);
      const snap = sharedSerpentBrain.exportSnapshot();
      if (!remote || snap.generation > remote.generation || snap.bestFitness > remote.bestFitness) {
        await uploadGlobalNeuralNet({ ...snap, contributors: Math.max(snap.contributors, (remote?.contributors || 0) + 1) });
        return `🌐 已上傳最新進化權重至世界神經網路（Gen #${snap.generation}）`;
      }
      return merged
        ? `🌐 已吸收全球最強神經網路（Gen #${snap.generation} · 適應度 ${snap.bestFitness.toFixed(1)}）`
        : `🌐 已與世界神經網路同步完成（Gen #${snap.generation}）`;
    } catch {
      return '🟡 本機神經網路模式（連網後自動與世界同步）';
    }
  }, []);

  useEffect(() => {
    handleSyncGlobalNeuralNet();
  }, [handleSyncGlobalNeuralNet]);

  // Auto-persist account & career changes
  useEffect(() => {
    const bundle = buildCurrentBundle();
    if (saveAutoSave(bundle)) {
      setLastSavedAt(bundle.savedAt);
    }
    if (engineRef.current) {
      engineRef.current.equippedAvatar = gachaInventory.equippedAvatar;
    }
  }, [metaUpgrades, scrapCount, unlockedStage, selectedStage, gachaInventory, careerStats]);

  // Periodic mid-run auto-save every 8 seconds + beforeunload protection
  useEffect(() => {
    if (gameState !== 'PLAYING' && gameState !== 'UPGRADING') return;
    const interval = setInterval(() => {
      if (engineRef.current && engineRef.current.isRunning) {
        persistNow(engineRef.current.exportRunSnapshot());
      }
    }, 8000);
    const onBeforeUnload = () => {
      if (engineRef.current && engineRef.current.isRunning) {
        saveAutoSave(buildCurrentBundle(engineRef.current.exportRunSnapshot()));
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [gameState, persistNow, buildCurrentBundle]);

  // Sync canvas size cleanly to its parent container (works for both slim mobile TopBar and desktop TopBar)
  const updateCanvasSize = useCallback(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const parent = canvas.parentElement;
    canvas.width = parent ? parent.clientWidth : window.innerWidth;
    canvas.height = parent ? parent.clientHeight : window.innerHeight - 53;
  }, []);

  useEffect(() => {
    window.addEventListener('resize', updateCanvasSize);
    const parent = canvasRef.current?.parentElement;
    let ro: ResizeObserver | null = null;
    if (parent && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateCanvasSize());
      ro.observe(parent);
    }
    const raf = requestAnimationFrame(() => updateCanvasSize());
    return () => {
      window.removeEventListener('resize', updateCanvasSize);
      ro?.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [updateCanvasSize, controlMode]);

  // Global World Map Hotkey (M key works even with Chinese IME active, Esc closes map; NEVER pauses movement!)
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (gameState !== 'PLAYING') return;
      if (e.code === 'KeyM' || e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setShowWorldMap((prev) => !prev);
      } else if (e.key === 'Escape' && showWorldMap) {
        e.preventDefault();
        setShowWorldMap(false);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [gameState, showWorldMap]);

  // Handle Level Up (supports Auto-Optimal Upgrade when enabled!)
  const handleLevelUp = useCallback(() => {
    if (!engineRef.current) return;
    const engine = engineRef.current;
    const options = generateUpgradeOptions(engine);
    if ((autoUpgradeRef.current || engine.aiAutoPilot) && options.length > 0) {
      const tierScore: Record<string, number> = { neon: 60, crimson: 50, gold: 40, purple: 30, blue: 20, white: 10 };
      const best = [...options].sort((a, b) => {
        const sa = (tierScore[a.tierRarity || 'white'] || 10) + (a.starLevel || 1) * 3 + (a.isWeaponRune ? 8 : 0);
        const sb = (tierScore[b.tierRarity || 'white'] || 10) + (b.starLevel || 1) * 3 + (b.isWeaponRune ? 8 : 0);
        return sb - sa;
      })[0];
      best.apply();
      engine.isPaused = false;
      engine.actionBanner = {
        text: `${engine.aiAutoPilot ? '🤖 AI代打自動升級' : '🤖 自動最優升級'}：已選擇【${best.title} ★${best.starLevel || 1}】`,
        color: '#34d399',
        timer: 1.5,
        maxTimer: 1.5,
      };
      return;
    }
    setUpgradeOptions(options);
    setGameState('UPGRADING');
  }, []);

  // Handle Game Over
  const handleGameOver = useCallback((victory: boolean) => {
    if (!engineRef.current) return;
    const engine = engineRef.current;
    const stats = { ...engine.stats };
    const earned = engine.scrap;

    setFinalStats(stats);
    setIsVictory(victory);
    setScrapsEarnedInRun(earned);
    setScrapCount((prev) => prev + earned);
    setActiveRun(null); // Run completed, clear active checkpoint
    setCareerStats((prev) => ({
      totalKills: prev.totalKills + stats.kills,
      totalRuns: prev.totalRuns + 1,
      totalVictories: prev.totalVictories + (victory ? 1 : 0),
      bestScore: Math.max(prev.bestScore, engine.score),
      totalReactions: prev.totalReactions + (stats.elementalReactionsTriggered || 0),
      totalRelays: prev.totalRelays + (stats.relaysCaptured || 0),
    }));
    if (victory) {
      const nextStage = engine.stageNumber + 1;
      setUnlockedStage((prev) => Math.max(prev, nextStage));
      setSelectedStage(nextStage);
    }
    engine.stop();
    setShowWorldMap(false);
    setIsPaused(false);
    setGameState('GAME_OVER');
  }, []);

  // Start / Restart Run (optionally restoring from a saved RunSnapshot)
  const startRun = useCallback(
    (resumeSnapshot?: RunSnapshot | null) => {
      if (!canvasRef.current) return;
      updateCanvasSize();

      if (engineRef.current) {
        engineRef.current.stop();
      }

      const engine = new GameEngine(canvasRef.current, metaUpgrades, combinedGachaStats, gachaInventory.equippedAvatar);
      engine.setControlMode(controlMode);
      engine.neuralConfig = neuralConfig;
      engine.aiAutoPilot = neuralConfig.autoPilotOnStart;
      setAiAutoPilotLive(neuralConfig.autoPilotOnStart);
      engine.onNeuralBrainImproved = () => {
        uploadGlobalNeuralNet(sharedSerpentBrain.exportSnapshot()).catch(() => {});
      };
      engine.onStageAdvance = (newStage: number) => {
        setUnlockedStage((prev) => Math.max(prev, newStage));
        setSelectedStage(newStage);
      };
      if (resumeSnapshot) {
        engine.restoreRunSnapshot(resumeSnapshot);
      } else {
        engine.setStage(selectedStage);
      }
      engine.onLevelUp = handleLevelUp;
      engine.onGameOver = handleGameOver;
      engine.onToggleWorldMap = () => {
        setShowWorldMap((prev) => !prev);
      };
      engine.onFloorChange = (newFloor: number) => {
        setUnlockedStage((prev) => Math.max(prev, newFloor));
        setSelectedStage(newFloor);
        persistNow(engine.exportRunSnapshot());
      };
      engineRef.current = engine;

      setRerollsAvailable(2);
      setGameState('PLAYING');
      setIsPaused(false);
      engine.start();
    },
    [metaUpgrades, combinedGachaStats, gachaInventory.equippedAvatar, selectedStage, controlMode, handleLevelUp, handleGameOver, updateCanvasSize, persistNow]
  );

  // Apply loaded bundle from a save slot or JSON file
  const applyLoadedBundle = useCallback((bundle: SaveDataBundle) => {
    if (engineRef.current && engineRef.current.isRunning) {
      engineRef.current.stop();
    }
    setScrapCount(bundle.scrapCount);
    setUnlockedStage(bundle.unlockedStage);
    setSelectedStage(bundle.selectedStage);
    setMetaUpgrades(bundle.metaUpgrades);
    setGachaInventory(bundle.gachaInventory);
    setCareerStats(bundle.careerStats);
    setActiveRun(bundle.activeRun);
    saveAutoSave(bundle);
    setLastSavedAt(bundle.savedAt);
    setGameState('TITLE_MENU');
  }, []);

  const handleOpenSaveModal = () => {
    if (gameState === 'PLAYING' && engineRef.current && !engineRef.current.isPaused) {
      engineRef.current.isPaused = true;
      setIsPaused(true);
    }
    setSaveSlots(listSaveSlots());
    setShowSaveModal(true);
  };

  const handleCloseSaveModal = () => {
    setShowSaveModal(false);
  };

  const handleResetAllData = () => {
    if (engineRef.current && engineRef.current.isRunning) {
      engineRef.current.stop();
    }
    const fresh: SaveDataBundle = {
      version: 2,
      savedAt: new Date().toISOString(),
      scrapCount: 5000,
      unlockedStage: 1,
      selectedStage: 1,
      metaUpgrades: DEFAULT_META,
      gachaInventory: DEFAULT_INVENTORY,
      careerStats: DEFAULT_CAREER,
      activeRun: null,
    };
    applyLoadedBundle(fresh);
  };

  // Upgrade Selection
  const handleSelectUpgrade = (option: UpgradeOption) => {
    option.apply();
    if (engineRef.current) {
      engineRef.current.isPaused = false;
    }
    setGameState('PLAYING');
  };

  // Reroll Options
  const handleReroll = () => {
    if (rerollsAvailable <= 0 || !engineRef.current) return;
    setRerollsAvailable((prev) => prev - 1);
    sound.playPickup();
    const options = generateUpgradeOptions(engineRef.current);
    setUpgradeOptions(options);
  };

  // Toggle Mute
  const handleToggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  // Toggle Pause
  const handleTogglePause = () => {
    if (!engineRef.current || gameState !== 'PLAYING') return;
    const nextPaused = !engineRef.current.isPaused;
    engineRef.current.isPaused = nextPaused;
    setIsPaused(nextPaused);
  };

  // TopBar navigation (auto-saves active run before leaving battlefield!)
  const handleNavigate = (dest: GameState) => {
    if (engineRef.current && engineRef.current.isRunning) {
      persistNow(engineRef.current.exportRunSnapshot());
      engineRef.current.stop();
    }
    setGameState(dest);
  };

  // Meta upgrade purchasing
  const handleHangarUpgrade = (key: keyof MetaUpgrades, cost: number) => {
    if (scrapCount < cost) return;
    setScrapCount((prev) => prev - cost);
    setMetaUpgrades((prev) => ({
      ...prev,
      [key]: (prev[key] as number) + 1,
    }));
    sound.playPickup();
  };

  const handleResetHangar = () => {
    setMetaUpgrades(DEFAULT_META);
    sound.playPickup();
  };

  // HUD timer loop to force lightweight re-renders of metrics
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const timer = setInterval(() => {
      setTick((t) => (t + 1) % 1000);
    }, 150);
    return () => clearInterval(timer);
  }, [gameState]);

  const achievementContext = {
    career: careerStats,
    inventory: gachaInventory,
    meta: metaUpgrades,
    unlockedStage,
    activeRun,
    scrapCount,
  };
  const claimableAchievementsCount = countClaimableAchievements(achievementContext, claimedAchievements);

  const handleClaimAchievements = (ids: string[], rewardScrap: number) => {
    const next = Array.from(new Set([...claimedAchievements, ...ids]));
    setClaimedAchievements(next);
    saveClaimedAchievements(next);
    if (rewardScrap > 0) {
      setScrapCount((prev) => prev + rewardScrap);
    }
  };

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* Universal TopBar conforming to 3-zone contract */}
      <TopBar
        gameState={gameState}
        onNavigate={handleNavigate}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        isPaused={isPaused}
        onTogglePause={handleTogglePause}
        scrapCount={scrapCount}
        onOpenSaveModal={handleOpenSaveModal}
        controlMode={controlMode}
        onToggleControlMode={() => setControlMode((m) => (m === 'PC' ? 'MOBILE' : 'PC'))}
        cloudUserEmail={cloudUser?.email || cloudUser?.displayName || null}
        canInstallPwa={Boolean(deferredInstallPrompt)}
        onInstallPwa={handleInstallPwa}
        claimableAchievements={claimableAchievementsCount}
        onOpenAchievements={() => setShowAchievementsModal(true)}
      />

      {/* Main View Area */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        {/* Canvas is always mounted so sizing and WebGL/2D contexts are ready */}
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 block w-full h-full cursor-crosshair ${
            gameState === 'PLAYING' || gameState === 'UPGRADING' ? 'z-0' : '-z-10 opacity-0 pointer-events-none'
          }`}
        />

        {/* In-Game HUD */}
        {(gameState === 'PLAYING' || gameState === 'UPGRADING') && (
          <HUD
            engine={engineRef.current}
            onDash={() => engineRef.current?.triggerDash()}
            autoOptimalUpgrade={autoOptimalUpgrade}
            onToggleAutoUpgrade={() => setAutoOptimalUpgrade((v) => !v)}
            isMobileMode={controlMode === 'MOBILE'}
            onOpenWorldMap={() => {
              setShowWorldMap((prev) => !prev);
            }}
          />
        )}

        {/* Mobile / Tablet Dual-Stick Virtual Controls (only active in MOBILE mode; mutually exclusive with PC mouse controls!) */}
        {gameState === 'PLAYING' && engineRef.current && controlMode === 'MOBILE' && (
          <VirtualControls
            onSteer={(dx, dy) => engineRef.current?.setTouchSteering(dx, dy)}
            onDash={() => engineRef.current?.triggerDash()}
            onStartAim={() => engineRef.current?.startTouchAim()}
            onAimAngle={(ang) => engineRef.current?.setTouchAimAngle(ang)}
            onAimCancelChange={(cancelled) => engineRef.current?.setTouchAimCancel(cancelled)}
            onReleaseAim={(cancelled) => engineRef.current?.releaseTouchAim(cancelled)}
            onOverdrive={() => engineRef.current?.triggerOverdriveBurst()}
            onToggleMap={() => setShowWorldMap((prev) => !prev)}
            dashReady={engineRef.current.dashCooldown <= 0}
            dashCooldown={engineRef.current.dashCooldown}
            overdriveReady={engineRef.current.overdriveGauge >= 100}
            hasArmedCard={Boolean(engineRef.current.armedCard)}
          />
        )}

        {/* Live In-Game AI Neural Auto-Pilot Toggle Pill */}
        {gameState === 'PLAYING' && engineRef.current && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 pointer-events-auto">
            <button
              onClick={() => {
                if (!engineRef.current) return;
                const next = !aiAutoPilotLive;
                engineRef.current.aiAutoPilot = next;
                setAiAutoPilotLive(next);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-black border backdrop-blur-md transition-all cursor-pointer ${
                aiAutoPilotLive
                  ? 'bg-cyan-400/90 text-slate-950 border-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.6)]'
                  : 'bg-slate-950/75 text-slate-300 border-slate-700 hover:border-cyan-400'
              }`}
            >
              {aiAutoPilotLive ? `🤖 AI代打中 (Gen #${sharedSerpentBrain.generation})` : '🤖 AI代打: OFF'}
            </button>
            <button
              onClick={() => setShowNeuralModal(true)}
              className="px-2 py-1 rounded-full text-[11px] font-bold bg-slate-950/75 hover:bg-slate-800 text-cyan-300 border border-cyan-500/40 backdrop-blur-md cursor-pointer"
              title="即時檢視與編輯神經網路"
            >
              🧠 網路
            </button>
          </div>
        )}

        {/* Title Menu */}
        {gameState === 'TITLE_MENU' && (
          <TitleMenu
            onStartGame={() => startRun(null)}
            onResumeGame={activeRun ? () => startRun(activeRun) : undefined}
            activeRun={activeRun}
            onOpenGacha={() => setGameState('GACHA')}
            onOpenHangar={() => setGameState('HANGAR')}
            onOpenCodex={() => setGameState('CODEX')}
            onOpenNeuralNet={() => setShowNeuralModal(true)}
            onOpenAchievements={() => setShowAchievementsModal(true)}
            claimableAchievements={claimableAchievementsCount}
            neuralConfig={neuralConfig}
            onChangeNeuralConfig={handleUpdateNeuralConfig}
            scrapCount={scrapCount}
            combatPower={combatPower}
            equippedAvatarName={currentAvatar.name}
            equippedAvatarColor={currentAvatar.color}
            equippedTalismansCount={gachaInventory.equippedTalismans.length}
            meta={metaUpgrades}
            unlockedStage={unlockedStage}
            selectedStage={selectedStage}
            onSelectStage={setSelectedStage}
          />
        )}

        {/* Gacha Star-Plucking Summon View (Standalone) */}
        {gameState === 'GACHA' && (
          <GachaModal
            inventory={gachaInventory}
            scrapCount={scrapCount}
            onUpdateInventory={setGachaInventory}
            onDeductScrap={(amt) => {
              setScrapCount((prev) => Math.max(0, prev - amt));
              return true;
            }}
            onAddScrap={(amt) => setScrapCount((prev) => prev + amt)}
            onOpenHangar={() => setGameState('HANGAR')}
            onClose={() => setGameState('TITLE_MENU')}
          />
        )}

        {/* Unified Standalone Hexagon Armory & Hangar View */}
        {gameState === 'HANGAR' && (
          <HangarModal
            meta={metaUpgrades}
            inventory={gachaInventory}
            scrapCount={scrapCount}
            onUpgrade={handleHangarUpgrade}
            onReset={handleResetHangar}
            onUpdateInventory={setGachaInventory}
            onOpenGacha={() => setGameState('GACHA')}
            onStartGame={() => startRun(null)}
            onBackToMenu={() => setGameState('TITLE_MENU')}
          />
        )}

        {/* Codex View */}
        {gameState === 'CODEX' && (
          <CodexModal onClose={() => setGameState('TITLE_MENU')} />
        )}

        {/* Level Up Draft Modal */}
        {gameState === 'UPGRADING' && (
          <UpgradeModal
            options={upgradeOptions}
            onSelect={handleSelectUpgrade}
            onReroll={handleReroll}
            rerollsAvailable={rerollsAvailable}
            onAutoPickAndEnable={(best) => {
              setAutoOptimalUpgrade(true);
              autoUpgradeRef.current = true;
              handleSelectUpgrade(best);
            }}
          />
        )}

        {/* Game Over Modal */}
        {gameState === 'GAME_OVER' && finalStats && (
          <GameOverModal
            victory={isVictory}
            stats={finalStats}
            scrapsEarned={scrapsEarnedInRun}
            onRestart={() => startRun(null)}
            onOpenHangar={() => setGameState('HANGAR')}
            onBackToHome={() => setGameState('TITLE_MENU')}
          />
        )}

        {/* Fullscreen Interactive RPG World Map Modal */}
        {showWorldMap && engineRef.current && (
          <WorldMapModal
            engine={engineRef.current}
            onFastTravel={(x, y, label) => {
              engineRef.current?.fastTravelTo(x, y, label);
              setShowWorldMap(false);
            }}
            onClose={() => {
              setShowWorldMap(false);
            }}
          />
        )}

        {/* Achievements Hall Modal */}
        {showAchievementsModal && (
          <AchievementsModal
            context={achievementContext}
            claimedIds={claimedAchievements}
            onClaim={handleClaimAchievements}
            onClose={() => setShowAchievementsModal(false)}
          />
        )}

        {/* Global Shared Neural Network Visualizer & Editor Modal */}
        {showNeuralModal && (
          <NeuralNetModal
            config={neuralConfig}
            onChangeConfig={handleUpdateNeuralConfig}
            onSyncGlobal={handleSyncGlobalNeuralNet}
            onClose={() => setShowNeuralModal(false)}
          />
        )}

        {/* Save Data Management Modal */}
        {showSaveModal && (
          <SaveModal
            lastSavedAt={lastSavedAt}
            careerStats={careerStats}
            slots={saveSlots}
            hasActiveRun={!!activeRun || (gameState === 'PLAYING' && !!engineRef.current)}
            isInGame={gameState === 'PLAYING' || gameState === 'UPGRADING'}
            cloudUser={cloudUser}
            cloudSyncStatus={cloudSyncStatus}
            canInstallPwa={Boolean(deferredInstallPrompt)}
            onInstallPwa={handleInstallPwa}
            onGoogleLogin={async () => {
              await signInWithGoogle();
            }}
            onEmailLogin={async (email, password) => {
              await signInEmail(email, password);
            }}
            onEmailSignUp={async (email, password) => {
              await signUpEmail(email, password);
            }}
            onLogout={async () => {
              await signOutCloud();
            }}
            onForceCloudSync={handleForceCloudSync}
            onManualSaveNow={() => persistNow()}
            onSaveSlot={(slotId) => {
              const bundle = buildCurrentBundle();
              saveToSlot(slotId, bundle);
              setSaveSlots(listSaveSlots());
              setLastSavedAt(bundle.savedAt);
            }}
            onLoadSlot={(slotId) => {
              const loaded = loadFromSlot(slotId);
              if (loaded) applyLoadedBundle(loaded);
            }}
            onDeleteSlot={(slotId) => {
              deleteSlot(slotId);
              setSaveSlots(listSaveSlots());
            }}
            onExportJson={() => exportSaveToJsonFile(buildCurrentBundle())}
            onImportJson={(text) => {
              const parsed = parseImportedSave(text);
              if (!parsed) return false;
              applyLoadedBundle(parsed);
              return true;
            }}
            onResetAll={handleResetAllData}
            onClose={handleCloseSaveModal}
          />
        )}

        {/* Pause Overlay */}
        {isPaused && gameState === 'PLAYING' && (
          <div className="absolute inset-0 z-40 bg-slate-950/70 backdrop-blur-sm flex flex-col items-center justify-center">
            <h2 className="text-3xl font-extrabold text-slate-100 mb-2">作戰暫停中</h2>
            <p className="text-xs text-slate-400 mb-6">點擊下方按鈕或頂部圖示繼續防衛戰局</p>
            <button
              onClick={handleTogglePause}
              className="px-6 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-lg text-sm transition-all cursor-pointer shadow-lg shadow-cyan-500/20"
            >
              繼續作戰
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
