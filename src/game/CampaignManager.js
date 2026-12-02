import {
  ACHIEVEMENT_DEFS,
  CHALLENGE_DEFS,
  SECRET_REWARD_DEFS,
  SKIN_DEFS,
  calculateStarRating,
} from './CampaignConfig.js';

export { ACHIEVEMENT_DEFS, CHALLENGE_DEFS, SECRET_REWARD_DEFS, SKIN_DEFS, calculateStarRating };

export const SAVE_SCHEMA_VERSION = 3;
const CAMPAIGN_STORAGE_KEY = 'gotcha_hollow_campaign_v1';

// Production release: levels are locked behind sequential stage & World Boss progression.
const DEFAULT_UNLOCK_ALL = false;

function createDefaultProgress(totalLevels = 30, enforceProgression = !DEFAULT_UNLOCK_ALL) {
  const allUnlocked = !enforceProgression;
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    unlockedLevel: allUnlocked ? totalLevels : 1,
    unlockedWorld: allUnlocked ? 6 : 1,
    allUnlocked,
    worldsBossDefeated: [],
    bossesDefeatedTypes: [],
    totalCoins: 0,
    walletCoins: 0,
    totalGems: 0,
    surprisesTriggered: 0,
    hiddenExitsFound: [],
    unlockedSkins: ['sky_bean'],
    equippedSkin: 'sky_bean',
    unlockedSecretRewards: [],
    claimedChallenges: [],
    levels: {}, // [levelId]: { completed, bestTime, minDeaths, coins, totalCoins, gems, totalGems, stars, speedrunCleared, deathlessCleared, hiddenExitFound }
    achievements: [],
    stats: {
      totalDeaths: 0,
      totalPlayTime: 0,
      totalRuns: 0,
    },
    settings: {
      muted: false,
      difficulty: 'adaptive',
      showTouchControls: null,
      autoLandscape: true,
    },
  };
}

/**
 * Safely migrates v1 or partial save payloads to schemaVersion 2.
 */
