import React, { useState } from 'react';
import {
  Check,
  Coins,
  Compass,
  Crown,
  Flame,
  Gem,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  Trophy,
  Unlock,
  Volume2,
  VolumeX,
  Gamepad2,
  Smartphone,
} from 'lucide-react';
import {
  ACHIEVEMENT_DEFS,
  SKIN_DEFS,
} from '../game/CampaignConfig.js';
import { CAMPAIGN_LEVELS, WORLD_META } from '../game/CampaignLevels.js';
import { DIFFICULTY_PRESETS } from '../game/DifficultyController.js';

export interface WorldProgressSnapshot {
  worldNumber: number;
  unlocked: boolean;
  bossDefeated: boolean;
  completedLevels: number;
  totalLevels: number;
  stars: number;
  maxStars: number;
}

export interface ChallengeState {
  id: string;
  title: string;
  description: string;
  metric: string;
  target: number;
  rewardCoins: number;
  current: number;
  completed: boolean;
}

export interface SecretRewardState {
  id: string;
  name: string;
  description: string;
  requirementType: string;
  target: number;
  bonusCoins: number;
  current: number;
  unlocked: boolean;
}

export interface CampaignSummarySnapshot {
  schemaVersion?: number;
  unlockedLevel: number;
  unlockedWorld?: number;
  allUnlocked: boolean;
  completedCount: number;
  totalLevels: number;
  totalCoins: number;
  walletCoins: number;
  totalGems: number;
  totalStars: number;
  maxStars?: number;
  deathlessLevels?: number;
  speedrunLevels?: number;
  threeStarLevels?: number;
  hiddenExitsFound?: number;
  bossesDefeated?: number;
  surprisesTriggered?: number;
  totalDeaths?: number;
  totalPlayTime?: number;
  totalRuns?: number;
  worldsBossDefeated?: number[];
  unlockedSkins?: string[];
  equippedSkin?: string;
  unlockedSecretRewards?: string[];
  achievements: string[];
  challenges?: ChallengeState[];
  secretRewards?: SecretRewardState[];
  worlds?: WorldProgressSnapshot[];
  settings?: {
    muted: boolean;
    difficulty: string;
    showTouchControls: boolean | null;
    autoLandscape?: boolean;
  };
}

