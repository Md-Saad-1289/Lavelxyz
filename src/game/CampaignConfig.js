export const SKIN_DEFS = [
  {
    id: 'sky_bean',
    name: 'Sky Hopper',
    description: 'Classic blue jumper ready for any trap.',
    bodyColor: '#38bdf8',
    highlightColor: '#7dd3fc',
    bootColor: '#ea580c',
    tuftColor: '#fde047',
    accessory: 'none',
    coinCost: 0,
    unlockHint: 'Starter Skin',
  },
  {
    id: 'emerald_scout',
    name: 'Valley Ranger',
    description: 'Forest tunic forged after taming Green Valley.',
    bodyColor: '#22c55e',
    highlightColor: '#86efac',
    bootColor: '#92400e',
    tuftColor: '#bef264',
    accessory: 'leaf',
    coinCost: 15,
    unlockBoss: 'giant_troll',
    unlockHint: 'Defeat Giant Troll or 15 Coins',
  },
  {
    id: 'magma_knight',
    name: 'Magma Knight',
    description: 'Heat-forged shell with glowing ember visor.',
    bodyColor: '#dc2626',
    highlightColor: '#fb923c',
    bootColor: '#451a03',
    tuftColor: '#fde047',
    accessory: 'visor',
    coinCost: 30,
    unlockBoss: 'lava_titan',
    unlockHint: 'Defeat Lava Titan or 30 Coins',
  },
  {
    id: 'frost_yeti',
    name: 'Frost Yeti',
    description: 'Glacial coat built for slippery nightmares.',
    bodyColor: '#e0f2fe',
    highlightColor: '#bae6fd',
    bootColor: '#0284c7',
    tuftColor: '#67e8f9',
    accessory: 'horns',
    coinCost: 45,
    unlockBoss: 'frost_beast',
    unlockHint: 'Defeat Frost Beast or 45 Coins',
  },
  {
    id: 'shadow_ninja',
    name: 'Shadow Ninja',
    description: 'Stealth violet runner with a phantom headband.',
    bodyColor: '#312e81',
    highlightColor: '#6366f1',
    bootColor: '#0f172a',
    tuftColor: '#22d3ee',
    accessory: 'headband',
    coinCost: 60,
    unlockBoss: 'shadow_king',
    unlockHint: 'Defeat Shadow King or 60 Coins',
  },
  {
    id: 'chaos_crown',
    name: 'Chaos Champion',
    description: 'Royal magenta & gold attire of the true Game Master.',
    bodyColor: '#db2777',
    highlightColor: '#f472b6',
    bootColor: '#facc15',
    tuftColor: '#fde047',
    accessory: 'crown',
    coinCost: 85,
    unlockBoss: 'game_master',
    unlockHint: 'Defeat The Game Master or 85 Coins',
  },
];

export const SECRET_REWARD_DEFS = [
  {
    id: 'golden_mallet',
    name: 'Golden Mallet Crest',
    description: 'Earned by collecting 6 Secret Treasures across worlds.',
    requirementType: 'treasures',
    target: 6,
    bonusCoins: 15,
  },
  {
    id: 'phantom_compass',
    name: 'Phantom Exit Compass',
    description: 'Earned by discovering 3 Hidden Exits.',
    requirementType: 'hidden_exits',
    target: 3,
    bonusCoins: 20,
  },
  {
    id: 'troll_charm',
    name: 'Unflinching Troll Charm',
    description: 'Earned by surviving 20 Surprise Troll Events.',
    requirementType: 'surprises',
    target: 20,
    bonusCoins: 15,
  },
  {
    id: 'star_relic',
    name: 'Celestial 45-Star Relic',
    description: 'Earned by collecting 45 Campaign Stars.',
    requirementType: 'stars',
    target: 45,
    bonusCoins: 30,
  },
];

export const CHALLENGE_DEFS = [
  {
    id: 'no_death',
    title: 'No Death Challenge',
    description: 'Clear 5 different campaign levels without a single death.',
    metric: 'deathlessLevels',
    target: 5,
    rewardCoins: 20,
  },
  {
    id: 'speedrun',
    title: 'Speedrun Challenge',
    description: 'Beat the Par Time on 8 campaign stages.',
    metric: 'speedrunLevels',
    target: 8,
    rewardCoins: 25,
  },
  {
    id: 'secret_hunter',
    title: 'Secret Hunter',
    description: 'Find 15 hidden Secret Gems or Treasure Chests.',
    metric: 'treasuresFound',
    target: 15,
    rewardCoins: 25,
  },
  {
    id: 'boss_master',
    title: 'Boss Master',
    description: 'Defeat all 6 World Bosses across the campaign.',
    metric: 'bossesDefeated',
    target: 6,
    rewardCoins: 35,
  },
  {
    id: 'perfect_completion',
    title: 'Perfect Completion',
    description: 'Earn a 3-Star Rating on 12 campaign levels.',
    metric: 'threeStarLevels',
    target: 12,
    rewardCoins: 40,
  },
  {
    id: 'hidden_exit',
    title: 'Hidden Exit Challenge',
    description: 'Discover all 6 secret Hidden Exits in the campaign.',
    metric: 'hiddenExitsFound',
    target: 6,
    rewardCoins: 40,
  },
];