export function migrateSaveData(rawObj, totalLevels = 30, defaultEnforceProgression = !DEFAULT_UNLOCK_ALL) {
  const base = createDefaultProgress(totalLevels, defaultEnforceProgression);
  if (!rawObj || typeof rawObj !== 'object') {
    return base;
  }

  const migrated = {
    ...base,
    ...rawObj,
    schemaVersion: SAVE_SCHEMA_VERSION,
    levels: rawObj.levels && typeof rawObj.levels === 'object' ? { ...rawObj.levels } : {},
    achievements: Array.isArray(rawObj.achievements) ? [...new Set(rawObj.achievements)] : [],
    worldsBossDefeated: Array.isArray(rawObj.worldsBossDefeated)
      ? [...new Set(rawObj.worldsBossDefeated)]
      : [],
    bossesDefeatedTypes: Array.isArray(rawObj.bossesDefeatedTypes)
      ? [...new Set(rawObj.bossesDefeatedTypes)]
      : [],
    hiddenExitsFound: Array.isArray(rawObj.hiddenExitsFound)
      ? [...new Set(rawObj.hiddenExitsFound)]
      : [],
    unlockedSkins: Array.isArray(rawObj.unlockedSkins)
      ? [...new Set(['sky_bean', ...rawObj.unlockedSkins])]
      : ['sky_bean'],
    unlockedSecretRewards: Array.isArray(rawObj.unlockedSecretRewards)
      ? [...new Set(rawObj.unlockedSecretRewards)]
      : [],
    claimedChallenges: Array.isArray(rawObj.claimedChallenges)
      ? [...new Set(rawObj.claimedChallenges)]
      : [],
    stats: {
      ...base.stats,
      ...(rawObj.stats && typeof rawObj.stats === 'object' ? rawObj.stats : {}),
    },
    settings: {
      ...base.settings,
      ...(rawObj.settings && typeof rawObj.settings === 'object' ? rawObj.settings : {}),
    },
  };

  // Migrate v1 -> v2+ fields if upgrading from v1
  if ((rawObj.schemaVersion || 1) < 2) {
    if (typeof rawObj.walletCoins !== 'number') {
      migrated.walletCoins = Math.max(0, Number(rawObj.totalCoins) || 0);
    }
    // Derive defeated boss worlds from legacy boss achievements
    const legacyBossAchMap = {
      giant_troll_slayer: { world: 1, type: 'giant_troll' },
      lava_titan_slayer: { world: 2, type: 'lava_titan' },
      frost_beast_slayer: { world: 3, type: 'frost_beast' },
      shadow_king_slayer: { world: 4, type: 'shadow_king' },
      iron_crusher_slayer: { world: 5, type: 'iron_crusher' },
      game_master_slayer: { world: 6, type: 'game_master' },
    };
    for (const [achId, info] of Object.entries(legacyBossAchMap)) {
      if (migrated.achievements.includes(achId)) {
        if (!migrated.worldsBossDefeated.includes(info.world)) {
          migrated.worldsBossDefeated.push(info.world);
        }
        if (!migrated.bossesDefeatedTypes.includes(info.type)) {
          migrated.bossesDefeatedTypes.push(info.type);
        }
      }
    }
  }

  // Migrate pre-v3 saves (including unlocked test-phase saves) into boss-gated progression
  if ((rawObj.schemaVersion || 1) < 3 && defaultEnforceProgression) {
    migrated.allUnlocked = false;
    let contiguousWorld = 1;
    while (contiguousWorld <= 5 && migrated.worldsBossDefeated.includes(contiguousWorld)) {
      contiguousWorld++;
    }
    let highestCleared = 0;
    for (const [idStr, stat] of Object.entries(migrated.levels)) {
      if (stat && stat.completed) {
        const num = Number(idStr);
        const w = Math.ceil(num / 5);
        if (w <= contiguousWorld && num > highestCleared) {
          highestCleared = num;
        }
      }
    }
    const maxAllowedLevelByWorld = contiguousWorld * 5;
    migrated.unlockedWorld = Math.min(6, contiguousWorld);
    migrated.unlockedLevel = Math.max(
      1,
      Math.min(totalLevels, Math.min(highestCleared + 1, maxAllowedLevelByWorld))
    );
  }

  // Ensure valid skin equipped
  if (!migrated.unlockedSkins.includes(migrated.equippedSkin)) {
    migrated.equippedSkin = 'sky_bean';
  }

  return migrated;
}

export class CampaignManager {
  constructor(totalLevels = 30, options = {}) {
    this.totalLevels = totalLevels;
    this.enforceProgressionDefault = options.enforceProgression ?? !DEFAULT_UNLOCK_ALL;
    this.progress = this._load(options.enforceProgression);
  }