export function formatPlayTime(seconds: number): string {
  const safe = Math.max(0, seconds || 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function SkinPortrait({
  skinId,
  size = 48,
}: {
  skinId: string;
  size?: number;
}) {
  const skin = SKIN_DEFS.find((s) => s.id === skinId) || SKIN_DEFS[0];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 48"
      aria-label={skin.name}
      className="shrink-0"
    >
      {/* Boots */}
      <ellipse cx="14" cy="42" rx="6" ry="3.6" fill={skin.bootColor} stroke="#0f172a" strokeWidth="2.4" />
      <ellipse cx="30" cy="42" rx="6" ry="3.6" fill={skin.bootColor} stroke="#0f172a" strokeWidth="2.4" />

      {/* Body */}
      <rect
        x="7"
        y="10"
        width="30"
        height="31"
        rx="10"
        fill={skin.bodyColor}
        stroke="#0f172a"
        strokeWidth="2.6"
      />
      <rect x="11" y="13" width="12" height="6" rx="3" fill={skin.highlightColor} opacity="0.8" />

      {/* Accessories */}
      {skin.accessory === 'leaf' && (
        <path
          d="M22 10 C25 2, 33 4, 30 11 Z"
          fill="#4ade80"
          stroke="#0f172a"
          strokeWidth="2"
        />
      )}
      {skin.accessory === 'horns' && (
        <>
          <polygon points="10,12 6,4 16,10" fill="#bae6fd" stroke="#0f172a" strokeWidth="2" />
          <polygon points="34,12 38,4 28,10" fill="#bae6fd" stroke="#0f172a" strokeWidth="2" />
        </>
      )}
      {skin.accessory === 'headband' && (
        <rect x="7" y="14" width="30" height="5" fill="#22d3ee" stroke="#0f172a" strokeWidth="1.8" />
      )}
      {skin.accessory === 'crown' && (
        <polygon
          points="12,11 15,3 22,8 29,3 32,11"
          fill="#facc15"
          stroke="#0f172a"
          strokeWidth="2"
        />
      )}

      {/* Eyes / Visor */}
      {skin.accessory === 'visor' ? (
        <rect
          x="13"
          y="18"
          width="20"
          height="8"
          rx="3"
          fill="#fde047"
          stroke="#0f172a"
          strokeWidth="2"
        />
      ) : (
        <>
          <ellipse cx="18" cy="22" rx="3.4" ry="4.4" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
          <ellipse cx="28" cy="22" rx="3.4" ry="4.4" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
          <circle cx="19" cy="22" r="1.8" fill="#0f172a" />
          <circle cx="29" cy="22" r="1.8" fill="#0f172a" />
        </>
      )}

      {/* Smile */}
      <path d="M18 30 Q23 34 28 30" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

interface CampaignMapViewProps {
  summary: CampaignSummarySnapshot;
  selectedWorld: number;
  selectedLevel: number;
  getLevelStats: (levelId: number) => any;
  isLevelUnlocked: (levelNumber: number, worldNumber: number) => boolean;
  onSelectWorld: (worldNum: number) => void;
  onSelectLevel: (levelIdx: number) => void;
  onPlayLevel: (levelIdx: number) => void;
  onToggleProgressionLock: () => void;
}

export function CampaignMapView({
  summary,
  selectedWorld,
  selectedLevel,
  getLevelStats,
  isLevelUnlocked,
  onSelectWorld,
  onSelectLevel,
  onPlayLevel,
  onToggleProgressionLock,
}: CampaignMapViewProps) {
  const worldProgressList = summary.worlds || [];
  const activeWorldMeta = WORLD_META.find((w) => w.number === selectedWorld) || WORLD_META[0];
  const worldLevels = CAMPAIGN_LEVELS.filter((l: any) => l.worldNumber === selectedWorld);
  const selectedLevelDef: any = CAMPAIGN_LEVELS[selectedLevel] || CAMPAIGN_LEVELS[0];

  const completionPct = Math.round(
    ((summary.completedCount || 0) / Math.max(1, summary.totalLevels || 30)) * 100
  );

  return (
    <div className="space-y-4">
      {/* Overall Campaign Progress Strip */}
      <div className="rounded-xl border-2 border-slate-900 bg-slate-50 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-display text-sm font-bold text-slate-950">
              Campaign Progress: {summary.completedCount}/{summary.totalLevels} Stages Cleared
            </p>
            <p className="text-xs text-slate-600 font-mono-tabular">
              {summary.totalStars}/{summary.maxStars || 90} Stars · {summary.bossesDefeated || 0}/6 Bosses · {summary.hiddenExitsFound || 0}/6 Hidden Exits · {completionPct}% Complete
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleProgressionLock}
            className={`inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-900 px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              summary.allUnlocked
                ? 'bg-sky-100 text-slate-900 hover:bg-sky-200'
                : 'bg-amber-300 text-slate-950 hover:bg-amber-200'
            }`}
            title="Toggle between All Stages Unlocked and Boss-Gated World Progression"
          >
            {summary.allUnlocked ? (
              <>
                <Unlock className="h-3.5 w-3.5" />
                Free Play: All 30 Unlocked
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                Boss-Gated Lock Active
              </>
            )}
          </button>
        </div>

        <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-md border border-slate-900 bg-slate-200">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>

      {/* Visual 6-World Selection Map */}
      <div className="relative rounded-xl border-2 border-slate-900 bg-gradient-to-b from-sky-50 to-slate-100 p-3.5">
        <div className="flex items-center justify-between mb-2.5">
          <span className="font-display text-sm font-bold text-slate-950">
            World Map (Select a World)
          </span>
          <span className="text-xs text-slate-600">
            Defeat each World Boss to unlock the next realm
          </span>
        </div>

        <div className="relative grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {WORLD_META.map((w) => {
            const wp = worldProgressList.find((item) => item.worldNumber === w.number);
            const worldUnlocked = summary.allUnlocked || (wp ? wp.unlocked : w.number === 1);
            const isSelected = selectedWorld === w.number;
            const bossDefeated = wp?.bossDefeated ?? false;
            const cleared = wp?.completedLevels ?? 0;
            const stars = wp?.stars ?? 0;

            return (
              <button
                key={w.id}
                type="button"
                disabled={!worldUnlocked}
                onClick={() => onSelectWorld(w.number)}
                className={`group relative flex flex-col justify-between rounded-xl border-2 p-2.5 text-left transition-transform ${
                  !worldUnlocked
                    ? 'border-slate-300 bg-slate-200/80 text-slate-400 cursor-not-allowed'
                    : isSelected
                    ? 'border-slate-900 bg-white -translate-y-0.5 shadow-[0_4px_0_#0f172a]'
                    : 'border-slate-900/70 bg-white/90 hover:border-slate-900 hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border-2 border-slate-900 font-display text-xs font-bold text-slate-950"
                    style={{ backgroundColor: worldUnlocked ? w.accent : '#cbd5e1' }}
                  >
                    W{w.number}
                  </span>
                  {!worldUnlocked ? (
                    <Lock className="h-4 w-4 text-slate-400" />
                  ) : bossDefeated ? (
                    <Crown className="h-4 w-4 text-amber-500 fill-amber-300" />
                  ) : cleared === 5 ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : null}
                </div>

                <div className="mt-2">
                  <p className="font-display text-xs font-bold text-slate-950 truncate">
                    {w.name}
                  </p>
                  {worldUnlocked ? (
                    <p className="mt-0.5 text-[11px] font-mono-tabular text-slate-600">
                      {cleared}/5 · {stars}/15 ★
                    </p>
                  ) : (
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Beat W{w.number - 1} Boss
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected World's 5 Stages */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-0.5">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-sm border border-slate-900"
              style={{ backgroundColor: activeWorldMeta.accent }}
            />
            <span className="font-display text-base font-bold text-slate-950">
              World {activeWorldMeta.number}: {activeWorldMeta.name}
            </span>
          </div>
          <span className="text-xs text-slate-600">{activeWorldMeta.subtitle}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {worldLevels.map((lvl: any) => {
            const idx = CAMPAIGN_LEVELS.findIndex((c: any) => c.id === lvl.id);
            const unlocked = isLevelUnlocked(lvl.levelNumber, lvl.worldNumber);
            const stats = getLevelStats(lvl.id);
            const isSelected = selectedLevel === idx;
            const stageNum = ((lvl.levelNumber - 1) % 5) + 1;

            return (
              <div
                key={lvl.id}
                className={`flex flex-col justify-between rounded-xl border-2 p-2.5 transition-colors ${
                  !unlocked
                    ? 'border-slate-200 bg-slate-100 text-slate-400'
                    : isSelected
                    ? 'border-slate-900 bg-sky-100 text-slate-950 shadow-[0_3px_0_#0f172a]'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-slate-900'
                }`}
              >
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(idx)}
                  className="text-left w-full flex-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-tabular text-[11px] font-bold text-slate-500">
                      {lvl.worldNumber}-{stageNum}
                    </span>
                    <div className="flex items-center gap-1">
                      {lvl.hiddenExit && (
                        <span title="Contains a Hidden Exit">
                          <Compass className="h-3.5 w-3.5 text-purple-600" />
                        </span>
                      )}
                      {lvl.isBossLevel && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          <Crown className="h-2.5 w-2.5" />
                          BOSS
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="mt-1 font-display text-sm font-bold leading-tight truncate">
                    {String(lvl.levelNumber).padStart(2, '0')}. {lvl.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                    {lvl.subtitle}
                  </p>
                </button>

                <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center justify-between gap-1">
                  {!unlocked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Lock className="h-3.5 w-3.5" />
                      Locked
                    </span>
                  ) : stats?.completed ? (
                    <div className="flex items-center justify-between w-full gap-1">
                      <span className="inline-flex items-center gap-0.5">
                        {Array.from({ length: 3 }).map((_, sIdx) => (
                          <Star
                            key={sIdx}
                            className={`h-3.5 w-3.5 ${
                              sIdx < (stats.stars || 1)
                                ? 'fill-amber-400 text-amber-600'
                                : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </span>
                      <span className="font-mono-tabular text-[11px] font-semibold text-slate-700">
                        {formatPlayTime(stats.bestTime)}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPlayLevel(idx)}
                      className="text-[11px] font-bold text-emerald-700 hover:underline whitespace-nowrap"
                    >
                      Unlocked · Play
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Stage Star Target Info */}
      {selectedLevelDef && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-slate-950">
              Stage {selectedLevelDef.levelNumber}: {selectedLevelDef.name}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="inline-flex items-center gap-1 font-mono-tabular">
              <Timer className="h-3.5 w-3.5 text-sky-600" />
              Par {selectedLevelDef.starConfig?.parTime ?? 45}s
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="inline-flex items-center gap-1 font-mono-tabular">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Max Deaths: {selectedLevelDef.starConfig?.maxDeaths ?? 0}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-slate-600">
              {selectedLevelDef.starConfig?.objectiveLabel}
            </span>
          </div>
          {selectedLevelDef.hiddenExit && (
            <span className="inline-flex items-center gap-1 font-semibold text-purple-700 whitespace-nowrap">
              <Compass className="h-3.5 w-3.5" />
              Hidden Exit Inside
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function RewardsAndSkinsPanel({
  summary,
  onUnlockSkin,
  onEquipSkin,
}: {
  summary: CampaignSummarySnapshot;
  onUnlockSkin: (skinId: string) => void;
  onEquipSkin: (skinId: string) => void;
}) {
  const unlockedSkins = new Set(summary.unlockedSkins || ['sky_bean']);
  const equippedSkin = summary.equippedSkin || 'sky_bean';
  const wallet = summary.walletCoins ?? 0;
  const secretRewards = summary.secretRewards || [];

  return (
    <div className="space-y-4">
      {/* Wallet & Treasure Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-900 bg-amber-50 p-3.5">
        <div>
          <p className="font-display text-base font-bold text-slate-950">
            Hero Wardrobe & Secret Relics
          </p>
          <p className="text-xs text-slate-600">
            Spend wallet coins or defeat World Bosses to unlock new character skins.
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono-tabular text-sm font-bold">
          <span className="inline-flex items-center gap-1.5 text-amber-800">
            <Coins className="h-4 w-4 fill-amber-400 text-slate-900" />
            Wallet: {wallet}
          </span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span className="inline-flex items-center gap-1.5 text-purple-800">
            <Gem className="h-4 w-4 fill-purple-400 text-slate-900" />
            Treasures: {summary.totalGems}
          </span>
        </div>
      </div>

      {/* 6 Unlockable Character Skins */}
      <div>
        <p className="font-display text-sm font-bold text-slate-950 mb-2">
          Character Skins ({unlockedSkins.size}/{SKIN_DEFS.length} Unlocked)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SKIN_DEFS.map((skin) => {
            const isUnlocked = unlockedSkins.has(skin.id);
            const isEquipped = equippedSkin === skin.id;
            const canAfford = wallet >= skin.coinCost;

            return (
              <div
                key={skin.id}
                className={`flex items-center gap-3 rounded-xl border-2 p-3 ${
                  isEquipped
                    ? 'border-slate-900 bg-sky-100 shadow-[0_3px_0_#0f172a]'
                    : isUnlocked
                    ? 'border-slate-300 bg-white'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="rounded-lg border-2 border-slate-900 bg-slate-100 p-1.5">
                  <SkinPortrait skinId={skin.id} size={42} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-bold text-slate-950 truncate">
                    {skin.name}
                  </p>
                  <p className="text-[11px] text-slate-600 line-clamp-2">
                    {skin.description}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    {isEquipped ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-900">
                        <Check className="h-3.5 w-3.5" />
                        Equipped
                      </span>
                    ) : isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onEquipSkin(skin.id)}
                        className="rounded-lg border-2 border-slate-900 bg-emerald-400 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-300 whitespace-nowrap"
                      >
                        Equip Skin
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onUnlockSkin(skin.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border-2 px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                          canAfford
                            ? 'border-slate-900 bg-amber-300 text-slate-950 hover:bg-amber-200'
                            : 'border-slate-300 bg-slate-200 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Coins className="h-3 w-3" />
                        Unlock ({skin.coinCost})
                      </button>
                    )}
                    {!isUnlocked && (
                      <span className="text-[10px] text-slate-500 truncate">
                        {skin.unlockHint}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Secret Milestone Rewards */}
      <div>
        <p className="font-display text-sm font-bold text-slate-950 mb-2">
          Secret Milestone Rewards
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {secretRewards.map((rw) => {
            const pct = Math.min(100, Math.round((rw.current / Math.max(1, rw.target)) * 100));
            return (
              <div
                key={rw.id}
                className={`rounded-xl border-2 p-3 ${
                  rw.unlocked
                    ? 'border-purple-600 bg-purple-50 text-slate-950'
                    : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles
                      className={`h-4 w-4 shrink-0 ${
                        rw.unlocked ? 'text-purple-600' : 'text-slate-400'
                      }`}
                    />
                    <span className="font-display text-sm font-bold">{rw.name}</span>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-amber-700 whitespace-nowrap">
                    +{rw.bonusCoins} Coins
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{rw.description}</p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded border border-slate-300 bg-slate-100">
                    <div
                      className={`h-full ${rw.unlocked ? 'bg-purple-600' : 'bg-sky-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[11px] font-bold text-slate-700">
                    {rw.current}/{rw.target}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ChallengesPanel({ summary }: { summary: CampaignSummarySnapshot }) {
  const challenges = summary.challenges || [];
  const completedCount = challenges.filter((c) => c.completed).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-slate-900 bg-slate-50 p-3.5">
        <div>
          <p className="font-display text-base font-bold text-slate-950">
            Mastery Challenges ({completedCount}/{challenges.length} Completed)
          </p>
          <p className="text-xs text-slate-600">
            Challenges automatically grant bonus Wallet Coins upon completion.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold text-amber-700">
          <Flame className="h-4 w-4 text-orange-500" />
          Bonus Coins Available
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {challenges.map((ch) => {
          const pct = Math.min(100, Math.round((ch.current / Math.max(1, ch.target)) * 100));
          return (
            <div
              key={ch.id}
              className={`rounded-xl border-2 p-3.5 ${
                ch.completed
                  ? 'border-emerald-600 bg-emerald-50 text-slate-950'
                  : 'border-slate-300 bg-white text-slate-900'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold">{ch.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{ch.description}</p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-amber-700 whitespace-nowrap shrink-0">
                  <Coins className="h-3.5 w-3.5 fill-amber-400 text-slate-900" />
                  +{ch.rewardCoins}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2.5">
                <div className="h-2.5 flex-1 overflow-hidden rounded border border-slate-900 bg-slate-100">
                  <div
                    className={`h-full transition-all ${
                      ch.completed ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-xs font-bold text-slate-800">
                  {ch.current}/{ch.target}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const ACH_CATEGORIES = ['All', 'Campaign', 'Worlds', 'Bosses', 'Mastery', 'Secrets', 'Rewards'];

export function AchievementsPanel({ summary }: { summary: CampaignSummarySnapshot }) {
  const [category, setCategory] = useState<string>('All');
  const unlockedSet = new Set(summary.achievements || []);
  const filtered =
    category === 'All'
      ? ACHIEVEMENT_DEFS
      : ACHIEVEMENT_DEFS.filter((a) => a.category === category);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-base font-bold text-slate-950">
          Achievement Trophies ({unlockedSet.size}/{ACHIEVEMENT_DEFS.length})
        </p>
        <div className="flex flex-wrap gap-1">
          {ACH_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                category === cat
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-80 overflow-y-auto pr-1">
        {filtered.map((ach) => {
          const earned = unlockedSet.has(ach.id);
          return (
            <div
              key={ach.id}
              className={`flex items-start gap-2.5 rounded-xl border-2 p-2.5 ${
                earned
                  ? 'border-amber-500 bg-amber-50 text-slate-950'
                  : 'border-slate-200 bg-slate-50 text-slate-400'
              }`}
            >
              <Trophy
                className={`h-5 w-5 shrink-0 mt-0.5 ${
                  earned ? 'text-amber-500' : 'text-slate-300'
                }`}
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold truncate">{ach.title}</p>
                <p className="text-[11px] opacity-85">{ach.description}</p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide opacity-70">
                  {ach.category} · {earned ? 'Unlocked' : 'Locked'}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function StatsAndSettingsPanel({
  summary,
  difficulty,
  muted,
  showTouchControls,
  autoLandscape,
  confirmResetSave,
  onChangeDifficulty,
  onToggleMute,
  onToggleTouchControls,
  onToggleAutoLandscape,
  onToggleProgressionLock,
  onResetSave,
}: {
  summary: CampaignSummarySnapshot;
  difficulty: string;
  muted: boolean;
  showTouchControls: boolean;
  autoLandscape: boolean;
  confirmResetSave: boolean;
  onChangeDifficulty: (mode: string) => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onToggleAutoLandscape: () => void;
  onToggleProgressionLock: () => void;
  onResetSave: () => void;
}) {
  const statRows = [
    { label: 'Stages Cleared', value: `${summary.completedCount}/${summary.totalLevels}` },
    { label: 'Campaign Stars', value: `${summary.totalStars}/${summary.maxStars || 90}` },
    { label: 'Bosses Defeated', value: `${summary.bossesDefeated ?? 0}/6` },
    { label: 'Hidden Exits Found', value: `${summary.hiddenExitsFound ?? 0}/6` },
    { label: 'Secret Treasures', value: `${summary.totalGems}` },
    { label: 'Stage Coins Found', value: `${summary.totalCoins}` },
    { label: 'Deathless Clears', value: `${summary.deathlessLevels ?? 0}` },
    { label: 'Speedrun Clears', value: `${summary.speedrunLevels ?? 0}` },
    { label: 'Surprises Survived', value: `${summary.surprisesTriggered ?? 0}` },
    { label: 'Total Play Time', value: formatPlayTime(summary.totalPlayTime || 0) },
    { label: 'Total Deaths', value: `${summary.totalDeaths ?? 0}` },
    { label: 'Stage Attempts', value: `${summary.totalRuns ?? 0}` },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Player Statistics */}
      <div className="rounded-xl border-2 border-slate-900 bg-slate-50 p-3.5">
        <p className="font-display text-base font-bold text-slate-950 mb-2.5">
          Player Statistics
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {statRows.map((row) => (
            <div
              key={row.label}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
            >
              <p className="text-[11px] text-slate-500">{row.label}</p>
              <p className="font-mono-tabular text-sm font-bold text-slate-950">
                {row.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Settings & Save Data */}
      <div className="rounded-xl border-2 border-slate-900 bg-white p-3.5 flex flex-col justify-between gap-3">
        <div className="space-y-3">
          <p className="font-display text-base font-bold text-slate-950">
            Gameplay Settings & Save
          </p>

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1.5">
              Troll AI Difficulty
            </p>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
              {Object.values(DIFFICULTY_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeDifficulty(preset.id)}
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center justify-between rounded-xl border-2 border-slate-900 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100"
            >
              <span className="inline-flex items-center gap-1.5">
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                Sound FX
              </span>
              <span>{muted ? 'Muted' : 'On'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTouchControls}
              className="flex items-center justify-between rounded-xl border-2 border-slate-900 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100"
            >
              <span className="inline-flex items-center gap-1.5">
                <Gamepad2 className="h-4 w-4" />
                Touch Pad
              </span>
              <span>{showTouchControls ? 'Visible' : 'Auto / Off'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleAutoLandscape}
            className="w-full flex items-center justify-between rounded-xl border-2 border-slate-900 bg-emerald-50 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-emerald-100"
          >
            <span className="inline-flex items-center gap-1.5">
              <Smartphone className="h-4 w-4 rotate-90" />
              Auto-Landscape Mode
            </span>
            <span>{autoLandscape ? 'Enabled (Auto)' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleProgressionLock}
            className="w-full flex items-center justify-between rounded-xl border-2 border-slate-900 bg-sky-50 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-sky-100"
          >
            <span className="inline-flex items-center gap-1.5">
              {summary.allUnlocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              Stage Unlock Mode
            </span>
            <span>{summary.allUnlocked ? 'All 30 Unlocked (Free Play)' : 'Boss-Gated Lock'}</span>
          </button>
        </div>

        <div className="border-t border-slate-200 pt-3 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            Saved locally · Schema v{summary.schemaVersion || 2}
          </span>
          <button
            type="button"
            onClick={onResetSave}
            className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
              confirmResetSave
                ? 'border-rose-700 bg-rose-500 text-white'
                : 'border-slate-300 bg-slate-100 text-slate-700 hover:border-slate-900'
            }`}
          >
            {confirmResetSave ? 'Confirm Reset Save?' : 'Reset Campaign Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