export const ACHIEVEMENT_DEFS = [
  { id: 'first_clear', category: 'Campaign', title: 'First Step', description: 'Clear your first campaign level.' },
  { id: 'world_1_clear', category: 'Worlds', title: 'Valley Conqueror', description: 'Complete all 5 stages of World 1: Green Valley.' },
  { id: 'world_2_clear', category: 'Worlds', title: 'Volcano Survivor', description: 'Complete all 5 stages of World 2: Lava Kingdom.' },
  { id: 'world_3_clear', category: 'Worlds', title: 'Blizzard Runner', description: 'Complete all 5 stages of World 3: Frozen Nightmare.' },
  { id: 'world_4_clear', category: 'Worlds', title: 'Ghost Walker', description: 'Complete all 5 stages of World 4: Haunted Forest.' },
  { id: 'world_5_clear', category: 'Worlds', title: 'Factory Breaker', description: 'Complete all 5 stages of World 5: Mechanical Factory.' },
  { id: 'world_6_clear', category: 'Worlds', title: 'Chaos Tamer', description: 'Complete all 5 stages of World 6: Chaos Dimension.' },
  { id: 'giant_troll_slayer', category: 'Bosses', title: 'Troll Tamer', description: 'Defeat Giant Troll in Green Valley.' },
  { id: 'lava_titan_slayer', category: 'Bosses', title: 'Magma Breaker', description: 'Defeat Lava Titan in Lava Kingdom.' },
  { id: 'frost_beast_slayer', category: 'Bosses', title: 'Ice Shatterer', description: 'Defeat Frost Beast in Frozen Nightmare.' },
  { id: 'shadow_king_slayer', category: 'Bosses', title: 'Shadow Banisher', description: 'Defeat Shadow King in Haunted Forest.' },
  { id: 'iron_crusher_slayer', category: 'Bosses', title: 'Scrapper', description: 'Defeat Iron Crusher in Mechanical Factory.' },
  { id: 'game_master_slayer', category: 'Bosses', title: 'Master of Chaos', description: 'Defeat The Game Master on Level 30.' },
  { id: 'deathless_stage', category: 'Mastery', title: 'Untouchable', description: 'Clear any campaign level with 0 deaths.' },
  { id: 'untouchable_five', category: 'Mastery', title: 'Flawless Five', description: 'Clear 5 different levels with 0 deaths.' },
  { id: 'speed_demon', category: 'Mastery', title: 'Speed Runner', description: 'Beat Par Time on 5 different levels.' },
  { id: 'three_star_ace', category: 'Mastery', title: 'Star Collector', description: 'Earn 30 total campaign stars.' },
  { id: 'secret_hunter', category: 'Secrets', title: 'Secret Hunter', description: 'Find 3 hidden treasures or Secret Gems.' },
  { id: 'treasure_master', category: 'Secrets', title: 'Treasure Master', description: 'Find 15 hidden treasures or Secret Gems.' },
  { id: 'hidden_exit_finder', category: 'Secrets', title: 'Off the Beaten Path', description: 'Discover your first Hidden Exit.' },
  { id: 'secret_path_legend', category: 'Secrets', title: 'Portal Seeker', description: 'Discover all 6 Hidden Exits.' },
  { id: 'coin_collector', category: 'Rewards', title: 'Gold Rush', description: 'Collect 25 Golden Coins across the campaign.' },
  { id: 'troll_survivor', category: 'Rewards', title: 'Unbothered', description: 'Trigger 10 surprise troll events and keep going.' },
  { id: 'campaign_complete', category: 'Campaign', title: 'Campaign Legend', description: 'Complete all 30 levels of Gotcha! Hollow.' },
];

export function getDefaultStarConfig(levelDef) {
  const rank = levelDef.difficultyRank || Math.ceil((levelDef.levelNumber || 1) / 5);
  const isBoss = Boolean(levelDef.bosses && levelDef.bosses.length > 0);
  const basePar = isBoss ? 68 : Math.round((levelDef.width || 2600) / 52) + rank * 3;
  return {
    parTime: levelDef.starConfig?.parTime ?? basePar,
    maxDeaths: levelDef.starConfig?.maxDeaths ?? (rank >= 4 || isBoss ? 1 : 0),
    minCollectibleRatio: levelDef.starConfig?.minCollectibleRatio ?? 0.75,
    objectiveLabel:
      levelDef.starConfig?.objectiveLabel ??
      (levelDef.hiddenExit
        ? 'Find the Hidden Exit or gather all treasures'
        : isBoss
        ? 'Defeat the Boss within 1 death'
        : 'Collect all treasures & beat Par Time'),
  };
}

/**
 * Evaluates 1-3 Stars based on death count, completion time, collectibles found,
 * and optional level objectives using configurable per-level thresholds.
 */
export function calculateStarRating(levelDef, runStats) {
  const cfg = getDefaultStarConfig(levelDef);
  const deaths = runStats.deaths ?? 0;
  const time = runStats.time ?? 999;
  const totalCoins = runStats.totalCoins ?? 0;
  const totalGems = runStats.totalGems ?? 0;
  const totalCollectibles = totalCoins + totalGems;
  const foundCollectibles = (runStats.coins ?? 0) + (runStats.gems ?? 0);
  const collectibleRatio = totalCollectibles > 0 ? foundCollectibles / totalCollectibles : 1;

  const deathMet = deaths <= cfg.maxDeaths;
  const timeMet = time <= cfg.parTime;
  const collectiblesMet = collectibleRatio >= cfg.minCollectibleRatio;
  const optionalMet = Boolean(runStats.usedHiddenExit) || (collectiblesMet && deaths === 0);

  let criteriaMet = 0;
  if (deathMet) criteriaMet++;
  if (timeMet) criteriaMet++;
  if (collectiblesMet) criteriaMet++;
  if (optionalMet && criteriaMet < 3) criteriaMet++;

  let stars = 1;
  if (deathMet && timeMet && collectiblesMet) {
    stars = 3;
  } else if (criteriaMet >= 2) {
    stars = 2;
  }

  return {
    stars,
    deathMet,
    timeMet,
    collectiblesMet,
    optionalMet,
    thresholds: cfg,
    collectibleRatio,
  };
}