  _load(explicitEnforceProgression) {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultProgress(this.totalLevels, this.enforceProgressionDefault);
    }
    try {
      const raw = window.localStorage.getItem(CAMPAIGN_STORAGE_KEY);
      if (!raw) {
        return createDefaultProgress(this.totalLevels, this.enforceProgressionDefault);
      }
      const parsed = JSON.parse(raw);
      const migrated = migrateSaveData(parsed, this.totalLevels, this.enforceProgressionDefault);
      if (explicitEnforceProgression === true) {
        migrated.allUnlocked = false;
      } else if (explicitEnforceProgression === false) {
        migrated.allUnlocked = true;
      }
      return migrated;
    } catch {
      return createDefaultProgress(this.totalLevels, this.enforceProgressionDefault);
    }
  }

  _save() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(this.progress));
    } catch {
      // Ignore storage quota errors
    }
  }

  isWorldUnlocked(worldNumber) {
    if (this.progress.allUnlocked) return true;
    if (worldNumber <= 1) return true;
    return (
      this.progress.worldsBossDefeated.includes(worldNumber - 1) ||
      worldNumber <= (this.progress.unlockedWorld || 1)
    );
  }

  isLevelUnlocked(levelNumber, worldNumber = Math.ceil(levelNumber / 5)) {
    if (this.progress.allUnlocked) return true;
    if (!this.isWorldUnlocked(worldNumber)) return false;
    return levelNumber <= this.progress.unlockedLevel;
  }

  setAllUnlocked(allUnlocked) {
    this.progress.allUnlocked = Boolean(allUnlocked);
    if (this.progress.allUnlocked) {
      this.progress.unlockedLevel = this.totalLevels;
      this.progress.unlockedWorld = 6;
    } else {
      // Recompute earned progression boundary from completed levels + defeated bosses
      let highestCleared = 0;
      for (const [idStr, stat] of Object.entries(this.progress.levels)) {
        if (stat.completed) {
          const num = Number(idStr);
          if (num > highestCleared) highestCleared = num;
        }
      }
      const maxUnlockedByBoss =
        1 + this.progress.worldsBossDefeated.filter((w) => w >= 1 && w <= 5).length;
      const maxAllowedLevelByWorld = maxUnlockedByBoss * 5;
      this.progress.unlockedWorld = Math.min(6, maxUnlockedByBoss);
      this.progress.unlockedLevel = Math.max(
        1,
        Math.min(this.totalLevels, Math.min(highestCleared + 1, maxAllowedLevelByWorld))
      );
    }
    this._save();
  }

  unlockAll() {
    this.setAllUnlocked(true);
  }

  resetProgress(enforceProgression = this.enforceProgressionDefault) {
    const savedSettings = { ...this.progress.settings };
    this.progress = createDefaultProgress(this.totalLevels, enforceProgression);
    this.progress.settings = savedSettings;
    this._save();
  }

  updateSettings(partial) {
    this.progress.settings = {
      ...this.progress.settings,
      ...partial,
    };
    this._save();
  }

  getSettings() {
    return { ...this.progress.settings };
  }

  recordDeath(count = 1) {
    this.progress.stats.totalDeaths = (this.progress.stats.totalDeaths || 0) + count;
    this._save();
  }

  recordRunStarted() {
    this.progress.stats.totalRuns = (this.progress.stats.totalRuns || 0) + 1;
    this._save();
  }

  getLevelStats(levelId) {
    return this.progress.levels[String(levelId)] || null;
  }

  getUnlockedAchievements() {
    return new Set(this.progress.achievements);
  }

  equipSkin(skinId) {
    if (!this.progress.unlockedSkins.includes(skinId)) return false;
    this.progress.equippedSkin = skinId;
    this._save();
    return true;
  }

  unlockSkin(skinId) {
    const def = SKIN_DEFS.find((s) => s.id === skinId);
    if (!def) return { success: false, reason: 'Unknown skin' };
    if (this.progress.unlockedSkins.includes(skinId)) {
      this.progress.equippedSkin = skinId;
      this._save();
      return { success: true, alreadyUnlocked: true };
    }
    if ((this.progress.walletCoins || 0) < def.coinCost) {
      return { success: false, reason: 'Not enough coins' };
    }
    this.progress.walletCoins -= def.coinCost;
    this.progress.unlockedSkins.push(skinId);
    this.progress.equippedSkin = skinId;
    this._save();
    return { success: true };
  }

  recordSurpriseTriggered() {
    this.progress.surprisesTriggered = (this.progress.surprisesTriggered || 0) + 1;
    const newlyUnlocked = [];
    if (this.progress.surprisesTriggered >= 10) {
      this._grantAchievement('troll_survivor', newlyUnlocked);
    }
    this._checkSecretRewards();
    this._save();
    return newlyUnlocked;
  }

  recordBossDefeated(bossType, worldNumber = null) {
    const newlyUnlocked = [];
    const map = {
      giant_troll: { ach: 'giant_troll_slayer', world: 1 },
      lava_titan: { ach: 'lava_titan_slayer', world: 2 },
      frost_beast: { ach: 'frost_beast_slayer', world: 3 },
      shadow_king: { ach: 'shadow_king_slayer', world: 4 },
      iron_crusher: { ach: 'iron_crusher_slayer', world: 5 },
      game_master: { ach: 'game_master_slayer', world: 6 },
    };
    const info = map[bossType];
    if (info) {
      this._grantAchievement(info.ach, newlyUnlocked);
      const wNum = worldNumber || info.world;
      if (!this.progress.worldsBossDefeated.includes(wNum)) {
        this.progress.worldsBossDefeated.push(wNum);
      }
      if (!this.progress.bossesDefeatedTypes.includes(bossType)) {
        this.progress.bossesDefeatedTypes.push(bossType);
      }
      // Unlock next world when boss is defeated!
      if (wNum < 6) {
        this.progress.unlockedWorld = Math.max(this.progress.unlockedWorld || 1, wNum + 1);
        const firstNextWorldLevel = wNum * 5 + 1;
        this.progress.unlockedLevel = Math.max(
          this.progress.unlockedLevel || 1,
          firstNextWorldLevel
        );
      }
    }

    // Unlock milestone skin tied to this boss
    const unlockedSkins = [];
    for (const skin of SKIN_DEFS) {
      if (skin.unlockBoss === bossType && !this.progress.unlockedSkins.includes(skin.id)) {
        this.progress.unlockedSkins.push(skin.id);
        unlockedSkins.push(skin);
      }
    }

    this._checkChallengesAndRewards();
    this._save();
    return newlyUnlocked;
  }

  recordLevelCleared({
    levelDef,
    levelId,
    levelNumber,
    worldNumber,
    time,
    deaths,
    coins,
    totalCoins,
    gems,
    totalGems,
    usedHiddenExit = false,
  }) {
    const key = String(levelId);
    const prev = this.progress.levels[key];
    const effectiveDef = levelDef || { levelNumber, difficultyRank: Math.ceil(levelNumber / 5) };
    const rating = calculateStarRating(effectiveDef, {
      time,
      deaths,
      coins,
      totalCoins,
      gems,
      totalGems,
      usedHiddenExit,
    });

    const prevCoins = prev?.coins || 0;
    const prevGems = prev?.gems || 0;
    const deltaCoins = Math.max(0, coins - prevCoins);
    const deltaGems = Math.max(0, gems - prevGems);
    const isFirstClear = !prev?.completed;

    // Grant wallet coins for newly collected stage coins + hidden treasure/exit bonus
    let earnedWalletCoins = deltaCoins + deltaGems * 5;
    if (isFirstClear && earnedWalletCoins === 0) earnedWalletCoins += 1;
    if (usedHiddenExit && !this.progress.hiddenExitsFound.includes(levelId)) {
      this.progress.hiddenExitsFound.push(levelId);
      earnedWalletCoins += 5;
    }

    this.progress.walletCoins = (this.progress.walletCoins || 0) + earnedWalletCoins;
    this.progress.stats.totalPlayTime = (this.progress.stats.totalPlayTime || 0) + Math.max(0, time);

    this.progress.levels[key] = {
      completed: true,
      bestTime: prev?.bestTime != null ? Math.min(prev.bestTime, time) : time,
      minDeaths: prev?.minDeaths != null ? Math.min(prev.minDeaths, deaths) : deaths,
      coins: Math.max(prevCoins, coins),
      totalCoins,
      gems: Math.max(prevGems, gems),
      totalGems,
      stars: Math.max(prev?.stars || 0, rating.stars),
      speedrunCleared: Boolean(prev?.speedrunCleared || rating.timeMet),
      deathlessCleared: Boolean(prev?.deathlessCleared || deaths === 0),
      hiddenExitFound: Boolean(prev?.hiddenExitFound || usedHiddenExit),
    };

    // Recompute campaign aggregates
    const metrics = this._computeAggregateMetrics();
    this.progress.totalCoins = metrics.sumCoins;
    this.progress.totalGems = metrics.sumGems;

    // Sequential progression inside the currently unlocked world
    const wNum = worldNumber || Math.ceil(levelNumber / 5);
    const maxLevelForWorld = wNum * 5;
    if (levelNumber >= this.progress.unlockedLevel) {
      if (levelNumber < maxLevelForWorld) {
        this.progress.unlockedLevel = Math.min(this.totalLevels, levelNumber + 1);
      } else if (this.progress.worldsBossDefeated.includes(wNum) && levelNumber < this.totalLevels) {
        this.progress.unlockedLevel = Math.min(this.totalLevels, levelNumber + 1);
      }
    }

    const newlyUnlocked = [];
    this._grantAchievement('first_clear', newlyUnlocked);
    if (deaths === 0) this._grantAchievement('deathless_stage', newlyUnlocked);
    if (metrics.deathlessLevels >= 5) this._grantAchievement('untouchable_five', newlyUnlocked);
    if (metrics.speedrunLevels >= 5) this._grantAchievement('speed_demon', newlyUnlocked);
    if (metrics.totalStars >= 30) this._grantAchievement('three_star_ace', newlyUnlocked);
    if (metrics.sumGems >= 3) this._grantAchievement('secret_hunter', newlyUnlocked);
    if (metrics.sumGems >= 15) this._grantAchievement('treasure_master', newlyUnlocked);
    if (metrics.sumCoins >= 25) this._grantAchievement('coin_collector', newlyUnlocked);
    if (this.progress.hiddenExitsFound.length >= 1) {
      this._grantAchievement('hidden_exit_finder', newlyUnlocked);
    }
    if (this.progress.hiddenExitsFound.length >= 6) {
      this._grantAchievement('secret_path_legend', newlyUnlocked);
    }

    // World completion achievements (all 5 stages in world W cleared)
    for (let w = 1; w <= 6; w++) {
      let worldComplete = true;
      for (let lv = (w - 1) * 5 + 1; lv <= w * 5; lv++) {
        if (!this.progress.levels[String(lv)]?.completed) {
          worldComplete = false;
          break;
        }
      }
      if (worldComplete) {
        this._grantAchievement(`world_${w}_clear`, newlyUnlocked);
      }
    }

    if (metrics.completedCount >= this.totalLevels) {
      this._grantAchievement('campaign_complete', newlyUnlocked);
    }

    const newlyClaimedChallenges = this._checkChallengesAndRewards();
    const newlyUnlockedRewards = this._checkSecretRewards();

    this._save();
    return {
      newlyUnlocked,
      rating,
      earnedWalletCoins,
      newlyClaimedChallenges,
      newlyUnlockedRewards,
    };
  }

  _computeAggregateMetrics() {
    let sumCoins = 0;
    let sumGems = 0;
    let completedCount = 0;
    let totalStars = 0;
    let deathlessLevels = 0;
    let speedrunLevels = 0;
    let threeStarLevels = 0;

    for (const stat of Object.values(this.progress.levels)) {
      if (stat.completed) completedCount++;
      sumCoins += stat.coins || 0;
      sumGems += stat.gems || 0;
      totalStars += stat.stars || 0;
      if (stat.deathlessCleared) deathlessLevels++;
      if (stat.speedrunCleared) speedrunLevels++;
      if ((stat.stars || 0) >= 3) threeStarLevels++;
    }

    return {
      sumCoins,
      sumGems,
      completedCount,
      totalStars,
      deathlessLevels,
      speedrunLevels,
      threeStarLevels,
      bossesDefeated: this.progress.bossesDefeatedTypes.length,
      hiddenExitsFound: this.progress.hiddenExitsFound.length,
      treasuresFound: sumGems,
      surprises: this.progress.surprisesTriggered || 0,
    };
  }

  _checkChallengesAndRewards() {
    const metrics = this._computeAggregateMetrics();
    const newlyClaimed = [];
    for (const ch of CHALLENGE_DEFS) {
      const val = metrics[ch.metric] || 0;
      if (val >= ch.target && !this.progress.claimedChallenges.includes(ch.id)) {
        this.progress.claimedChallenges.push(ch.id);
        this.progress.walletCoins = (this.progress.walletCoins || 0) + ch.rewardCoins;
        newlyClaimed.push(ch);
      }
    }
    return newlyClaimed;
  }

  _checkSecretRewards() {
    const metrics = this._computeAggregateMetrics();
    const newlyUnlocked = [];
    for (const rw of SECRET_REWARD_DEFS) {
      if (this.progress.unlockedSecretRewards.includes(rw.id)) continue;
      let val = 0;
      if (rw.requirementType === 'treasures') val = metrics.treasuresFound;
      else if (rw.requirementType === 'hidden_exits') val = metrics.hiddenExitsFound;
      else if (rw.requirementType === 'surprises') val = metrics.surprises;
      else if (rw.requirementType === 'stars') val = metrics.totalStars;

      if (val >= rw.target) {
        this.progress.unlockedSecretRewards.push(rw.id);
        this.progress.walletCoins = (this.progress.walletCoins || 0) + rw.bonusCoins;
        newlyUnlocked.push(rw);
      }
    }
    return newlyUnlocked;
  }

  getChallengeStates() {
    const metrics = this._computeAggregateMetrics();
    return CHALLENGE_DEFS.map((ch) => {
      const current = Math.min(ch.target, metrics[ch.metric] || 0);
      return {
        ...ch,
        current,
        completed: this.progress.claimedChallenges.includes(ch.id) || current >= ch.target,
      };
    });
  }

  getSecretRewardStates() {
    const metrics = this._computeAggregateMetrics();
    return SECRET_REWARD_DEFS.map((rw) => {
      let current = 0;
      if (rw.requirementType === 'treasures') current = metrics.treasuresFound;
      else if (rw.requirementType === 'hidden_exits') current = metrics.hiddenExitsFound;
      else if (rw.requirementType === 'surprises') current = metrics.surprises;
      else if (rw.requirementType === 'stars') current = metrics.totalStars;
      return {
        ...rw,
        current: Math.min(rw.target, current),
        unlocked: this.progress.unlockedSecretRewards.includes(rw.id),
      };
    });
  }

  getWorldProgress() {
    const worlds = [];
    for (let w = 1; w <= 6; w++) {
      let completedLevels = 0;
      let stars = 0;
      for (let lv = (w - 1) * 5 + 1; lv <= w * 5; lv++) {
        const st = this.progress.levels[String(lv)];
        if (st?.completed) completedLevels++;
        stars += st?.stars || 0;
      }
      worlds.push({
        worldNumber: w,
        unlocked: this.isWorldUnlocked(w),
        bossDefeated: this.progress.worldsBossDefeated.includes(w),
        completedLevels,
        totalLevels: 5,
        stars,
        maxStars: 15,
      });
    }
    return worlds;
  }

  _grantAchievement(id, outList) {
    if (!this.progress.achievements.includes(id)) {
      this.progress.achievements.push(id);
      const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
      if (def) outList.push(def);
    }
  }

  getSummary() {
    const metrics = this._computeAggregateMetrics();
    return {
      schemaVersion: this.progress.schemaVersion,
      unlockedLevel: this.progress.unlockedLevel,
      unlockedWorld: this.progress.unlockedWorld,
      allUnlocked: this.progress.allUnlocked,
      completedCount: metrics.completedCount,
      totalLevels: this.totalLevels,
      totalCoins: metrics.sumCoins,
      walletCoins: this.progress.walletCoins || 0,
      totalGems: metrics.sumGems,
      totalStars: metrics.totalStars,
      maxStars: this.totalLevels * 3,
      deathlessLevels: metrics.deathlessLevels,
      speedrunLevels: metrics.speedrunLevels,
      threeStarLevels: metrics.threeStarLevels,
      hiddenExitsFound: metrics.hiddenExitsFound,
      bossesDefeated: metrics.bossesDefeated,
      surprisesTriggered: metrics.surprises,
      totalDeaths: this.progress.stats.totalDeaths || 0,
      totalPlayTime: this.progress.stats.totalPlayTime || 0,
      totalRuns: this.progress.stats.totalRuns || 0,
      worldsBossDefeated: [...this.progress.worldsBossDefeated],
      unlockedSkins: [...this.progress.unlockedSkins],
      equippedSkin: this.progress.equippedSkin || 'sky_bean',
      unlockedSecretRewards: [...this.progress.unlockedSecretRewards],
      achievements: [...this.progress.achievements],
      challenges: this.getChallengeStates(),
      secretRewards: this.getSecretRewardStates(),
      worlds: this.getWorldProgress(),
      settings: this.getSettings(),
    };
  }
}
