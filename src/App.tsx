import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  BarChart3,
  Check,
  Coins,
  Compass,
  Flame,
  Gamepad2,
  Gem,
  Hammer,
  Heart,
  Map,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AchievementsPanel,
  CampaignMapView,
  CampaignSummarySnapshot,
  ChallengesPanel,
  RewardsAndSkinsPanel,
  SkinPortrait,
  StatsAndSettingsPanel,
  formatPlayTime,
} from './components/CampaignViews.tsx';
import { LevelEditorModal } from './components/LevelEditorModal.tsx';
import { CAMPAIGN_LEVELS } from './game/CampaignLevels.js';
import { ACHIEVEMENT_DEFS } from './game/CampaignManager.js';
import { DIFFICULTY_PRESETS } from './game/DifficultyController.js';
import { GAME_STATES, GameEngine } from './game/GameEngine.js';
import {
  getViewportDimensions,
  shouldApplyAutoLandscape,
  tryEnterNativeLandscape,
} from './game/LandscapeManager.js';
import { LevelRepository } from './game/LevelData.js';
import { resolvePageMetadata, syncClientHeadMetadata } from './seo/pageMetadata.js';

interface BossSnapshot {
  name: string;
  hp: number;
  maxHp: number;
  phase: number;
  vulnerable: boolean;
}

interface StarRatingResult {
  stars: number;
  deathMet: boolean;
  timeMet: boolean;
  collectiblesMet: boolean;
  optionalMet: boolean;
  thresholds: {
    parTime: number;
    maxDeaths: number;
    minCollectibleRatio: number;
    objectiveLabel: string;
  };
  collectibleRatio: number;
}

interface LevelResultSnapshot {
  rating: StarRatingResult | null;
  earnedWalletCoins: number;
  newlyClaimedChallenges: { id: string; title: string; rewardCoins: number }[];
  newlyUnlockedRewards: { id: string; name: string; bonusCoins: number }[];
  newlyUnlocked: AchievementDef[];
  levelTime: number;
  deaths: number;
  coins: number;
  totalCoins: number;
  gems: number;
  totalGems: number;
  usedHiddenExit: boolean;
}

interface HudSnapshot {
  levelIndex: number;
  levelCount: number;
  levelNumber: number;
  worldNumber: number;
  levelName: string;
  levelSubtitle: string;
  worldId?: string;
  isCustomLevel?: boolean;
  hp: number;
  maxHp: number;
  boss: BossSnapshot | null;
  deaths: number;
  levelDeaths: number;
  levelTime: number;
  totalTime: number;
  checkpointReached: boolean;
  coinsCollected: number;
  totalCoins: number;
  gemsCollected: number;
  totalGems: number;
  controlsReversed?: boolean;
  difficulty?: string;
  hasHiddenExit?: boolean;
  starConfig?: {
    parTime: number;
    maxDeaths: number;
    minCollectibleRatio: number;
    objectiveLabel: string;
  } | null;
  lastLevelResult?: LevelResultSnapshot | null;
  campaignSummary?: CampaignSummarySnapshot;
}

interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds * 10) % 10);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return `${mm}:${ss}.${tenths}`;
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const initialRouteMeta = useRef(
    typeof window !== 'undefined'
      ? resolvePageMetadata(`${window.location.pathname}${window.location.search}`)
      : resolvePageMetadata('/')
  );

  const [gameState, setGameState] = useState<string>(GAME_STATES.TITLE_MENU);
  const [menuPanel, setMenuPanel] = useState<null | 'map' | 'rewards' | 'challenges' | 'achievements' | 'stats'>(
    () => (initialRouteMeta.current.menuPanel as any) ?? null
  );
  const [mapRouteFocus, setMapRouteFocus] = useState<'stages' | 'world' | 'stage'>(() => {
    const key = initialRouteMeta.current.pageKey || '';
    if (key.startsWith('stage_')) return 'stage';
    if (key.startsWith('world_')) return 'world';
    return 'stages';
  });
  const [selectedWorld, setSelectedWorld] = useState<number>(
    () => initialRouteMeta.current.worldNumber || 1
  );
  const [selectedLevel, setSelectedLevel] = useState<number>(
    () => initialRouteMeta.current.levelIndex || 0
  );
  const [difficulty, setDifficulty] = useState<string>('adaptive');
  const [muted, setMuted] = useState<boolean>(false);
  const [autoLandscape, setAutoLandscape] = useState<boolean>(true);
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    getViewportDimensions()
  );
  const [showEditor, setShowEditor] = useState<boolean>(() => Boolean(initialRouteMeta.current.showEditor));
  const [confirmResetSave, setConfirmResetSave] = useState<boolean>(false);
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const shareCopiedTimerRef = useRef<number | null>(null);
  const [toastAchievement, setToastAchievement] = useState<AchievementDef | null>(null);
  const [savedCustomLevels, setSavedCustomLevels] = useState<any[]>(() =>
    LevelRepository.loadSavedLevels()
  );
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
  });

  const [hud, setHud] = useState<HudSnapshot>({
    levelIndex: 0,
    levelCount: CAMPAIGN_LEVELS.length,
    levelNumber: 1,
    worldNumber: 1,
    levelName: CAMPAIGN_LEVELS[0].name,
    levelSubtitle: CAMPAIGN_LEVELS[0].subtitle,
    worldId: CAMPAIGN_LEVELS[0].world,
    isCustomLevel: false,
    hp: 3,
    maxHp: 3,
    boss: null,
    deaths: 0,
    levelDeaths: 0,
    levelTime: 0,
    totalTime: 0,
    checkpointReached: false,
    coinsCollected: 0,
    totalCoins: CAMPAIGN_LEVELS[0].collectibles?.filter((c: any) => c.type === 'coin').length || 0,
    gemsCollected: 0,
    totalGems: CAMPAIGN_LEVELS[0].collectibles?.filter((c: any) => c.type === 'secret_gem').length || 0,
    difficulty: 'adaptive',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new GameEngine(canvas, {
      onStateChange: (nextState: string) => setGameState(nextState),
      onHudUpdate: (snapshot: HudSnapshot) => setHud(snapshot),
      onAchievementUnlocked: (ach: AchievementDef) => {
        setToastAchievement(ach);
        if (toastTimerRef.current !== null) {
          window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => {
          setToastAchievement(null);
          toastTimerRef.current = null;
        }, 3600);
      },
    });
    engineRef.current = engine;
    engine.mount();

    // Sync initial URL stage preview cleanly if unlocked (otherwise keep safe unlocked stage)
    const initMeta = initialRouteMeta.current;
    if (initMeta.levelIndex > 0) {
      const targetDef: any = CAMPAIGN_LEVELS[initMeta.levelIndex];
      if (targetDef && engine.isLevelUnlocked(targetDef.levelNumber, targetDef.worldNumber)) {
        engine.loadLevel(initMeta.levelIndex, true);
      } else {
        const unlockedIdx = Math.max(0, (engine.campaign.progress.unlockedLevel || 1) - 1);
        setSelectedLevel(unlockedIdx);
      }
    }

    const savedSettings = engine.campaign.getSettings();
    if (savedSettings.difficulty) setDifficulty(savedSettings.difficulty);
    if (typeof savedSettings.muted === 'boolean') setMuted(savedSettings.muted);
    if (typeof savedSettings.autoLandscape === 'boolean') {
      setAutoLandscape(savedSettings.autoLandscape);
    }
    if (typeof savedSettings.showTouchControls === 'boolean') {
      setShowTouchControls(savedSettings.showTouchControls);
    }

    const updateSize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        engine.resize(w, h);
      }
    };
    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(container);

    const handleViewportChange = () => {
      setViewport(getViewportDimensions());
    };
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    window.visualViewport?.addEventListener('resize', handleViewportChange);

    const handlePopState = () => {
      const nextMeta = resolvePageMetadata(`${window.location.pathname}${window.location.search}`);
      setShowEditor(Boolean(nextMeta.showEditor));
      setMenuPanel((nextMeta.menuPanel as any) ?? null);
      if (nextMeta.worldNumber) setSelectedWorld(nextMeta.worldNumber);
      if (nextMeta.pageKey?.startsWith('stage_')) {
        setMapRouteFocus('stage');
        const lvlDef: any = CAMPAIGN_LEVELS[nextMeta.levelIndex];
        if (lvlDef && engine.isLevelUnlocked(lvlDef.levelNumber, lvlDef.worldNumber)) {
          setSelectedLevel(nextMeta.levelIndex);
          engine.loadLevel(nextMeta.levelIndex, true);
        }
      } else if (nextMeta.pageKey?.startsWith('world_')) {
        setMapRouteFocus('world');
      } else {
        setMapRouteFocus('stages');
      }
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
      window.visualViewport?.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('popstate', handlePopState);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (shareCopiedTimerRef.current !== null) {
        window.clearTimeout(shareCopiedTimerRef.current);
      }
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const isAutoLandscapeRotated = shouldApplyAutoLandscape(
    autoLandscape,
    viewport.width,
    viewport.height
  );

  useEffect(() => {
    const container = containerRef.current;
    const engine = engineRef.current;
    if (!container || !engine) return;
    const raf = window.requestAnimationFrame(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        engine.resize(w, h);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isAutoLandscapeRotated, viewport.width, viewport.height]);

  const summary: CampaignSummarySnapshot = hud.campaignSummary ?? {
    unlockedLevel: 1,
    unlockedWorld: 1,
    allUnlocked: false,
    completedCount: 0,
    totalLevels: CAMPAIGN_LEVELS.length,
    totalCoins: 0,
    walletCoins: 0,
    totalGems: 0,
    totalStars: 0,
    maxStars: CAMPAIGN_LEVELS.length * 3,
    unlockedSkins: ['sky_bean'],
    equippedSkin: 'sky_bean',
    achievements: [],
    challenges: [],
    secretRewards: [],
    worlds: [],
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  const handleToggleTouchControls = () => {
    setShowTouchControls((prev) => {
      const next = !prev;
      engineRef.current?.updateSettings({ showTouchControls: next });
      return next;
    });
  };

  const handleToggleAutoLandscape = () => {
    setAutoLandscape((prev) => {
      const next = !prev;
      engineRef.current?.updateSettings({ autoLandscape: next });
      return next;
    });
  };

  const handleStart = (levelIdx = selectedLevel) => {
    if (autoLandscape) {
      void tryEnterNativeLandscape();
    }
    setMenuPanel(null);
    engineRef.current?.setDifficulty(difficulty);
    engineRef.current?.startGame(levelIdx);
  };

  const handleChangeDifficulty = (mode: string) => {
    setDifficulty(mode);
    engineRef.current?.setDifficulty(mode);
  };

  // Keep browser URL & dynamic Open Graph / Twitter head metadata synchronized with active view
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let routePath = '/';
    if (showEditor) {
      routePath = '/builder';
    } else if (gameState !== GAME_STATES.TITLE_MENU && !hud.isCustomLevel) {
      routePath = `/stage/${hud.levelNumber}`;
    } else if (menuPanel === 'rewards') {
      routePath = '/skins';
    } else if (menuPanel === 'challenges') {
      routePath = '/challenges';
    } else if (menuPanel === 'achievements') {
      routePath = '/trophies';
    } else if (menuPanel === 'stats') {
      routePath = '/stats';
    } else if (menuPanel === 'map') {
      if (mapRouteFocus === 'stage') {
        routePath = `/stage/${selectedLevel + 1}`;
      } else if (mapRouteFocus === 'world') {
        routePath = `/world/${selectedWorld}`;
      } else {
        routePath = '/stages';
      }
    }

    const routeMeta = resolvePageMetadata(routePath);
    syncClientHeadMetadata(routeMeta, window.location.origin);
    if (window.location.pathname !== routeMeta.canonicalPath) {
      window.history.replaceState(null, '', routeMeta.canonicalPath);
    }
  }, [gameState, showEditor, menuPanel, mapRouteFocus, selectedWorld, selectedLevel, hud.levelNumber, hud.isCustomLevel]);

  const handleShareCurrentPage = async (explicitPath?: string) => {
    if (typeof window === 'undefined') return;
    const targetPath = explicitPath || window.location.pathname || '/';
    const routeMeta = resolvePageMetadata(targetPath);
    const shareUrl = `${window.location.origin}${routeMeta.canonicalPath}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: routeMeta.title,
          text: routeMeta.description,
          url: shareUrl,
        });
        return;
      } catch {
        // User canceled or native share unsupported; fall back to clipboard copy
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // Ignore clipboard permission errors
    }

    setShareCopied(true);
    if (shareCopiedTimerRef.current !== null) {
      window.clearTimeout(shareCopiedTimerRef.current);
    }
    shareCopiedTimerRef.current = window.setTimeout(() => {
      setShareCopied(false);
      shareCopiedTimerRef.current = null;
    }, 2000);
  };

  const handlePreviewLevel = (levelIdx: number) => {
    setMapRouteFocus('stage');
    setSelectedLevel(levelIdx);
    engineRef.current?.loadLevel(levelIdx, true);
  };

  const handleSelectWorld = (worldNum: number) => {
    setMapRouteFocus('world');
    setSelectedWorld(worldNum);
    const firstOfWorld = CAMPAIGN_LEVELS.findIndex((l: any) => l.worldNumber === worldNum);
    if (firstOfWorld >= 0) {
      const lvl = CAMPAIGN_LEVELS[firstOfWorld];
      const unlocked =
        engineRef.current?.isLevelUnlocked(lvl.levelNumber, lvl.worldNumber) ??
        (summary.allUnlocked || lvl.levelNumber <= summary.unlockedLevel);
      if (unlocked) {
        setSelectedLevel(firstOfWorld);
        engineRef.current?.loadLevel(firstOfWorld, true);
      }
    }
  };

  const handlePlayCustomLevel = (levelJson: Record<string, unknown>) => {
    if (autoLandscape) {
      void tryEnterNativeLandscape();
    }
    setMenuPanel(null);
    setShowEditor(false);
    engineRef.current?.setDifficulty(difficulty);
    engineRef.current?.loadCustomLevel(levelJson, true);
  };

  const refreshSavedLevels = () => {
    setSavedCustomLevels(LevelRepository.loadSavedLevels());
  };

  const handleResetProgress = () => {
    if (!confirmResetSave) {
      setConfirmResetSave(true);
      return;
    }
    engineRef.current?.resetCampaignProgress();
    setConfirmResetSave(false);
    setSelectedWorld(1);
    handlePreviewLevel(0);
  };

  const bindTouchControl = (action: 'left' | 'right' | 'jump' | 'attack') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      engineRef.current?.setTouchAction(action, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      engineRef.current?.setTouchAction(action, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      engineRef.current?.setTouchAction(action, false);
    },
    onLostPointerCapture: () => {
      engineRef.current?.setTouchAction(action, false);
    },
  });

  const rootLandscapeStyle: React.CSSProperties | undefined = isAutoLandscapeRotated
    ? {
        position: 'fixed',
        top: 0,
        left: `${viewport.width}px`,
        width: `${viewport.height}px`,
        height: `${viewport.width}px`,
        transform: 'rotate(90deg)',
        transformOrigin: 'top left',
      }
    : undefined;

  return (
    <div
      ref={containerRef}
      style={rootLandscapeStyle}
      className={`${
        isAutoLandscapeRotated ? 'overflow-hidden' : 'relative w-screen h-screen overflow-hidden'
      } bg-sky-950 game-touch-surface`}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full game-touch-surface"
        aria-label="Gotcha! Hollow 2D Platformer Canvas"
      />

      {/* Minimalist Top HUD */}
      {gameState !== GAME_STATES.TITLE_MENU && (
        <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="pointer-events-auto flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl border-2 border-slate-900 bg-white/92 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-900 shadow-[0_3px_0_#0f172a]">
            <span className="font-display font-bold text-slate-950 whitespace-nowrap">
              {hud.isCustomLevel
                ? 'Custom Stage'
                : `W${hud.worldNumber}-${((hud.levelNumber - 1) % 5) + 1}`}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="whitespace-nowrap">{hud.levelName}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="inline-flex items-center gap-0.5" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHp }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`h-4 w-4 ${
                    idx < hud.hp ? 'fill-rose-500 text-slate-900' : 'fill-slate-200 text-slate-400'
                  }`}
                />
              ))}
            </span>
            {hud.totalCoins > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="inline-flex items-center gap-1 font-mono-tabular whitespace-nowrap text-amber-700">
                  <Coins className="h-3.5 w-3.5 fill-amber-400 text-slate-900" />
                  {hud.coinsCollected}/{hud.totalCoins}
                </span>
              </>
            )}
            {hud.totalGems > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="inline-flex items-center gap-1 font-mono-tabular whitespace-nowrap text-purple-700">
                  <Gem className="h-3.5 w-3.5 fill-purple-400 text-slate-900" />
                  {hud.gemsCollected}/{hud.totalGems}
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-mono-tabular whitespace-nowrap">
              Deaths: {hud.deaths}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-mono-tabular whitespace-nowrap">
              {formatTime(hud.levelTime)}
            </span>
            {hud.checkpointReached && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-emerald-700 font-bold whitespace-nowrap">
                  Checkpoint Saved
                </span>
              </>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTouchControls}
              aria-label={showTouchControls ? 'Hide touch controls' : 'Show touch controls'}
              title={showTouchControls ? 'Hide touch controls' : 'Show touch controls'}
              className={`flex h-11 w-11 items-center justify-center rounded-xl border-2 border-slate-900 transition-transform active:translate-y-0.5 shadow-[0_3px_0_#0f172a] ${
                showTouchControls
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-white/92 text-slate-900 hover:bg-white'
              }`}
            >
              <Gamepad2 className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              title={muted ? 'Unmute sound' : 'Mute sound'}
              className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-slate-900 bg-white/92 text-slate-900 transition-transform hover:bg-white active:translate-y-0.5 shadow-[0_3px_0_#0f172a]"
            >
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.restartCurrentLevel()}
              aria-label="Restart level"
              title="Restart level (R)"
              className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-slate-900 bg-white/92 text-slate-900 transition-transform hover:bg-white active:translate-y-0.5 shadow-[0_3px_0_#0f172a]"
            >
              <RotateCcw className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() =>
                gameState === GAME_STATES.PAUSED
                  ? engineRef.current?.resume()
                  : engineRef.current?.pause()
              }
              aria-label={gameState === GAME_STATES.PAUSED ? 'Resume game' : 'Pause game'}
              title={gameState === GAME_STATES.PAUSED ? 'Resume (Esc)' : 'Pause (Esc)'}
              className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-slate-900 bg-amber-300 text-slate-950 transition-transform hover:bg-amber-200 active:translate-y-0.5 shadow-[0_3px_0_#0f172a]"
            >
              {gameState === GAME_STATES.PAUSED ? (
                <Play className="h-5 w-5" />
              ) : (
                <Pause className="h-5 w-5" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* Achievement Unlocked Toast */}
      {toastAchievement && (
        <div className="pointer-events-none fixed right-4 bottom-6 sm:top-20 sm:bottom-auto z-50 flex items-center gap-3 rounded-xl border-2 border-slate-900 bg-amber-300 px-4 py-3 text-slate-950 shadow-[0_4px_0_#0f172a]">
          <Trophy className="h-6 w-6 shrink-0 text-amber-800" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Achievement Unlocked
            </p>
            <p className="font-display text-sm font-bold">{toastAchievement.title}</p>
            <p className="text-xs text-slate-800">{toastAchievement.description}</p>
          </div>
        </div>
      )}

      {/* Active Boss Health Bar */}
      {gameState === GAME_STATES.PLAYING && hud.boss && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-20 flex justify-center px-4">
          <div className="w-full max-w-md rounded-xl border-2 border-slate-900 bg-white/95 px-4 py-2 shadow-[0_3px_0_#0f172a]">
            <div className="flex items-center justify-between text-xs font-bold text-slate-900 mb-1">
              <span className="font-display text-sm">
                {hud.boss.name} · Phase {hud.boss.phase}
              </span>
              <span className={hud.boss.vulnerable ? 'text-emerald-700' : 'text-amber-700'}>
                {hud.boss.vulnerable ? 'Core Exposed — Attack!' : 'Armored'}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full border-2 border-slate-900 bg-slate-200">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.boss.phase === 2 ? 'bg-rose-500' : 'bg-orange-500'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Minimal Main Menu Overlay */}
      {gameState === GAME_STATES.TITLE_MENU && !showEditor && menuPanel === null && (
        <div className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-slate-950/20 p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl border-[3px] border-slate-900 bg-white/95 p-5 shadow-[0_8px_0_#0f172a] backdrop-blur-xs my-auto">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMenuPanel('rewards')}
                  aria-label="Choose character skin"
                  title="Change Skin"
                  className="rounded-xl border-2 border-slate-900 bg-sky-100 p-1 hover:bg-sky-200 transition-colors shrink-0"
                >
                  <SkinPortrait skinId={summary.equippedSkin || 'sky_bean'} size={40} />
                </button>
                <div className="min-w-0">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 leading-none truncate">
                    Gotcha! Hollow
                  </h1>
                  <p className="mt-1 text-xs text-slate-600 font-mono-tabular truncate">
                    Stage {selectedLevel + 1} · {CAMPAIGN_LEVELS[selectedLevel]?.name} · {summary.completedCount}/30
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleShareCurrentPage('/')}
                  aria-label="Share game link"
                  title="Copy shareable link with rich preview"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-slate-100 text-slate-900 hover:bg-slate-200 transition-colors"
                >
                  {shareCopied ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                  title={muted ? 'Unmute sound' : 'Mute sound'}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-slate-100 text-slate-900 hover:bg-slate-200 transition-colors"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => handleStart(selectedLevel)}
                className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-emerald-400 px-5 py-3.5 font-display text-xl font-bold text-slate-950 transition-transform hover:bg-emerald-300 active:translate-y-0.5 shadow-[0_4px_0_#0f172a] whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                Play Stage {selectedLevel + 1}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMapRouteFocus('stages');
                    setMenuPanel('map');
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-slate-100 px-3 py-2.5 font-display text-sm font-bold text-slate-900 hover:bg-slate-200 active:translate-y-0.5 shadow-[0_3px_0_#0f172a] whitespace-nowrap"
                >
                  <Map className="h-4 w-4" />
                  Stages ({summary.totalStars} ★)
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditor(true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-amber-300 px-3 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-amber-200 active:translate-y-0.5 shadow-[0_3px_0_#0f172a] whitespace-nowrap"
                >
                  <Hammer className="h-4 w-4" />
                  Level Builder
                </button>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
              <button
                type="button"
                onClick={() => setMenuPanel('rewards')}
                className="inline-flex items-center gap-1 hover:text-slate-950 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                Skins
              </button>
              <button
                type="button"
                onClick={() => setMenuPanel('challenges')}
                className="inline-flex items-center gap-1 hover:text-slate-950 transition-colors whitespace-nowrap"
              >
                <Flame className="h-3.5 w-3.5 text-orange-500" />
                Challenges
              </button>
              <button
                type="button"
                onClick={() => setMenuPanel('achievements')}
                className="inline-flex items-center gap-1 hover:text-slate-950 transition-colors whitespace-nowrap"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                Trophies ({summary.achievements.length}/{ACHIEVEMENT_DEFS.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmResetSave(false);
                  setMenuPanel('stats');
                }}
                className="inline-flex items-center gap-1 hover:text-slate-950 transition-colors whitespace-nowrap"
              >
                <BarChart3 className="h-3.5 w-3.5 text-slate-500" />
                Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Secondary Campaign Modal (Stages, Skins, Challenges, Trophies, Settings) */}
      {gameState === GAME_STATES.TITLE_MENU && !showEditor && menuPanel !== null && (
        <div className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-slate-950/40 p-3 sm:p-5 backdrop-blur-[2px] overflow-y-auto">
          <div className="w-full max-w-5xl rounded-2xl border-[3px] border-slate-900 bg-white p-4 sm:p-6 shadow-[0_8px_0_#0f172a] my-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-slate-200">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'map', label: 'Stages', icon: Map },
                  { id: 'rewards', label: 'Skins & Rewards', icon: Sparkles },
                  { id: 'challenges', label: 'Challenges', icon: Flame },
                  { id: 'achievements', label: 'Trophies', icon: Trophy },
                  { id: 'stats', label: 'Stats & Settings', icon: BarChart3 },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = menuPanel === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setConfirmResetSave(false);
                        if (tab.id === 'map') setMapRouteFocus('stages');
                        setMenuPanel(tab.id as any);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-950'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold font-mono-tabular text-amber-700 mr-1">
                  <Coins className="h-4 w-4 fill-amber-400 text-slate-900" />
                  {summary.walletCoins ?? 0}
                </span>
                <button
                  type="button"
                  onClick={() => void handleShareCurrentPage()}
                  aria-label="Share this page link"
                  title="Copy shareable link for this page"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border-2 border-slate-900 bg-sky-100 px-2.5 text-xs font-bold text-slate-900 hover:bg-sky-200"
                >
                  {shareCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMenuPanel(null)}
                  aria-label="Back to Main Menu"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-slate-900 bg-slate-100 text-slate-900 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4">
              {menuPanel === 'map' && (
                <CampaignMapView
                  summary={summary}
                  selectedWorld={selectedWorld}
                  selectedLevel={selectedLevel}
                  getLevelStats={(id) => engineRef.current?.getLevelStats(id)}
                  isLevelUnlocked={(lvlNum, wNum) =>
                    engineRef.current?.isLevelUnlocked(lvlNum, wNum) ??
                    (summary.allUnlocked || lvlNum <= summary.unlockedLevel)
                  }
                  onSelectWorld={handleSelectWorld}
                  onSelectLevel={handlePreviewLevel}
                  onPlayLevel={(idx) => handleStart(idx)}
                />
              )}

              {menuPanel === 'rewards' && (
                <RewardsAndSkinsPanel
                  summary={summary}
                  onUnlockSkin={(skinId) => engineRef.current?.unlockSkin(skinId)}
                  onEquipSkin={(skinId) => engineRef.current?.equipSkin(skinId)}
                />
              )}

              {menuPanel === 'challenges' && <ChallengesPanel summary={summary} />}

              {menuPanel === 'achievements' && <AchievementsPanel summary={summary} />}

              {menuPanel === 'stats' && (
                <StatsAndSettingsPanel
                  summary={summary}
                  difficulty={difficulty}
                  muted={muted}
                  showTouchControls={showTouchControls}
                  autoLandscape={autoLandscape}
                  confirmResetSave={confirmResetSave}
                  onChangeDifficulty={handleChangeDifficulty}
                  onToggleMute={handleToggleMute}
                  onToggleTouchControls={handleToggleTouchControls}
                  onToggleAutoLandscape={handleToggleAutoLandscape}
                  onResetSave={handleResetProgress}
                />
              )}
            </div>

            {savedCustomLevels.length > 0 && menuPanel === 'map' && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-slate-500 mb-1.5">
                  Saved Custom Stages
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {savedCustomLevels.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => handlePlayCustomLevel(lvl)}
                      className="rounded-lg border-2 border-slate-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:border-slate-900 hover:bg-amber-100 whitespace-nowrap"
                    >
                      Play: {lvl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {menuPanel === 'map' && (
              <div className="mt-4 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleStart(selectedLevel)}
                  className="flex-1 rounded-xl border-2 border-slate-900 bg-emerald-400 px-5 py-2.5 font-display text-base font-bold text-slate-950 hover:bg-emerald-300 active:translate-y-0.5 shadow-[0_3px_0_#0f172a] whitespace-nowrap"
                >
                  Play Stage {selectedLevel + 1}: {CAMPAIGN_LEVELS[selectedLevel]?.name}
                </button>
                <button
                  type="button"
                  onClick={() => setMenuPanel(null)}
                  className="rounded-xl border-2 border-slate-900 bg-slate-100 px-4 py-2.5 font-display text-sm font-bold text-slate-900 hover:bg-slate-200 whitespace-nowrap"
                >
                  Back
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showEditor && (
        <LevelEditorModal
          onClose={() => setShowEditor(false)}
          onPlayLevel={handlePlayCustomLevel}
          onSavedLevelsChanged={refreshSavedLevels}
        />
      )}

      {/* Pause Modal */}
      {gameState === GAME_STATES.PAUSED && (
        <div className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] overflow-y-auto">
          <div className="w-full max-w-sm rounded-2xl border-[3px] border-slate-900 bg-white p-6 text-center shadow-[0_8px_0_#0f172a] my-auto">
            <h2 className="font-display text-3xl font-bold text-slate-950">Paused</h2>
            <p className="mt-1 text-sm text-slate-600">
              {hud.isCustomLevel ? 'Custom Stage' : `Stage ${hud.levelNumber} of ${hud.levelCount}`} · {hud.levelName}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {Object.values(DIFFICULTY_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleChangeDifficulty(preset.id)}
                  className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    difficulty === preset.id
                      ? 'bg-white text-slate-950 shadow-sm border border-slate-300'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.resume()}
                className="w-full rounded-xl border-2 border-slate-900 bg-emerald-400 px-5 py-2.5 font-display text-base font-bold text-slate-950 hover:bg-emerald-300 shadow-[0_3px_0_#0f172a]"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.restartCurrentLevel()}
                className="w-full rounded-xl border-2 border-slate-900 bg-amber-300 px-5 py-2.5 font-display text-base font-bold text-slate-950 hover:bg-amber-200 shadow-[0_3px_0_#0f172a]"
              >
                Restart Level
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuPanel(null);
                  engineRef.current?.returnToMenu();
                }}
                className="w-full rounded-xl border-2 border-slate-900 bg-slate-100 px-5 py-2.5 font-display text-base font-bold text-slate-900 hover:bg-slate-200 shadow-[0_3px_0_#0f172a]"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Complete Modal with 3-Star Breakdown */}
      {gameState === GAME_STATES.LEVEL_COMPLETE && (
        <div className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl border-[3px] border-slate-900 bg-white p-6 text-center shadow-[0_8px_0_#0f172a] my-auto">
            <h2 className="font-display text-3xl font-bold text-slate-950">
              Stage {hud.levelNumber} Cleared!
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {hud.levelName}
              {hud.lastLevelResult?.usedHiddenExit ? ' · Hidden Exit Found!' : ''}
            </p>

            {/* 3-Star Visual Rating */}
            {hud.lastLevelResult?.rating && (
              <div className="mt-4 flex items-center justify-center gap-2">
                {Array.from({ length: 3 }).map((_, idx) => {
                  const earned = idx < (hud.lastLevelResult?.rating?.stars || 1);
                  return (
                    <Star
                      key={idx}
                      className={`h-10 w-10 ${
                        earned
                          ? 'fill-amber-400 text-slate-900'
                          : 'fill-slate-100 text-slate-300'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            {/* Breakdown Criteria */}
            {hud.lastLevelResult?.rating && (
              <div className="mt-4 rounded-xl border-2 border-slate-200 bg-slate-50 p-3 text-left text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">
                    Time ({formatPlayTime(hud.levelTime)} vs Par {hud.lastLevelResult.rating.thresholds.parTime}s)
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      hud.lastLevelResult.rating.timeMet ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    {hud.lastLevelResult.rating.timeMet ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    {hud.lastLevelResult.rating.timeMet ? 'Met' : 'Missed'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">
                    Deaths ({hud.levelDeaths} / Max {hud.lastLevelResult.rating.thresholds.maxDeaths})
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      hud.lastLevelResult.rating.deathMet ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    {hud.lastLevelResult.rating.deathMet ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    {hud.lastLevelResult.rating.deathMet ? 'Met' : 'Missed'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">
                    Collectibles ({hud.coinsCollected + hud.gemsCollected}/{hud.totalCoins + hud.totalGems})
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      hud.lastLevelResult.rating.collectiblesMet ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    {hud.lastLevelResult.rating.collectiblesMet ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    {hud.lastLevelResult.rating.collectiblesMet ? 'Met' : 'Missed'}
                  </span>
                </div>
              </div>
            )}

            {/* Earned Wallet Coins & Bonus Unlocks */}
            {hud.lastLevelResult && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs font-bold font-mono-tabular">
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <Coins className="h-4 w-4 fill-amber-400 text-slate-900" />
                  +{hud.lastLevelResult.earnedWalletCoins} Wallet Coins
                </span>
                {hud.lastLevelResult.usedHiddenExit && (
                  <span className="inline-flex items-center gap-1 text-purple-700">
                    <Compass className="h-4 w-4" />
                    Secret Exit Bonus!
                  </span>
                )}
              </div>
            )}

            {(hud.lastLevelResult?.newlyClaimedChallenges?.length || 0) > 0 && (
              <div className="mt-2 rounded-lg border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900">
                <Award className="inline h-3.5 w-3.5 mr-1" />
                Challenge Complete: {hud.lastLevelResult?.newlyClaimedChallenges.map((c) => c.title).join(', ')}
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.nextLevel()}
                className="w-full rounded-xl border-2 border-slate-900 bg-emerald-400 px-5 py-2.5 font-display text-base font-bold text-slate-950 hover:bg-emerald-300 shadow-[0_3px_0_#0f172a]"
              >
                Next Stage ({hud.levelNumber + 1})
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.restartCurrentLevel()}
                className="w-full rounded-xl border-2 border-slate-900 bg-slate-100 px-5 py-2.5 font-display text-base font-bold text-slate-900 hover:bg-slate-200 shadow-[0_3px_0_#0f172a]"
              >
                Replay Stage
              </button>
              <button
                type="button"
                onClick={() => void handleShareCurrentPage(`/stage/${hud.levelNumber}`)}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-sky-100 px-5 py-2 font-display text-sm font-bold text-slate-900 hover:bg-sky-200 shadow-[0_2px_0_#0f172a]"
              >
                {shareCopied ? <Check className="h-4 w-4 text-emerald-700" /> : <Share2 className="h-4 w-4" />}
                {shareCopied ? 'Stage Link Copied!' : `Share Stage ${hud.levelNumber}`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMapRouteFocus('stages');
                  setMenuPanel('map');
                  engineRef.current?.returnToMenu();
                }}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-5 py-2 font-display text-sm font-bold text-slate-600 hover:border-slate-900 hover:text-slate-950"
              >
                Campaign Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Complete Modal */}
      {gameState === GAME_STATES.GAME_COMPLETE && (
        <div className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl border-[3px] border-slate-900 bg-white p-6 text-center shadow-[0_8px_0_#0f172a] my-auto">
            <h2 className="font-display text-3xl font-bold text-slate-950">
              {hud.isCustomLevel ? 'Stage Cleared!' : 'Game Master Defeated!'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {hud.isCustomLevel
                ? `${hud.levelName} complete`
                : `All ${hud.levelCount} campaign stages conquered!`}
            </p>

            {hud.lastLevelResult?.rating && (
              <div className="mt-4 flex items-center justify-center gap-2">
                {Array.from({ length: 3 }).map((_, idx) => {
                  const earned = idx < (hud.lastLevelResult?.rating?.stars || 1);
                  return (
                    <Star
                      key={idx}
                      className={`h-9 w-9 ${
                        earned
                          ? 'fill-amber-400 text-slate-900'
                          : 'fill-slate-100 text-slate-300'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm font-semibold text-slate-700 font-mono-tabular">
              <span>Stage Time: {formatTime(hud.levelTime)}</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span>Deaths: {hud.levelDeaths}</span>
              {!hud.isCustomLevel && (
                <>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span>Stars: {summary.totalStars}/{summary.maxStars || 90}</span>
                </>
              )}
            </div>

            {hud.lastLevelResult && hud.lastLevelResult.earnedWalletCoins > 0 && (
              <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold font-mono-tabular text-amber-700">
                <Coins className="h-4 w-4 fill-amber-400 text-slate-900" />
                +{hud.lastLevelResult.earnedWalletCoins} Wallet Coins Earned
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() =>
                  hud.isCustomLevel ? engineRef.current?.restartCurrentLevel() : handleStart(0)
                }
                className="w-full rounded-xl border-2 border-slate-900 bg-amber-300 px-5 py-2.5 font-display text-base font-bold text-slate-950 hover:bg-amber-200 shadow-[0_3px_0_#0f172a]"
              >
                {hud.isCustomLevel ? 'Replay Stage' : 'Play Campaign Again'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuPanel('map');
                  engineRef.current?.returnToMenu();
                }}
                className="w-full rounded-xl border-2 border-slate-900 bg-slate-100 px-5 py-2.5 font-display text-base font-bold text-slate-900 hover:bg-slate-200 shadow-[0_3px_0_#0f172a]"
              >
                Campaign Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ergonomic Multi-Touch Mobile Controls */}
      {showTouchControls && gameState === GAME_STATES.PLAYING && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-5 pb-6 sm:px-8 sm:pb-8">
          <div className="pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              aria-label="Move Left"
              {...bindTouchControl('left')}
              className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-slate-900 bg-white/80 text-slate-950 active:scale-95 active:bg-sky-300 shadow-[0_4px_0_#0f172a] game-touch-surface"
            >
              <ArrowLeft className="h-7 w-7" />
            </button>
            <button
              type="button"
              aria-label="Move Right"
              {...bindTouchControl('right')}
              className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-slate-900 bg-white/80 text-slate-950 active:scale-95 active:bg-sky-300 shadow-[0_4px_0_#0f172a] game-touch-surface"
            >
              <ArrowRight className="h-7 w-7" />
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              aria-label="Attack"
              {...bindTouchControl('attack')}
              className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-slate-900 bg-rose-400/90 text-slate-950 active:scale-95 active:bg-rose-500 shadow-[0_4px_0_#0f172a] game-touch-surface"
            >
              <Swords className="h-7 w-7" />
            </button>
            <button
              type="button"
              aria-label="Jump"
              {...bindTouchControl('jump')}
              className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-slate-900 bg-amber-300/90 text-slate-950 active:scale-95 active:bg-amber-400 shadow-[0_4px_0_#0f172a] game-touch-surface"
            >
              <ArrowUp className="h-8 w-8" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
