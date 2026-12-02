import { getDefaultStarConfig } from './CampaignConfig.js';
import { buildLevelFromGrid } from './LevelData.js';

export const WORLD_META = [
  {
    id: 'green_valley',
    number: 1,
    name: 'Green Valley',
    subtitle: 'Sunny meadows with sneaky floors and a giant surprise.',
    accent: '#22c55e',
    badgeBg: 'bg-emerald-100 border-emerald-500 text-emerald-950',
  },
  {
    id: 'lava_world',
    number: 2,
    name: 'Lava Kingdom',
    subtitle: 'Volcanic chasms, falling boulders, and the Lava Titan.',
    accent: '#f97316',
    badgeBg: 'bg-orange-100 border-orange-500 text-orange-950',
  },
  {
    id: 'frozen_world',
    number: 3,
    name: 'Frozen Nightmare',
    subtitle: 'Frictionless ice rinks, falling icicles, and Frost Beast.',
    accent: '#38bdf8',
    badgeBg: 'bg-sky-100 border-sky-500 text-sky-950',
  },
  {
    id: 'haunted_forest',
    number: 4,
    name: 'Haunted Forest',
    subtitle: 'Ghost bridges, phantom ambushes, and the Shadow King.',
    accent: '#a855f7',
    badgeBg: 'bg-purple-100 border-purple-500 text-purple-950',
  },
  {
    id: 'mechanical_factory',
    number: 5,
    name: 'Mechanical Factory',
    subtitle: 'Steam jets, crushing steel walls, and Iron Crusher.',
    accent: '#f59e0b',
    badgeBg: 'bg-amber-100 border-amber-500 text-amber-950',
  },
  {
    id: 'chaos_dimension',
    number: 6,
    name: 'Chaos Dimension',
    subtitle: 'Reality breaks, inverted gravity, and The Game Master.',
    accent: '#ec4899',
    badgeBg: 'bg-fuchsia-100 border-fuchsia-500 text-fuchsia-950',
  },
];

function defineCampaignLevel(cfg) {
  const base = buildLevelFromGrid(cfg);
  const merged = {
    ...base,
    levelNumber: cfg.levelNumber,
    worldNumber: cfg.worldNumber,
    isBossLevel: Boolean(cfg.bosses && cfg.bosses.length > 0),
    collectibles: cfg.collectibles || [],
    hiddenExit: cfg.hiddenExit || null,
    challengeHint: cfg.challengeHint || 'Reach the golden crown flag!',
  };
  merged.starConfig = getDefaultStarConfig({ ...merged, starConfig: cfg.starConfig });
  return merged;
}

export const CAMPAIGN_LEVELS = [
  // =========================================================================
  // WORLD 1: GREEN VALLEY (Levels 1 - 5)
  // =========================================================================
  defineCampaignLevel({
    id: 1,
    levelNumber: 1,
    worldNumber: 1,
    world: 'green_valley',
    name: 'The Beginning',
    subtitle: 'A peaceful sunny stroll... mostly.',
    difficultyRank: 1,
    width: 2440,
    height: 560,
    spawn: { x: 68, y: 372 },
    signs: [
      { x: 170, y: 420, text: 'Easy start!' },
      { x: 1080, y: 420, text: 'Trust me?' },
    ],
    props: [
      { x: 120, y: 420 },
      { x: 640, y: 420 },
      { x: 1220, y: 420 },
      { x: 2040, y: 380 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 11, 4] }, // 0..440
      { template: 'solid_ground', args: [13.5, 10.5, 9, 4] }, // 540..900 (gap 100)
      { template: 'step_ledge', args: [17, 8.5, 3] }, // secret high jump 680..800 y=340
      { template: 'solid_ground', args: [25, 10.5, 10, 4] }, // 1000..1400 (gap 100)
      { template: 'step_ledge', args: [36.5, 9.2, 3] }, // 1460..1580 y=368
      { template: 'solid_ground', args: [41.5, 9.5, 19.5, 5] }, // 1660..2440 y=380
    ],
    platforms: [{ x: 720, y: 245, width: 42, height: 32, type: 'invisible' }],
    hazards: [{ x: 280, y: 398, width: 32, height: 22, type: 'spike' }],
    traps: [
      { x: 910, y: 420, width: 80, height: 26, type: 'fake_platform', triggerType: 'collision' },
      { x: 1840, y: 358, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 2090, y: 318, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 110, triggerRadius: 62 },
    ],
    enemies: [{ type: 'slime', x: 680, y: 390, patrolRange: 75 }],
    events: [
      { id: 'c1_bait', x: 560, y: 320, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 620, anchorY: 380 },
      { id: 'c1_win', x: 1960, y: 260, width: 130, height: 130, triggerOn: 'near_goal', specificEvent: 'fake_victory_event' },
    ],
    collectibles: [
      { type: 'coin', x: 360, y: 375 },
      { type: 'coin', x: 1160, y: 375 },
      { type: 'coin', x: 1510, y: 325 },
      { type: 'secret_gem', x: 728, y: 205 },
    ],
    checkpoints: [{ x: 1040, y: 420 }],
    goal: { x: 2300, y: 380 },
  }),

  defineCampaignLevel({
    id: 2,
    levelNumber: 2,
    worldNumber: 1,
    world: 'green_valley',
    name: 'Hidden Danger',
    subtitle: 'Floor seams hide pointy surprises.',
    difficultyRank: 1,
    width: 2600,
    height: 560,
    spawn: { x: 64, y: 372 },
    signs: [
      { x: 210, y: 420, text: 'Watch feet!' },
      { x: 1350, y: 360, text: 'Jump early!' },
    ],
    props: [
      { x: 110, y: 420 },
      { x: 760, y: 380 },
      { x: 1620, y: 360 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9.5, 4] }, // 0..380
      { template: 'step_ledge', args: [11.5, 9.5, 3] }, // 460..580 y=380
      { template: 'solid_ground', args: [16.5, 9.5, 9, 5] }, // 660..1020 y=380
      { template: 'step_ledge', args: [22, 7.6, 3] }, // high route 880..1000 y=304
      { template: 'step_ledge', args: [26.5, 6.4, 3.5] }, // secret gem perch y=256
      { template: 'solid_ground', args: [27.5, 9.5, 7, 5] }, // 1100..1380 y=380
      { template: 'moving_bridge', args: [36.5, 9.2, 2.8, 120, 0, 1.8] }, // 1460..1572 +120 => 1692
      { template: 'solid_ground', args: [44, 9.0, 21, 5] }, // 1760..2600 y=360
    ],
    hazards: [{ x: 820, y: 358, width: 32, height: 22, type: 'spike' }],
    traps: [
      { x: 260, y: 398, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 200, y: 300, width: 120, height: 120 }, delay: 0.08 },
      { x: 475, y: 358, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 1220, y: 358, width: 34, height: 22, type: 'hidden_spike', triggerType: 'proximity', triggerRadius: 68, delay: 0.14 },
      { x: 1940, y: 338, width: 36, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 1875, y: 240, width: 130, height: 125 }, delay: 0.08 },
      { x: 2150, y: 120, width: 34, height: 32, type: 'falling_object', variant: 'anvil', triggerType: 'proximity', triggerZone: { x: 2100, y: 120, width: 120, height: 240 }, delay: 0.25 },
    ],
    enemies: [
      { type: 'slime', x: 730, y: 350, patrolRange: 60 },
      { type: 'slime', x: 1980, y: 330, patrolRange: 80 },
    ],
    events: [
      { id: 'c2_safe', x: 1120, y: 270, width: 140, height: 120, triggerOn: 'enter', specificEvent: 'fake_safety_zone', anchorX: 1140, anchorY: 380 },
      { id: 'c2_inv', x: 1790, y: 240, width: 140, height: 120, triggerOn: 'jump', specificEvent: 'invisible_obstacles', anchorX: 1850, anchorY: 280 },
      { id: 'c2_rev', x: 2040, y: 240, width: 140, height: 120, triggerOn: 'enter', specificEvent: 'reverse_trap_attack', anchorY: 326 },
    ],
    collectibles: [
      { type: 'coin', x: 510, y: 330 },
      { type: 'coin', x: 1540, y: 315 },
      { type: 'coin', x: 2020, y: 315 },
      { type: 'secret_gem', x: 1120, y: 212 },
    ],
    checkpoints: [{ x: 1140, y: 380 }],
    goal: { x: 2450, y: 360 },
  }),

  defineCampaignLevel({
    id: 3,
    levelNumber: 3,
    worldNumber: 1,
    world: 'green_valley',
    name: 'Not So Safe',
    subtitle: 'Platforms fall, shift, and betray your footing.',
    difficultyRank: 2,
    width: 2760,
    height: 560,
    spawn: { x: 64, y: 372 },
    signs: [
      { x: 180, y: 420, text: 'Keep moving!' },
      { x: 1750, y: 360, text: 'Safe zone?' },
    ],
    props: [
      { x: 110, y: 420 },
      { x: 1120, y: 380 },
      { x: 2300, y: 360 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8.5, 4] }, // 0..340 y=420
      { template: 'solid_ground', args: [19.5, 9.5, 7, 5] }, // 780..1060 y=380
      { template: 'step_ledge', args: [27.5, 7.8, 3] }, // 1100..1220 y=312 (bounce/jump)
      { template: 'solid_ground', args: [32, 9.0, 6.5, 6] }, // 1280..1540 y=360
      { template: 'solid_ground', args: [48.5, 9.0, 20.5, 6] }, // 1940..2760 y=360
    ],
    platforms: [
      { x: 1200, y: 225, width: 96, height: 24, type: 'solid' }, // secret upper perch
      { x: 2110, y: 360, width: 100, height: 24, type: 'troll_move', targetOffsetX: 85, targetOffsetY: 0, triggerZone: { x: 2040, y: 250, width: 100, height: 120 }, speed: 390, returnDelay: 1.4 },
    ],
    traps: [
      { x: 400, y: 405, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.34, respawnDelay: 2.2 },
      { x: 560, y: 392, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.34, respawnDelay: 2.2 },
      { x: 705, y: 392, width: 55, height: 26, type: 'fake_platform', triggerType: 'collision' }, // decoy before solid
      { x: 1610, y: 356, width: 95, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.7, warningDuration: 0.55, goneDuration: 1.1 },
      { x: 1770, y: 356, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.32, respawnDelay: 2.2 },
      { x: 2380, y: 298, type: 'fake_exit_door', surpriseType: 'boing', triggerRadius: 58 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 880, y: 215, patrolRange: 90 },
      { type: 'slime', x: 2260, y: 330, patrolRange: 75 },
    ],
    events: [
      { id: 'c3_betray', x: 1090, y: 215, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'betrayal_platform', targetPlatformIndex: 4 },
      { id: 'c3_delay', x: 1960, y: 250, width: 130, height: 115, triggerOn: 'idle', specificEvent: 'delayed_trap_activation', anchorX: 2020, anchorY: 160 },
      { id: 'c3_goal', x: 2430, y: 240, width: 130, height: 125, triggerOn: 'near_goal', specificEvent: 'unexpected_exit_door_change', goalShiftX: 70, goalMinX: 2480, goalMaxX: 2690 },
    ],
    collectibles: [
      { type: 'coin', x: 435, y: 360 },
      { type: 'coin', x: 1645, y: 310 },
      { type: 'coin', x: 2210, y: 310 },
      { type: 'secret_gem', x: 1236, y: 185 },
    ],
    checkpoints: [{ x: 1310, y: 360 }],
    goal: { x: 2595, y: 360 },
  }),

  defineCampaignLevel({
    id: 4,
    levelNumber: 4,
    worldNumber: 1,
    world: 'green_valley',
    name: 'The Wrong Way',
    subtitle: 'Reverse tricks, warp surprises, and a sneaky fake-out.',
    difficultyRank: 2,
    width: 2880,
    height: 560,
    spawn: { x: 64, y: 372 },
    signs: [
      { x: 210, y: 420, text: 'Right is left?' },
      { x: 1980, y: 360, text: 'Almost there!' },
    ],
    props: [
      { x: 120, y: 420 },
      { x: 1020, y: 360 },
      { x: 2040, y: 360 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9, 4] }, // 0..360
      { template: 'step_ledge', args: [10.5, 9.2, 3.2] }, // 420..548
      { template: 'bounce_pad', args: [15.2, 9.5] }, // 608..692 y=396
      { template: 'solid_ground', args: [18.5, 7.5, 6.5, 7] }, // 740..1000 y=300
      { template: 'solid_ground', args: [26.5, 9.0, 9, 6] }, // 1060..1420 y=360
      { template: 'moving_bridge', args: [37, 8.8, 3, 130, 0, 1.9] }, // 1480..1600 +130 => 1730
      { template: 'solid_ground', args: [45.5, 9.0, 26.5, 6] }, // 1820..2880 y=360
    ],
    platforms: [{ x: 800, y: 170, width: 150, height: 24, type: 'solid' }], // high secret platform reachable via bounce
    hazards: [{ x: 1210, y: 338, width: 32, height: 22, type: 'spike' }],
    traps: [
      { x: 460, y: 346, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 12, delay: 0.08 },
      { x: 1995, y: 338, width: 36, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 1930, y: 245, width: 125, height: 120 }, delay: 0.08 },
      { x: 2420, y: 298, type: 'fake_exit_door', surpriseType: 'trap_reveal', triggerRadius: 60 },
    ],
    enemies: [
      { type: 'slime', x: 840, y: 270, patrolRange: 75 },
      { type: 'mini_knight', x: 2150, y: 320, patrolRange: 75 },
    ],
    events: [
      { id: 'c4_revctrl', x: 1080, y: 250, width: 140, height: 115, triggerOn: 'enter', specificEvent: 'reverse_controls' },
      { id: 'c4_warp', x: 2280, y: 250, width: 110, height: 115, triggerOn: 'enter', specificEvent: 'teleport_trap', anchorX: 1860, anchorY: 300 },
      { id: 'c4_fakedeath', x: 1850, y: 250, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'fake_death_event' },
    ],
    collectibles: [
      { type: 'coin', x: 470, y: 315 },
      { type: 'coin', x: 1580, y: 300 },
      { type: 'coin', x: 2260, y: 315 },
      { type: 'treasure', x: 816, y: 138 },
    ],
    checkpoints: [{ x: 1100, y: 360 }],
    goal: { x: 2730, y: 360 },
    hiddenExit: { x: 886, y: 170 },
    starConfig: { parTime: 52, maxDeaths: 0, minCollectibleRatio: 0.75, objectiveLabel: 'Discover the Hidden Exit above the bounce pad' },
  }),

  defineCampaignLevel({
    id: 5,
    levelNumber: 5,
    worldNumber: 1,
    world: 'green_valley',
    name: 'Boss: Giant Troll',
    subtitle: 'Dodge his boulders and strike when he gets dizzy!',
    difficultyRank: 2,
    width: 2480,
    height: 560,
    spawn: { x: 64, y: 372 },
    signs: [
      { x: 260, y: 420, text: 'Warm up!' },
      { x: 1550, y: 340, text: 'Boss: Giant Troll!' },
    ],
    props: [
      { x: 120, y: 420 },
      { x: 760, y: 380 },
      { x: 1580, y: 340 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 10, 4] }, // 0..400
      { template: 'step_ledge', args: [11.5, 9.4, 3] }, // 460..580
      { template: 'solid_ground', args: [16, 9.5, 9, 5] }, // 640..1000 y=380
      { template: 'step_ledge', args: [26.5, 8.7, 3] }, // 1060..1180
      { template: 'solid_ground', args: [31, 8.5, 31, 6] }, // 1240..2480 y=340 (wide boss arena)
    ],
    platforms: [{ x: 1850, y: 225, width: 110, height: 22, type: 'solid' }], // tactical arena dodge perch
    traps: [
      { x: 310, y: 398, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 820, y: 358, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 750, y: 270, width: 130, height: 115 }, delay: 0.08 },
    ],
    enemies: [{ type: 'slime', x: 740, y: 350, patrolRange: 60 }],
    bosses: [
      {
        type: 'giant_troll',
        x: 2040,
        y: 252,
        groundY: 340,
        arenaMinX: 1620,
        arenaMaxX: 2260,
        hp: 10,
      },
    ],
    events: [
      { id: 'c5_cam', x: 680, y: 260, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'camera_troll_event', cameraMode: 'zoom' },
      { id: 'c5_ambush', x: 1280, y: 230, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'surprise_enemy_spawn', enemyType: 'slime', anchorX: 1440, anchorY: 295 },
    ],
    collectibles: [
      { type: 'coin', x: 500, y: 330 },
      { type: 'coin', x: 1100, y: 300 },
      { type: 'heart', x: 1460, y: 300 },
      { type: 'secret_gem', x: 1893, y: 185 },
    ],
    checkpoints: [{ x: 1350, y: 340 }],
    goal: { x: 2345, y: 340 },
  }),

  // =========================================================================
  // WORLD 2: LAVA KINGDOM (Levels 6 - 10)
  // =========================================================================
  defineCampaignLevel({
    id: 6,
    levelNumber: 6,
    worldNumber: 2,
    world: 'lava_world',
    name: 'Hot Start',
    subtitle: 'Molten pools below and bounce pads above.',
    difficultyRank: 2,
    width: 2640,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 240, y: 420, text: 'Lava hurts!' }],
    props: [
      { x: 130, y: 420 },
      { x: 1120, y: 360 },
      { x: 2150, y: 340 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 7.5, 4] }, // 0..300 y=420
      { template: 'step_ledge', args: [9.5, 9.6, 3] }, // 380..500 y=384
      { template: 'bounce_pad', args: [13.5, 10.0] }, // 540..624 y=416
      { template: 'solid_ground', args: [17, 8.2, 6, 6.5] }, // 680..920 y=328
      { template: 'step_ledge', args: [24, 9.0, 3] }, // 960..1080
      { template: 'solid_ground', args: [28, 9.0, 8, 6] }, // 1120..1440 y=360
      { template: 'moving_bridge', args: [37.5, 8.8, 3, 130, 0, 1.9] }, // 1500..1620 +130
      { template: 'solid_ground', args: [45.5, 8.5, 20.5, 6.5] }, // 1820..2640 y=340
    ],
    platforms: [{ x: 740, y: 205, width: 96, height: 22, type: 'solid' }],
    envHazards: [
      { x: 300, y: 505, width: 380, height: 75, type: 'lava' },
      { x: 920, y: 505, width: 200, height: 75, type: 'lava' },
      { x: 1440, y: 505, width: 380, height: 75, type: 'lava' },
    ],
    traps: [
      { x: 1960, y: 318, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 2240, y: 278, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 110, triggerRadius: 62 },
    ],
    enemies: [
      { type: 'slime', x: 1220, y: 330, patrolRange: 75 },
      { type: 'shadow_bat', x: 1620, y: 205, patrolRange: 85 },
    ],
    events: [
      { id: 'c6_nudge', x: 930, y: 240, width: 130, height: 125, triggerOn: 'enter', specificEvent: 'sudden_platform_movement', targetPlatformIndex: 5, moveOffsetX: 35, moveOffsetY: 0 },
      { id: 'c6_bait', x: 1850, y: 230, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 1930, anchorY: 295 },
    ],
    collectibles: [
      { type: 'coin', x: 430, y: 340 },
      { type: 'coin', x: 1310, y: 315 },
      { type: 'coin', x: 2070, y: 295 },
      { type: 'secret_gem', x: 775, y: 165 },
    ],
    checkpoints: [{ x: 1140, y: 360 }],
    goal: { x: 2490, y: 340 },
  }),

  defineCampaignLevel({
    id: 7,
    levelNumber: 7,
    worldNumber: 2,
    world: 'lava_world',
    name: 'Falling Rocks',
    subtitle: 'Look for shadows before boulders drop from above!',
    difficultyRank: 3,
    width: 2760,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 220, y: 420, text: 'Watch shadows!' }],
    props: [
      { x: 140, y: 420 },
      { x: 1150, y: 360 },
      { x: 2140, y: 340 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 11, 4] }, // 0..440
      { template: 'step_ledge', args: [12.5, 9.4, 3.2] }, // 500..628
      { template: 'solid_ground', args: [17, 9.0, 12, 6] }, // 680..1160 y=360
      { template: 'step_ledge', args: [30.5, 8.2, 3.2] }, // 1220..1348 y=328
      { template: 'solid_ground', args: [35.5, 9.0, 9.5, 6] }, // 1420..1800 y=360
      { template: 'step_ledge', args: [40, 6.8, 3] }, // upper gem ledge 1600..1720 y=272
      { template: 'solid_ground', args: [46.5, 8.5, 22.5, 6.5] }, // 1860..2760 y=340
    ],
    envHazards: [
      { x: 440, y: 505, width: 240, height: 75, type: 'lava' },
      { x: 1160, y: 505, width: 260, height: 75, type: 'lava' },
    ],
    traps: [
      { x: 310, y: 120, width: 34, height: 34, type: 'falling_object', variant: 'boulder', triggerType: 'proximity', triggerZone: { x: 260, y: 120, width: 125, height: 300 }, delay: 0.28, repeatInterval: 2.3 },
      { x: 830, y: 110, width: 34, height: 34, type: 'falling_object', variant: 'boulder', triggerType: 'proximity', triggerZone: { x: 775, y: 110, width: 130, height: 260 }, delay: 0.25, repeatInterval: 2.2 },
      { x: 1010, y: 110, width: 34, height: 34, type: 'falling_object', variant: 'spiked_ball', triggerType: 'after_pass', passOffset: 10, delay: 0.15, repeatInterval: 2.5 },
      { x: 1580, y: 105, width: 34, height: 34, type: 'falling_object', variant: 'boulder', triggerType: 'proximity', triggerZone: { x: 1520, y: 105, width: 135, height: 260 }, delay: 0.26, repeatInterval: 2.2 },
      { x: 2150, y: 105, width: 34, height: 32, type: 'falling_object', variant: 'anvil', triggerType: 'on_jump', triggerZone: { x: 2085, y: 210, width: 140, height: 140 }, delay: 0.16 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 930, y: 205, patrolRange: 80 },
      { type: 'boom_bot', x: 2240, y: 308, patrolRange: 85 },
    ],
    events: [
      { id: 'c7_delay', x: 710, y: 250, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'delayed_trap_activation', anchorX: 770, anchorY: 145 },
      { id: 'c7_rev', x: 1920, y: 240, width: 140, height: 115, triggerOn: 'enter', specificEvent: 'reverse_trap_attack', anchorY: 306 },
      { id: 'c7_win', x: 2410, y: 230, width: 130, height: 120, triggerOn: 'near_goal', specificEvent: 'fake_victory_event' },
    ],
    collectibles: [
      { type: 'coin', x: 550, y: 330 },
      { type: 'coin', x: 1270, y: 280 },
      { type: 'coin', x: 2020, y: 295 },
      { type: 'secret_gem', x: 1648, y: 230 },
    ],
    checkpoints: [{ x: 1450, y: 360 }],
    goal: { x: 2610, y: 340 },
  }),

  defineCampaignLevel({
    id: 8,
    levelNumber: 8,
    worldNumber: 2,
    world: 'lava_world',
    name: 'Burning Bridge',
    subtitle: 'Crumbling bridges over roaring lava.',
    difficultyRank: 3,
    width: 2840,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 185, y: 420, text: 'Sprint!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1240, y: 340 },
      { x: 2340, y: 340 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 7, 4] }, // 0..280
      { template: 'solid_ground', args: [21, 9.0, 5.5, 6] }, // 840..1060 y=360
      { template: 'solid_ground', args: [29.5, 8.5, 7, 6.5] }, // 1180..1460 y=340
      { template: 'solid_ground', args: [49.5, 8.5, 21.5, 6.5] }, // 1980..2840 y=340
    ],
    platforms: [{ x: 960, y: 215, width: 92, height: 22, type: 'solid' }],
    envHazards: [
      { x: 280, y: 505, width: 560, height: 75, type: 'lava' },
      { x: 1460, y: 505, width: 520, height: 75, type: 'lava' },
    ],
    traps: [
      { x: 340, y: 395, width: 100, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.34, respawnDelay: 2.1 },
      { x: 505, y: 382, width: 100, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.34, respawnDelay: 2.1 },
      { x: 675, y: 368, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.75, warningDuration: 0.55, goneDuration: 1.1 },
      { x: 1525, y: 340, width: 100, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.32, respawnDelay: 2.0 },
      { x: 1690, y: 340, width: 100, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.32, respawnDelay: 2.0 },
      { x: 1845, y: 340, width: 95, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.7, warningDuration: 0.5, goneDuration: 1.1 },
      { x: 2240, y: 318, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 620, y: 215, patrolRange: 95 },
      { type: 'mini_knight', x: 2280, y: 300, patrolRange: 75 },
    ],
    events: [
      { id: 'c8_safe', x: 1230, y: 230, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'fake_safety_zone', anchorX: 1255, anchorY: 340 },
      { id: 'c8_ambush', x: 2020, y: 230, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'surprise_enemy_spawn', enemyType: 'boom_bot', anchorX: 2160, anchorY: 295 },
    ],
    collectibles: [
      { type: 'coin', x: 380, y: 345 },
      { type: 'coin', x: 1560, y: 295 },
      { type: 'coin', x: 2420, y: 295 },
      { type: 'secret_gem', x: 994, y: 175 },
    ],
    checkpoints: [{ x: 1205, y: 340 }],
    goal: { x: 2690, y: 340 },
  }),

  defineCampaignLevel({
    id: 9,
    levelNumber: 9,
    worldNumber: 2,
    world: 'lava_world',
    name: 'Fake Escape',
    subtitle: 'Nothing about the exit is what it seems.',
    difficultyRank: 3,
    width: 2880,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 220, y: 420, text: 'Exit ahead?' }],
    props: [
      { x: 120, y: 420 },
      { x: 1380, y: 340 },
      { x: 2420, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9.5, 4] }, // 0..380
      { template: 'moving_bridge', args: [11, 9.6, 3, 120, 0, 1.9] }, // 440..560 +120 => 680
      { template: 'solid_ground', args: [18.5, 9.2, 8.5, 5.5] }, // 740..1080 y=368
      { template: 'step_ledge', args: [28.5, 8.5, 3] }, // 1140..1260 y=340
      { template: 'solid_ground', args: [33, 8.5, 9, 6.5] }, // 1320..1680 y=340
      { template: 'bounce_pad', args: [43.5, 8.8] }, // 1740..1824 y=368
      { template: 'solid_ground', args: [47.5, 8.0, 24.5, 7] }, // 1900..2880 y=320
    ],
    platforms: [
      { x: 870, y: 266, width: 145, height: 22, type: 'solid' },
      { x: 2300, y: 320, width: 100, height: 22, type: 'troll_move', targetOffsetX: -80, targetOffsetY: 0, triggerZone: { x: 2250, y: 220, width: 90, height: 110 }, speed: 400, returnDelay: 1.4 },
    ],
    envHazards: [
      { x: 380, y: 505, width: 360, height: 75, type: 'lava' },
      { x: 1680, y: 505, width: 220, height: 75, type: 'lava' },
    ],
    traps: [
      { x: 960, y: 306, type: 'fake_exit_door', surpriseType: 'boing', triggerRadius: 60 },
      { x: 1520, y: 278, type: 'fake_exit_door', surpriseType: 'trap_reveal', triggerRadius: 58 },
      { x: 2100, y: 298, width: 36, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 2030, y: 210, width: 130, height: 120 }, delay: 0.08 },
      { x: 2520, y: 258, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 110, triggerRadius: 62 },
    ],
    enemies: [
      { type: 'slime', x: 820, y: 338, patrolRange: 65 },
      { type: 'boom_bot', x: 2040, y: 286, patrolRange: 80 },
    ],
    events: [
      { id: 'c9_revctrl', x: 1370, y: 230, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'reverse_controls' },
      { id: 'c9_goal', x: 2590, y: 200, width: 130, height: 130, triggerOn: 'near_goal', allowedEvents: ['unexpected_exit_door_change', 'fake_victory_event'], goalShiftX: 75, goalMinX: 2660, goalMaxX: 2810 },
    ],
    collectibles: [
      { type: 'coin', x: 540, y: 325 },
      { type: 'coin', x: 1190, y: 295 },
      { type: 'coin', x: 2240, y: 275 },
      { type: 'treasure', x: 884, y: 234 },
    ],
    checkpoints: [{ x: 1340, y: 340 }],
    goal: { x: 2710, y: 320 },
    hiddenExit: { x: 952, y: 266 },
    starConfig: { parTime: 56, maxDeaths: 0, minCollectibleRatio: 0.75, objectiveLabel: 'Discover the Hidden Exit above the lava decoy' },
  }),

  defineCampaignLevel({
    id: 10,
    levelNumber: 10,
    worldNumber: 2,
    world: 'lava_world',
    name: 'Boss: Lava Titan',
    subtitle: 'Survive magma volleys and crack the obsidian core.',
    difficultyRank: 3,
    width: 2600,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 1620, y: 300, text: 'Boss: Lava Titan!' }],
    props: [
      { x: 130, y: 420 },
      { x: 760, y: 340 },
      { x: 1620, y: 300 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8, 4] }, // 0..320 y=420
      { template: 'bounce_pad', args: [9.5, 10.0] }, // 380..464
      { template: 'solid_ground', args: [13, 8.5, 7, 6.5] }, // 520..800 y=340
      { template: 'moving_bridge', args: [21.5, 8.5, 3, 120, 0, 1.9] }, // 860..980 +120 => 1100
      { template: 'solid_ground', args: [29, 8.5, 7.5, 6.5] }, // 1160..1460 y=340
      { template: 'solid_ground', args: [38.5, 7.5, 26.5, 7.5] }, // 1540..2600 y=300 (arena)
    ],
    platforms: [{ x: 1940, y: 185, width: 105, height: 22, type: 'solid' }],
    envHazards: [
      { x: 320, y: 505, width: 200, height: 75, type: 'lava' },
      { x: 800, y: 505, width: 360, height: 75, type: 'lava' },
    ],
    traps: [
      { x: 630, y: 318, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 1290, y: 105, width: 34, height: 34, type: 'falling_object', variant: 'boulder', triggerType: 'proximity', triggerZone: { x: 1230, y: 105, width: 125, height: 240 }, delay: 0.28 },
    ],
    enemies: [{ type: 'shadow_bat', x: 1020, y: 195, patrolRange: 80 }],
    bosses: [
      {
        type: 'lava_titan',
        x: 2170,
        y: 216,
        groundY: 300,
        arenaMinX: 1710,
        arenaMaxX: 2370,
        hp: 12,
      },
    ],
    events: [
      { id: 'c10_bait', x: 560, y: 230, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 650, anchorY: 295 },
      { id: 'c10_grav', x: 1210, y: 220, width: 130, height: 120, triggerOn: 'jump', specificEvent: 'sudden_gravity_change', gravityScale: 0.55 },
    ],
    collectibles: [
      { type: 'coin', x: 640, y: 295 },
      { type: 'coin', x: 1240, y: 295 },
      { type: 'heart', x: 1580, y: 260 },
      { type: 'secret_gem', x: 1980, y: 145 },
    ],
    checkpoints: [{ x: 1560, y: 300 }],
    goal: { x: 2455, y: 300 },
  }),

  // =========================================================================
  // WORLD 3: FROZEN NIGHTMARE (Levels 11 - 15)
  // =========================================================================
  defineCampaignLevel({
    id: 11,
    levelNumber: 11,
    worldNumber: 3,
    world: 'frozen_world',
    name: 'Slippery Start',
    subtitle: 'Low friction turns easy jumps into ice-skating chaos.',
    difficultyRank: 3,
    width: 2680,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Brake early!' }],
    props: [
      { x: 110, y: 420 },
      { x: 1180, y: 360 },
      { x: 2180, y: 340 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 4, 4] },
      { template: 'ice_floor', args: [4, 10.5, 7, 4] }, // 160..440
      { template: 'ice_floor', args: [13, 9.5, 6.5, 5.5] }, // 520..780 y=380
      { template: 'ice_floor', args: [21.5, 8.8, 6.5, 6] }, // 860..1120 y=352
      { template: 'solid_ground', args: [29.5, 9.0, 7, 6] }, // 1180..1460 y=360
      { template: 'moving_bridge', args: [38, 8.8, 3, 120, 0, 1.85] }, // 1520..1640 +120
      { template: 'ice_floor', args: [46, 8.5, 21, 6.5] }, // 1840..2680 y=340
    ],
    platforms: [{ x: 960, y: 210, width: 96, height: 22, type: 'solid', surface: 'ice' }],
    hazards: [{ x: 690, y: 358, width: 32, height: 22, type: 'spike' }],
    traps: [
      { x: 1960, y: 318, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 2180, y: 95, width: 30, height: 38, type: 'falling_object', variant: 'icicle', triggerType: 'proximity', triggerZone: { x: 2130, y: 95, width: 120, height: 250 }, delay: 0.25 },
      { x: 2370, y: 278, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 110, triggerRadius: 62 },
    ],
    enemies: [
      { type: 'slime', x: 950, y: 320, patrolRange: 70 },
      { type: 'mini_knight', x: 2080, y: 300, patrolRange: 70 },
    ],
    events: [
      { id: 'c11_bait', x: 540, y: 270, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 615, anchorY: 335 },
      { id: 'c11_cam', x: 1860, y: 230, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'camera_troll_event', cameraMode: 'tilt' },
    ],
    collectibles: [
      { type: 'coin', x: 340, y: 375 },
      { type: 'coin', x: 1580, y: 300 },
      { type: 'coin', x: 2110, y: 295 },
      { type: 'secret_gem', x: 996, y: 170 },
    ],
    checkpoints: [{ x: 1205, y: 360 }],
    goal: { x: 2530, y: 340 },
  }),

  defineCampaignLevel({
    id: 12,
    levelNumber: 12,
    worldNumber: 3,
    world: 'frozen_world',
    name: 'Thin Ice',
    subtitle: 'Ice shelves crack and vanish beneath your boots.',
    difficultyRank: 3,
    width: 2800,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 200, y: 420, text: 'Don’t stand still!' }],
    props: [
      { x: 110, y: 420 },
      { x: 1300, y: 340 },
      { x: 2240, y: 340 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 7, 4] }, // 0..280
      { template: 'ice_floor', args: [22.5, 8.8, 5, 6] }, // 900..1100 y=352
      { template: 'solid_ground', args: [30, 8.5, 7, 6.5] }, // 1200..1480 y=340
      { template: 'ice_floor', args: [49, 8.5, 21, 6.5] }, // 1960..2800 y=340
    ],
    platforms: [{ x: 1320, y: 195, width: 92, height: 22, type: 'solid', surface: 'ice' }],
    traps: [
      { x: 335, y: 392, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'collision', solidDuration: 0.4, warningDuration: 0.45, goneDuration: 1.4 },
      { x: 500, y: 376, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.75, warningDuration: 0.55, goneDuration: 1.1 },
      { x: 675, y: 362, width: 100, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.34, respawnDelay: 2.1 },
      { x: 1545, y: 340, width: 95, height: 26, type: 'disappearing_floor', triggerType: 'collision', solidDuration: 0.4, warningDuration: 0.45, goneDuration: 1.4 },
      { x: 1710, y: 340, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.32, respawnDelay: 2.0 },
      { x: 1845, y: 340, width: 70, height: 26, type: 'fake_platform', triggerType: 'collision' }, // decoy before 1960!
    ],
    windZones: [{ x: 1790, y: 180, width: 170, height: 180, forceX: 380, forceY: 0 }],
    enemies: [
      { type: 'shadow_bat', x: 960, y: 215, patrolRange: 80 },
      { type: 'slime', x: 2180, y: 310, patrolRange: 75 },
    ],
    events: [
      { id: 'c12_betray', x: 910, y: 240, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'betrayal_platform', targetPlatformIndex: 2 },
      { id: 'c12_safe', x: 2050, y: 230, width: 130, height: 115, triggerOn: 'idle', specificEvent: 'fake_safety_zone', anchorX: 2070, anchorY: 340 },
      { id: 'c12_win', x: 2480, y: 220, width: 130, height: 125, triggerOn: 'near_goal', specificEvent: 'fake_victory_event' },
    ],
    collectibles: [
      { type: 'coin', x: 375, y: 345 },
      { type: 'coin', x: 1580, y: 295 },
      { type: 'coin', x: 2260, y: 295 },
      { type: 'secret_gem', x: 1354, y: 155 },
    ],
    checkpoints: [{ x: 1225, y: 340 }],
    goal: { x: 2645, y: 340 },
  }),

  defineCampaignLevel({
    id: 13,
    levelNumber: 13,
    worldNumber: 3,
    world: 'frozen_world',
    name: 'Snow Trap',
    subtitle: 'Icicles rain from aurora skies while wind howls.',
    difficultyRank: 4,
    width: 2880,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Icicles above!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1300, y: 340 },
      { x: 2360, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9, 4] }, // 0..360
      { template: 'ice_floor', args: [11, 9.4, 7.5, 5.5] }, // 440..740 y=376
      { template: 'bounce_pad', args: [20, 9.5] }, // 800..884
      { template: 'ice_floor', args: [23.5, 7.4, 7, 7] }, // 940..1220 y=296
      { template: 'solid_ground', args: [32, 8.5, 7.5, 6.5] }, // 1280..1580 y=340
      { template: 'moving_bridge', args: [41, 8.2, 3, 130, 0, 1.9] }, // 1640..1760 +130
      { template: 'ice_floor', args: [49.5, 8.0, 22.5, 7] }, // 1980..2880 y=320
    ],
    platforms: [{ x: 1020, y: 165, width: 92, height: 22, type: 'solid', surface: 'ice' }],
    windZones: [{ x: 1980, y: 160, width: 220, height: 170, forceX: -340, forceY: 0 }],
    traps: [
      { x: 560, y: 105, width: 30, height: 38, type: 'falling_object', variant: 'icicle', triggerType: 'proximity', triggerZone: { x: 510, y: 105, width: 120, height: 280 }, delay: 0.24, repeatInterval: 2.2 },
      { x: 1070, y: 95, width: 30, height: 38, type: 'falling_object', variant: 'icicle', triggerType: 'after_pass', passOffset: 10, delay: 0.16, repeatInterval: 2.4 },
      { x: 1440, y: 318, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 1370, y: 230, width: 130, height: 120 }, delay: 0.08 },
      { x: 2260, y: 95, width: 30, height: 38, type: 'falling_object', variant: 'icicle', triggerType: 'proximity', triggerZone: { x: 2200, y: 95, width: 130, height: 240 }, delay: 0.22, repeatInterval: 2.1 },
    ],
    enemies: [
      { type: 'mini_knight', x: 1030, y: 256, patrolRange: 70 },
      { type: 'boom_bot', x: 2340, y: 286, patrolRange: 80 },
    ],
    events: [
      { id: 'c13_inv', x: 580, y: 260, width: 130, height: 120, triggerOn: 'jump', specificEvent: 'invisible_obstacles', anchorX: 640, anchorY: 280 },
      { id: 'c13_ambush', x: 2040, y: 210, width: 140, height: 120, triggerOn: 'enter', specificEvent: 'surprise_enemy_spawn', enemyType: 'shadow_bat', anchorX: 2200, anchorY: 190 },
    ],
    collectibles: [
      { type: 'coin', x: 590, y: 330 },
      { type: 'coin', x: 1690, y: 280 },
      { type: 'coin', x: 2450, y: 275 },
      { type: 'secret_gem', x: 1054, y: 125 },
    ],
    checkpoints: [{ x: 1305, y: 340 }],
    goal: { x: 2720, y: 320 },
  }),

  defineCampaignLevel({
    id: 14,
    levelNumber: 14,
    worldNumber: 3,
    world: 'frozen_world',
    name: 'Frozen Illusion',
    subtitle: 'Low-gravity aurora warps and mirage exits.',
    difficultyRank: 4,
    width: 2920,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 220, y: 420, text: 'Floaty air!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1380, y: 340 },
      { x: 2380, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8.5, 4] }, // 0..340
      { template: 'ice_floor', args: [10.5, 9.2, 6, 6] }, // 420..660
      { template: 'ice_floor', args: [18.5, 7.8, 6.5, 7] }, // 740..1000 y=312
      { template: 'step_ledge', args: [27, 8.5, 3] }, // 1080..1200 y=340
      { template: 'solid_ground', args: [32, 8.5, 8.5, 6.5] }, // 1280..1620 y=340
      { template: 'ice_floor', args: [42.5, 8.2, 6.5, 6.5] }, // 1700..1960 y=328
      { template: 'solid_ground', args: [51, 8.0, 22, 7] }, // 2040..2920 y=320
    ],
    platforms: [
      { x: 830, y: 210, width: 145, height: 22, type: 'solid', surface: 'ice' },
      { x: 2280, y: 320, width: 100, height: 22, type: 'troll_move', targetOffsetX: 90, targetOffsetY: 0, triggerZone: { x: 2220, y: 215, width: 90, height: 115 }, speed: 420, returnDelay: 1.3 },
    ],
    traps: [
      { x: 480, y: 140, width: 170, height: 240, type: 'gravity_zone', gravityScale: 0.45, label: '0.45x G' },
      { x: 1500, y: 318, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 1810, y: 306, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 1740, y: 215, width: 130, height: 120 }, delay: 0.08 },
      { x: 2560, y: 258, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 115, triggerRadius: 62 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 910, y: 190, patrolRange: 85 },
      { type: 'mini_knight', x: 2160, y: 280, patrolRange: 75 },
    ],
    events: [
      { id: 'c14_warp', x: 1760, y: 215, width: 115, height: 115, triggerOn: 'enter', specificEvent: 'teleport_trap', anchorX: 1340, anchorY: 290 },
      { id: 'c14_revctrl', x: 2070, y: 210, width: 135, height: 115, triggerOn: 'enter', specificEvent: 'reverse_controls' },
      { id: 'c14_goal', x: 2630, y: 200, width: 130, height: 125, triggerOn: 'near_goal', specificEvent: 'unexpected_exit_door_change', goalShiftX: 70, goalMinX: 2690, goalMaxX: 2850 },
    ],
    collectibles: [
      { type: 'coin', x: 560, y: 285 },
      { type: 'coin', x: 1140, y: 295 },
      { type: 'coin', x: 2250, y: 275 },
      { type: 'treasure', x: 845, y: 178 },
    ],
    checkpoints: [{ x: 1310, y: 340 }],
    goal: { x: 2750, y: 320 },
    hiddenExit: { x: 915, y: 210 },
    starConfig: { parTime: 60, maxDeaths: 1, minCollectibleRatio: 0.75, objectiveLabel: 'Discover the Hidden Exit on the high ice shelf' },
  }),

  defineCampaignLevel({
    id: 15,
    levelNumber: 15,
    worldNumber: 3,
    world: 'frozen_world',
    name: 'Boss: Frost Beast',
    subtitle: 'Shatter the Frost Beast across an icy battleground!',
    difficultyRank: 4,
    width: 2640,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 1620, y: 300, text: 'Boss: Frost Beast!' }],
    props: [
      { x: 120, y: 420 },
      { x: 880, y: 340 },
      { x: 1640, y: 300 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8, 4] }, // 0..320
      { template: 'ice_floor', args: [10, 9.5, 6.5, 5.5] }, // 400..660
      { template: 'solid_ground', args: [18.5, 8.5, 8, 6.5] }, // 740..1060 y=340
      { template: 'moving_bridge', args: [28, 8.2, 3, 120, 0, 1.95] }, // 1120..1240 +120
      { template: 'ice_floor', args: [36.5, 7.5, 29.5, 7.5] }, // 1460..2640 y=300 (boss arena)
    ],
    platforms: [{ x: 1960, y: 185, width: 105, height: 22, type: 'solid', surface: 'ice' }],
    traps: [
      { x: 520, y: 358, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 910, y: 105, width: 30, height: 38, type: 'falling_object', variant: 'icicle', triggerType: 'proximity', triggerZone: { x: 860, y: 105, width: 125, height: 240 }, delay: 0.22 },
    ],
    enemies: [{ type: 'slime', x: 840, y: 310, patrolRange: 65 }],
    bosses: [
      {
        type: 'frost_beast',
        x: 2180,
        y: 216,
        groundY: 300,
        arenaMinX: 1700,
        arenaMaxX: 2390,
        hp: 12,
      },
    ],
    events: [
      { id: 'c15_fakedeath', x: 780, y: 230, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'fake_death_event' },
      { id: 'c15_cam', x: 1490, y: 190, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'camera_troll_event', cameraMode: 'zoom' },
    ],
    collectibles: [
      { type: 'coin', x: 540, y: 315 },
      { type: 'coin', x: 1190, y: 280 },
      { type: 'heart', x: 1580, y: 260 },
      { type: 'secret_gem', x: 2000, y: 145 },
    ],
    checkpoints: [{ x: 1500, y: 300 }],
    goal: { x: 2490, y: 300 },
  }),

  // =========================================================================
  // WORLD 4: HAUNTED FOREST (Levels 16 - 20)
  // =========================================================================
  defineCampaignLevel({
    id: 16,
    levelNumber: 16,
    worldNumber: 4,
    world: 'haunted_forest',
    name: 'Dark Path',
    subtitle: 'Ghostly bridges materialize only when you draw near.',
    difficultyRank: 4,
    width: 2760,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 260, y: 420, text: 'Step into thin air!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1140, y: 340 },
      { x: 2220, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8.5, 4] }, // 0..340
      { template: 'hidden_ghost_ledge', args: [10, 9.8, 2.8] }, // 400..512
      { template: 'hidden_ghost_ledge', args: [14.5, 9.2, 2.8] }, // 580..692
      { template: 'solid_ground', args: [19, 9.2, 6.5, 6] }, // 760..1020 y=368
      { template: 'solid_ground', args: [27.5, 8.5, 8, 6.5] }, // 1100..1420 y=340
      { template: 'hidden_ghost_ledge', args: [37, 8.2, 2.8] }, // 1480..1592
      { template: 'hidden_ghost_ledge', args: [41.5, 7.8, 2.8] }, // 1660..1772
      { template: 'solid_ground', args: [46, 8.0, 23, 7] }, // 1840..2760 y=320
    ],
    platforms: [{ x: 1190, y: 195, width: 92, height: 22, type: 'hidden_ghost' }],
    hazards: [{ x: 900, y: 346, width: 32, height: 22, type: 'spike' }],
    traps: [
      { x: 1255, y: 318, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 2150, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 2080, y: 210, width: 130, height: 120 }, delay: 0.08 },
      { x: 2380, y: 258, type: 'fake_exit_door', surpriseType: 'trap_reveal', triggerRadius: 58 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 860, y: 215, patrolRange: 85 },
      { type: 'mini_knight', x: 2060, y: 280, patrolRange: 75 },
    ],
    events: [
      { id: 'c16_bait', x: 1120, y: 230, width: 135, height: 115, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 1210, anchorY: 295 },
      { id: 'c16_ambush', x: 1920, y: 210, width: 135, height: 115, triggerOn: 'enter', specificEvent: 'surprise_enemy_spawn', enemyType: 'shadow_bat', anchorX: 2060, anchorY: 185 },
    ],
    collectibles: [
      { type: 'coin', x: 440, y: 350 },
      { type: 'coin', x: 1520, y: 285 },
      { type: 'coin', x: 2240, y: 275 },
      { type: 'secret_gem', x: 1224, y: 155 },
    ],
    checkpoints: [{ x: 1130, y: 340 }],
    goal: { x: 2610, y: 320 },
  }),

  defineCampaignLevel({
    id: 17,
    levelNumber: 17,
    worldNumber: 4,
    world: 'haunted_forest',
    name: 'Ghost Chase',
    subtitle: 'Bats swarm the night and reverse traps ambush from behind!',
    difficultyRank: 4,
    width: 2880,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Watch your back!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1300, y: 340 },
      { x: 2340, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9, 4] }, // 0..360
      { template: 'step_ledge', args: [10.5, 9.2, 3.2] }, // 420..548
      { template: 'solid_ground', args: [15.5, 8.8, 7.5, 6] }, // 620..920 y=352
      { template: 'hidden_ghost_ledge', args: [24.5, 8.4, 3] }, // 980..1100
      { template: 'solid_ground', args: [29.5, 8.5, 9.5, 6.5] }, // 1180..1560 y=340
      { template: 'moving_bridge', args: [40.5, 8.4, 3, 130, -30, 1.95] }, // 1620..1740 +130
      { template: 'solid_ground', args: [49, 8.0, 23, 7] }, // 1960..2880 y=320
    ],
    platforms: [{ x: 740, y: 205, width: 96, height: 22, type: 'hidden_ghost' }],
    traps: [
      { x: 790, y: 330, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 1410, y: 110, width: 34, height: 34, type: 'falling_object', variant: 'spiked_ball', triggerType: 'after_pass', passOffset: 10, delay: 0.15, repeatInterval: 2.4 },
      { x: 2210, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'proximity', triggerRadius: 68, delay: 0.14 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 520, y: 200, patrolRange: 95 },
      { type: 'shadow_bat', x: 1140, y: 190, patrolRange: 95 },
      { type: 'boom_bot', x: 2270, y: 286, patrolRange: 80 },
    ],
    events: [
      { id: 'c17_rev', x: 650, y: 240, width: 135, height: 115, triggerOn: 'enter', specificEvent: 'reverse_trap_attack', anchorY: 318 },
      { id: 'c17_world', x: 1240, y: 220, width: 140, height: 120, triggerOn: 'enter', specificEvent: 'world_transformation', targetWorld: 'chaos_dimension' },
      { id: 'c17_win', x: 2560, y: 200, width: 130, height: 125, triggerOn: 'near_goal', specificEvent: 'fake_victory_event' },
    ],
    collectibles: [
      { type: 'coin', x: 470, y: 325 },
      { type: 'coin', x: 1690, y: 275 },
      { type: 'coin', x: 2140, y: 275 },
      { type: 'secret_gem', x: 776, y: 165 },
    ],
    checkpoints: [{ x: 1210, y: 340 }],
    goal: { x: 2720, y: 320 },
  }),

  defineCampaignLevel({
    id: 18,
    levelNumber: 18,
    worldNumber: 4,
    world: 'haunted_forest',
    name: 'Disappearing World',
    subtitle: 'Floors blink in and out of existence—time every leap.',
    difficultyRank: 4,
    width: 2880,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Count the blinks!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1320, y: 340 },
      { x: 2360, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 7, 4] }, // 0..280
      { template: 'solid_ground', args: [22.5, 8.8, 5, 6] }, // 900..1100 y=352
      { template: 'solid_ground', args: [31, 8.5, 6.5, 6.5] }, // 1240..1500 y=340
      { template: 'solid_ground', args: [51, 8.0, 21, 7] }, // 2040..2880 y=320
    ],
    platforms: [{ x: 1340, y: 190, width: 92, height: 22, type: 'hidden_ghost' }],
    traps: [
      { x: 340, y: 392, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.7, warningDuration: 0.55, goneDuration: 1.05, phaseOffset: 0 },
      { x: 515, y: 372, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.7, warningDuration: 0.55, goneDuration: 1.05, phaseOffset: 0.9 },
      { x: 695, y: 356, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.7, warningDuration: 0.55, goneDuration: 1.05, phaseOffset: 0.2 },
      { x: 1145, y: 345, width: 70, height: 24, type: 'fake_platform', triggerType: 'collision' }, // ghost bridge actually holds!
      { x: 1565, y: 334, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.65, warningDuration: 0.55, goneDuration: 1.05, phaseOffset: 0.4 },
      { x: 1735, y: 326, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.65, warningDuration: 0.55, goneDuration: 1.05, phaseOffset: 1.1 },
      { x: 1895, y: 320, width: 100, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.34, respawnDelay: 2.0 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 960, y: 200, patrolRange: 80 },
      { type: 'mini_knight', x: 2260, y: 280, patrolRange: 75 },
    ],
    events: [
      { id: 'c18_betray', x: 920, y: 240, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'betrayal_platform', targetPlatformIndex: 2 },
      { id: 'c18_delay', x: 2080, y: 210, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'delayed_trap_activation', anchorX: 2150, anchorY: 120 },
    ],
    collectibles: [
      { type: 'coin', x: 380, y: 345 },
      { type: 'coin', x: 1600, y: 285 },
      { type: 'coin', x: 2420, y: 275 },
      { type: 'secret_gem', x: 1374, y: 150 },
    ],
    checkpoints: [{ x: 1265, y: 340 }],
    goal: { x: 2720, y: 320 },
  }),

  defineCampaignLevel({
    id: 19,
    levelNumber: 19,
    worldNumber: 4,
    world: 'haunted_forest',
    name: 'Haunted Exit',
    subtitle: 'Every door plays a trick until you catch the real crown.',
    difficultyRank: 4,
    width: 2960,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 230, y: 420, text: 'Which door?' }],
    props: [
      { x: 120, y: 420 },
      { x: 1380, y: 340 },
      { x: 2480, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9, 4] }, // 0..360
      { template: 'hidden_ghost_ledge', args: [10.5, 9.6, 3] }, // 420..540
      { template: 'solid_ground', args: [15.5, 9.0, 8, 6] }, // 620..940 y=360
      { template: 'bounce_pad', args: [25, 9.2] }, // 1000..1084
      { template: 'solid_ground', args: [28.5, 7.6, 6.5, 7] }, // 1140..1400 y=304
      { template: 'solid_ground', args: [36.5, 8.5, 8, 6.5] }, // 1460..1780 y=340
      { template: 'hidden_ghost_ledge', args: [46, 8.2, 3] }, // 1840..1960
      { template: 'solid_ground', args: [50.5, 8.0, 23.5, 7] }, // 2020..2960 y=320
    ],
    platforms: [{ x: 1200, y: 205, width: 145, height: 22, type: 'hidden_ghost' }],
    traps: [
      { x: 840, y: 298, type: 'fake_exit_door', surpriseType: 'boing', triggerRadius: 60 },
      { x: 1640, y: 278, type: 'fake_exit_door', surpriseType: 'trap_reveal', triggerRadius: 60 },
      { x: 2200, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 2540, y: 258, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 115, triggerRadius: 62 },
    ],
    enemies: [
      { type: 'mini_knight', x: 1210, y: 266, patrolRange: 70 },
      { type: 'boom_bot', x: 2270, y: 286, patrolRange: 80 },
    ],
    events: [
      { id: 'c19_revctrl', x: 1480, y: 225, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'reverse_controls' },
      { id: 'c19_warp', x: 2370, y: 205, width: 110, height: 120, triggerOn: 'enter', specificEvent: 'teleport_trap', anchorX: 2040, anchorY: 275 },
      { id: 'c19_goal', x: 2630, y: 200, width: 130, height: 125, triggerOn: 'near_goal', allowedEvents: ['unexpected_exit_door_change', 'fake_victory_event'], goalShiftX: 75, goalMinX: 2700, goalMaxX: 2890 },
    ],
    collectibles: [
      { type: 'coin', x: 470, y: 335 },
      { type: 'coin', x: 1580, y: 295 },
      { type: 'coin', x: 2150, y: 275 },
      { type: 'treasure', x: 1215, y: 173 },
    ],
    checkpoints: [{ x: 1485, y: 340 }],
    goal: { x: 2780, y: 320 },
    hiddenExit: { x: 1285, y: 205 },
    starConfig: { parTime: 62, maxDeaths: 1, minCollectibleRatio: 0.75, objectiveLabel: 'Discover the Hidden Exit on the ghost perch' },
  }),

  defineCampaignLevel({
    id: 20,
    levelNumber: 20,
    worldNumber: 4,
    world: 'haunted_forest',
    name: 'Boss: Shadow King',
    subtitle: 'Track his blinking shadow and punish the exhausted monarch!',
    difficultyRank: 5,
    width: 2640,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 1620, y: 300, text: 'Boss: Shadow King!' }],
    props: [
      { x: 120, y: 420 },
      { x: 960, y: 340 },
      { x: 1640, y: 300 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8, 4] }, // 0..320
      { template: 'hidden_ghost_ledge', args: [10, 9.6, 3] }, // 400..520
      { template: 'solid_ground', args: [15, 8.8, 7.5, 6] }, // 600..900 y=352
      { template: 'hidden_ghost_ledge', args: [24, 8.2, 3] }, // 960..1080
      { template: 'solid_ground', args: [28.5, 8.2, 6.5, 6.8] }, // 1140..1400 y=328
      { template: 'solid_ground', args: [36.5, 7.5, 29.5, 7.5] }, // 1460..2640 y=300 (arena)
    ],
    platforms: [{ x: 1960, y: 185, width: 105, height: 22, type: 'hidden_ghost' }],
    traps: [
      { x: 750, y: 330, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 1280, y: 306, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 1210, y: 220, width: 130, height: 120 }, delay: 0.08 },
    ],
    enemies: [{ type: 'shadow_bat', x: 840, y: 195, patrolRange: 80 }],
    bosses: [
      {
        type: 'shadow_king',
        x: 2180,
        y: 214,
        groundY: 300,
        arenaMinX: 1690,
        arenaMaxX: 2390,
        hp: 14,
      },
    ],
    events: [
      { id: 'c20_cam', x: 640, y: 235, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'camera_troll_event', cameraMode: 'tilt' },
      { id: 'c20_ambush', x: 1480, y: 190, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'surprise_enemy_spawn', enemyType: 'shadow_bat', anchorX: 1600, anchorY: 180 },
    ],
    collectibles: [
      { type: 'coin', x: 450, y: 335 },
      { type: 'coin', x: 1010, y: 280 },
      { type: 'heart', x: 1580, y: 260 },
      { type: 'secret_gem', x: 2000, y: 145 },
    ],
    checkpoints: [{ x: 1500, y: 300 }],
    goal: { x: 2490, y: 300 },
  }),

  // =========================================================================
  // WORLD 5: MECHANICAL FACTORY (Levels 21 - 25)
  // =========================================================================
  defineCampaignLevel({
    id: 21,
    levelNumber: 21,
    worldNumber: 5,
    world: 'mechanical_factory',
    name: 'Moving Machines',
    subtitle: 'Conveyor bridges, spinning saws, and timed steam vents.',
    difficultyRank: 5,
    width: 2880,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Time the steam!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1180, y: 360 },
      { x: 2240, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9.5, 4] }, // 0..380
      { template: 'moving_bridge', args: [11, 9.4, 3, 125, 0, 2.0] }, // 440..560 +125
      { template: 'solid_ground', args: [18.5, 9.0, 9.5, 6] }, // 740..1120 y=360
      { template: 'moving_bridge', args: [29.5, 8.6, 3, 130, -35, 2.0] }, // 1180..1300 +130
      { template: 'solid_ground', args: [37.5, 8.2, 8.5, 6.8] }, // 1500..1840 y=328
      { template: 'moving_bridge', args: [47.5, 8.0, 3, 130, 0, 2.0] }, // 1900..2020 +130
      { template: 'solid_ground', args: [55.5, 8.0, 16.5, 7] }, // 2220..2880 y=320
    ],
    platforms: [{ x: 1620, y: 185, width: 96, height: 22, type: 'solid' }],
    envHazards: [
      { x: 260, y: 310, width: 32, height: 110, type: 'steam_jet', idleDuration: 1.45, warningDuration: 0.55, activeDuration: 1.0, phaseOffset: 0 },
      { x: 890, y: 315, width: 36, height: 36, type: 'saw_gear', moveX: 110, moveY: 0, speed: 2.2 },
      { x: 1660, y: 218, width: 32, height: 110, type: 'steam_jet', idleDuration: 1.4, warningDuration: 0.5, activeDuration: 1.0, phaseOffset: 0.7 },
    ],
    traps: [
      { x: 2420, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
    ],
    enemies: [
      { type: 'boom_bot', x: 880, y: 326, patrolRange: 80 },
      { type: 'mini_knight', x: 2360, y: 280, patrolRange: 75 },
    ],
    events: [
      { id: 'c21_nudge', x: 1520, y: 215, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'sudden_platform_movement', targetPlatformIndex: 5, moveOffsetX: 25, moveOffsetY: 0 },
      { id: 'c21_bait', x: 2250, y: 210, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 2330, anchorY: 275 },
    ],
    collectibles: [
      { type: 'coin', x: 540, y: 320 },
      { type: 'coin', x: 1260, y: 280 },
      { type: 'coin', x: 1990, y: 270 },
      { type: 'secret_gem', x: 1656, y: 145 },
    ],
    checkpoints: [{ x: 1520, y: 328 }],
    goal: { x: 2710, y: 320 },
  }),

  defineCampaignLevel({
    id: 22,
    levelNumber: 22,
    worldNumber: 5,
    world: 'mechanical_factory',
    name: 'Crusher Room',
    subtitle: 'Ambush steel walls and heavy falling anvils!',
    difficultyRank: 5,
    width: 2880,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Don’t get squished!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1320, y: 340 },
      { x: 2260, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 11, 4] }, // 0..440
      { template: 'step_ledge', args: [12.5, 9.4, 3] }, // 500..620
      { template: 'solid_ground', args: [17, 9.0, 10, 6] }, // 680..1080 y=360
      { template: 'solid_ground', args: [29, 8.5, 10.5, 6.5] }, // 1160..1580 y=340
      { template: 'bounce_pad', args: [41, 8.8] }, // 1640..1724
      { template: 'solid_ground', args: [45, 7.6, 8, 7] }, // 1800..2120 y=304
      { template: 'solid_ground', args: [54.5, 8.0, 17.5, 7] }, // 2180..2880 y=320
    ],
    platforms: [{ x: 1920, y: 170, width: 96, height: 22, type: 'solid' }],
    envHazards: [{ x: 1380, y: 295, width: 36, height: 36, type: 'saw_gear', moveX: 95, moveY: 0, speed: 2.3 }],
    traps: [
      { x: 360, y: 310, width: 38, height: 110, type: 'moving_wall', mode: 'patrol', targetX: 0, targetY: -85, patrolSpeed: 2.4 },
      { x: 860, y: 110, width: 34, height: 32, type: 'falling_object', variant: 'anvil', triggerType: 'proximity', triggerZone: { x: 810, y: 110, width: 125, height: 250 }, delay: 0.24, repeatInterval: 2.2 },
      { x: 1470, y: 145, width: 40, height: 95, type: 'moving_wall', mode: 'ambush', targetX: -95, targetY: 0, speed: 430, returnDelay: 1.2, triggerType: 'on_jump', triggerZone: { x: 1340, y: 145, width: 160, height: 120 }, delay: 0.16 },
      { x: 2410, y: 110, width: 34, height: 32, type: 'falling_object', variant: 'anvil', triggerType: 'after_pass', passOffset: 10, delay: 0.16, repeatInterval: 2.4 },
    ],
    enemies: [
      { type: 'mini_knight', x: 920, y: 320, patrolRange: 75 },
      { type: 'boom_bot', x: 2340, y: 286, patrolRange: 85 },
    ],
    events: [
      { id: 'c22_delay', x: 720, y: 250, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'delayed_trap_activation', anchorX: 785, anchorY: 140 },
      { id: 'c22_safe', x: 2200, y: 210, width: 130, height: 115, triggerOn: 'idle', specificEvent: 'fake_safety_zone', anchorX: 2225, anchorY: 320 },
    ],
    collectibles: [
      { type: 'coin', x: 540, y: 325 },
      { type: 'coin', x: 1410, y: 285 },
      { type: 'coin', x: 2320, y: 275 },
      { type: 'secret_gem', x: 1956, y: 130 },
    ],
    checkpoints: [{ x: 1190, y: 340 }],
    goal: { x: 2720, y: 320 },
  }),

  defineCampaignLevel({
    id: 23,
    levelNumber: 23,
    worldNumber: 5,
    world: 'mechanical_factory',
    name: 'Electric Maze',
    subtitle: 'Heavy gravity sectors and multi-tier catwalks.',
    difficultyRank: 5,
    width: 2960,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'High or low?' }],
    props: [
      { x: 120, y: 420 },
      { x: 1400, y: 340 },
      { x: 2440, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9, 4] }, // 0..360
      { template: 'step_ledge', args: [10.5, 9.2, 3.2] }, // 420..548
      { template: 'solid_ground', args: [15, 9.0, 9, 6] }, // 600..960 y=360
      { template: 'step_ledge', args: [17.5, 6.8, 4.5] }, // upper catwalk 700..880 y=272
      { template: 'step_ledge', args: [25.5, 8.2, 3.2] }, // 1020..1148
      { template: 'solid_ground', args: [30.5, 8.5, 9.5, 6.5] }, // 1220..1600 y=340
      { template: 'moving_bridge', args: [41.5, 8.3, 3, 130, 0, 2.0] }, // 1660..1780 +130
      { template: 'solid_ground', args: [50, 8.0, 24, 7] }, // 2000..2960 y=320
    ],
    platforms: [{ x: 740, y: 155, width: 92, height: 22, type: 'solid' }],
    envHazards: [
      { x: 750, y: 250, width: 32, height: 110, type: 'steam_jet', idleDuration: 1.35, warningDuration: 0.5, activeDuration: 1.0, phaseOffset: 0.2 },
      { x: 2240, y: 275, width: 36, height: 36, type: 'saw_gear', moveX: 115, moveY: 0, speed: 2.35 },
    ],
    traps: [
      { x: 1320, y: 195, width: 160, height: 150, type: 'gravity_zone', gravityScale: 1.6, label: '1.6x G' },
      { x: 2100, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 2030, y: 210, width: 130, height: 120 }, delay: 0.08 },
      { x: 2560, y: 258, type: 'fake_exit_door', surpriseType: 'boing', triggerRadius: 60 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 900, y: 190, patrolRange: 85 },
      { type: 'mini_knight', x: 2380, y: 280, patrolRange: 75 },
    ],
    events: [
      { id: 'c23_inv', x: 630, y: 245, width: 130, height: 115, triggerOn: 'jump', specificEvent: 'invisible_obstacles', anchorX: 690, anchorY: 280 },
      { id: 'c23_revctrl', x: 2030, y: 205, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'reverse_controls' },
    ],
    collectibles: [
      { type: 'coin', x: 470, y: 325 },
      { type: 'coin', x: 1400, y: 295 },
      { type: 'coin', x: 2290, y: 270 },
      { type: 'secret_gem', x: 774, y: 115 },
    ],
    checkpoints: [{ x: 1245, y: 340 }],
    goal: { x: 2800, y: 320 },
  }),

  defineCampaignLevel({
    id: 24,
    levelNumber: 24,
    worldNumber: 5,
    world: 'mechanical_factory',
    name: 'Machine Madness',
    subtitle: 'Full factory overdrive—dodge saws, steam, and betrayals!',
    difficultyRank: 5,
    width: 3000,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 220, y: 420, text: 'Overdrive!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1360, y: 340 },
      { x: 2460, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8.5, 4] }, // 0..340
      { template: 'solid_ground', args: [18.5, 9.0, 7.5, 6] }, // 740..1040 y=360
      { template: 'bounce_pad', args: [27.5, 9.2] }, // 1100..1184
      { template: 'solid_ground', args: [31, 7.6, 8, 7] }, // 1240..1560 y=304
      { template: 'solid_ground', args: [48.5, 8.0, 26.5, 7] }, // 1940..3000 y=320
    ],
    platforms: [{ x: 1370, y: 200, width: 145, height: 22, type: 'solid' }],
    envHazards: [
      { x: 240, y: 310, width: 32, height: 110, type: 'steam_jet', idleDuration: 1.35, warningDuration: 0.5, activeDuration: 1.0, phaseOffset: 0 },
      { x: 880, y: 315, width: 36, height: 36, type: 'saw_gear', moveX: 95, moveY: 0, speed: 2.3 },
      { x: 2240, y: 275, width: 36, height: 36, type: 'saw_gear', moveX: 110, moveY: 0, speed: 2.4 },
    ],
    traps: [
      { x: 400, y: 392, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.3, respawnDelay: 2.1 },
      { x: 565, y: 376, width: 95, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.65, warningDuration: 0.5, goneDuration: 1.05 },
      { x: 1625, y: 316, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.3, respawnDelay: 2.0 },
      { x: 1785, y: 318, width: 95, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.65, warningDuration: 0.5, goneDuration: 1.05 },
      { x: 2560, y: 258, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 115, triggerRadius: 62 },
    ],
    enemies: [
      { type: 'boom_bot', x: 840, y: 326, patrolRange: 75 },
      { type: 'mini_knight', x: 2150, y: 280, patrolRange: 75 },
      { type: 'shadow_bat', x: 2500, y: 185, patrolRange: 90 },
    ],
    events: [
      { id: 'c24_betray', x: 760, y: 250, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'betrayal_platform', targetPlatformIndex: 2 },
      { id: 'c24_ambush', x: 1980, y: 205, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'surprise_enemy_spawn', enemyType: 'boom_bot', anchorX: 2110, anchorY: 275 },
      { id: 'c24_goal', x: 2650, y: 200, width: 130, height: 125, triggerOn: 'near_goal', allowedEvents: ['unexpected_exit_door_change', 'fake_victory_event'], goalShiftX: 70, goalMinX: 2730, goalMaxX: 2920 },
    ],
    collectibles: [
      { type: 'coin', x: 435, y: 345 },
      { type: 'coin', x: 1660, y: 270 },
      { type: 'coin', x: 2380, y: 275 },
      { type: 'treasure', x: 1385, y: 168 },
    ],
    checkpoints: [{ x: 1265, y: 304 }],
    goal: { x: 2830, y: 320 },
    hiddenExit: { x: 1455, y: 200 },
    starConfig: { parTime: 65, maxDeaths: 1, minCollectibleRatio: 0.75, objectiveLabel: 'Discover the Hidden Exit above the checkpoint' },
  }),

  defineCampaignLevel({
    id: 25,
    levelNumber: 25,
    worldNumber: 5,
    world: 'mechanical_factory',
    name: 'Boss: Iron Crusher',
    subtitle: 'Dodge hydraulic hyper-charges and strike the overheated reactor!',
    difficultyRank: 5,
    width: 2680,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 1620, y: 300, text: 'Boss: Iron Crusher!' }],
    props: [
      { x: 120, y: 420 },
      { x: 880, y: 340 },
      { x: 1640, y: 300 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8.5, 4] }, // 0..340
      { template: 'step_ledge', args: [10, 9.4, 3] }, // 400..520
      { template: 'solid_ground', args: [14.5, 8.6, 8, 6.5] }, // 580..900 y=344
      { template: 'moving_bridge', args: [24, 8.3, 3, 130, 0, 2.0] }, // 960..1080 +130
      { template: 'solid_ground', args: [32.5, 7.5, 34.5, 7.5] }, // 1300..2680 y=300 (arena)
    ],
    platforms: [{ x: 1960, y: 185, width: 105, height: 22, type: 'solid' }],
    envHazards: [
      { x: 250, y: 310, width: 32, height: 110, type: 'steam_jet', idleDuration: 1.4, warningDuration: 0.5, activeDuration: 1.0, phaseOffset: 0 },
    ],
    traps: [
      { x: 750, y: 322, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 1390, y: 100, width: 34, height: 32, type: 'falling_object', variant: 'anvil', triggerType: 'proximity', triggerZone: { x: 1340, y: 100, width: 120, height: 210 }, delay: 0.25 },
    ],
    enemies: [{ type: 'boom_bot', x: 730, y: 312, patrolRange: 70 }],
    bosses: [
      {
        type: 'iron_crusher',
        x: 2210,
        y: 214,
        groundY: 300,
        arenaMinX: 1690,
        arenaMaxX: 2420,
        hp: 14,
      },
    ],
    events: [
      { id: 'c25_fakedeath', x: 620, y: 230, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'fake_death_event' },
      { id: 'c25_grav', x: 1340, y: 190, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'sudden_gravity_change', gravityScale: 0.5 },
    ],
    collectibles: [
      { type: 'coin', x: 450, y: 330 },
      { type: 'coin', x: 1040, y: 280 },
      { type: 'heart', x: 1580, y: 260 },
      { type: 'secret_gem', x: 2000, y: 145 },
    ],
    checkpoints: [{ x: 1490, y: 300 }],
    goal: { x: 2530, y: 300 },
  }),

  // =========================================================================
  // WORLD 6: CHAOS DIMENSION (Levels 26 - 30)
  // =========================================================================
  defineCampaignLevel({
    id: 26,
    levelNumber: 26,
    worldNumber: 6,
    world: 'chaos_dimension',
    name: 'Gravity Chaos',
    subtitle: 'Low-G, heavy-G, and anti-gravity rifts collide!',
    difficultyRank: 6,
    width: 2920,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Gravity bends!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1360, y: 340 },
      { x: 2380, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8.5, 4] }, // 0..340
      { template: 'floating_cloud', args: [10.5, 9.2, 3.2, 12] }, // 420..548
      { template: 'floating_cloud', args: [15.5, 7.6, 3.2, 12] }, // 620..748
      { template: 'solid_ground', args: [20.5, 8.5, 8.5, 6.5] }, // 820..1160 y=340
      { template: 'step_ledge', args: [30.5, 8.5, 3] }, // 1220..1340
      { template: 'solid_ground', args: [35, 8.5, 9.5, 6.5] }, // 1400..1780 y=340
      { template: 'floating_cloud', args: [46, 8.0, 3.2, 14] }, // 1840..1968
      { template: 'solid_ground', args: [51, 8.0, 22, 7] }, // 2040..2920 y=320
    ],
    platforms: [{ x: 960, y: 175, width: 92, height: 22, type: 'solid' }],
    windZones: [{ x: 340, y: 180, width: 100, height: 240, forceX: 0, forceY: -2200 }],
    traps: [
      { x: 540, y: 150, width: 180, height: 250, type: 'gravity_zone', gravityScale: 0.42, label: '0.42x G' },
      { x: 1520, y: 185, width: 165, height: 155, type: 'gravity_zone', gravityScale: 1.65, label: '1.65x G' },
      { x: 2260, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 2560, y: 258, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 115, triggerRadius: 62 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 940, y: 195, patrolRange: 90 },
      { type: 'boom_bot', x: 2300, y: 286, patrolRange: 85 },
    ],
    events: [
      { id: 'c26_grav', x: 1420, y: 220, width: 130, height: 120, triggerOn: 'enter', specificEvent: 'sudden_gravity_change', gravityScale: 0.45 },
      { id: 'c26_cam', x: 2070, y: 205, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'camera_troll_event', cameraMode: 'tilt' },
    ],
    collectibles: [
      { type: 'coin', x: 470, y: 315 },
      { type: 'coin', x: 1270, y: 295 },
      { type: 'coin', x: 1890, y: 265 },
      { type: 'secret_gem', x: 994, y: 135 },
    ],
    checkpoints: [{ x: 1425, y: 340 }],
    goal: { x: 2750, y: 320 },
  }),

  defineCampaignLevel({
    id: 27,
    levelNumber: 27,
    worldNumber: 6,
    world: 'chaos_dimension',
    name: 'Reality Break',
    subtitle: 'The world transforms mid-step while controls invert!',
    difficultyRank: 6,
    width: 2960,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Reality unstable!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1360, y: 340 },
      { x: 2440, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9, 4] }, // 0..360
      { template: 'hidden_ghost_ledge', args: [10.5, 9.4, 3] }, // 420..540
      { template: 'ice_floor', args: [15.5, 8.8, 7.5, 6] }, // 620..920 y=352
      { template: 'bounce_pad', args: [24.5, 9.0] }, // 980..1064
      { template: 'solid_ground', args: [28, 7.5, 7, 7] }, // 1120..1400 y=300
      { template: 'moving_bridge', args: [36.5, 8.2, 3, 130, 0, 2.05] }, // 1460..1580 +130
      { template: 'solid_ground', args: [44.5, 8.0, 29.5, 7] }, // 1780..2960 y=320
    ],
    platforms: [
      { x: 1220, y: 165, width: 92, height: 22, type: 'solid' },
      { x: 2220, y: 320, width: 100, height: 22, type: 'troll_move', targetOffsetX: 90, targetOffsetY: 0, triggerZone: { x: 2170, y: 215, width: 90, height: 115 }, speed: 440, returnDelay: 1.3 },
    ],
    traps: [
      { x: 770, y: 330, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 1975, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 1905, y: 210, width: 130, height: 120 }, delay: 0.08 },
      { x: 2450, y: 105, width: 34, height: 34, type: 'falling_object', variant: 'spiked_ball', triggerType: 'proximity', triggerZone: { x: 2400, y: 105, width: 125, height: 220 }, delay: 0.2 },
    ],
    enemies: [
      { type: 'mini_knight', x: 1180, y: 260, patrolRange: 70 },
      { type: 'shadow_bat', x: 2040, y: 185, patrolRange: 90 },
    ],
    events: [
      { id: 'c27_world', x: 640, y: 235, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'world_transformation', targetWorld: 'lava_world' },
      { id: 'c27_revctrl', x: 1820, y: 210, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'reverse_controls' },
      { id: 'c27_cam', x: 2320, y: 205, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'camera_troll_event', cameraMode: 'flip' },
    ],
    collectibles: [
      { type: 'coin', x: 470, y: 330 },
      { type: 'coin', x: 1520, y: 280 },
      { type: 'coin', x: 2150, y: 275 },
      { type: 'secret_gem', x: 1254, y: 125 },
    ],
    checkpoints: [{ x: 1800, y: 320 }],
    goal: { x: 2790, y: 320 },
  }),

  defineCampaignLevel({
    id: 28,
    levelNumber: 28,
    worldNumber: 6,
    world: 'chaos_dimension',
    name: 'The Impossible',
    subtitle: 'Precision jumps, crumbling chaos, and relentless trolls.',
    difficultyRank: 6,
    width: 3000,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Possible! Trust!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1320, y: 340 },
      { x: 2440, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 7, 4] }, // 0..280
      { template: 'solid_ground', args: [22.5, 8.8, 5, 6] }, // 900..1100 y=352
      { template: 'solid_ground', args: [31, 8.5, 7, 6.5] }, // 1240..1520 y=340
      { template: 'solid_ground', args: [52, 8.0, 23, 7] }, // 2080..3000 y=320
    ],
    platforms: [{ x: 1320, y: 238, width: 145, height: 22, type: 'hidden_ghost' }],
    envHazards: [
      { x: 280, y: 505, width: 620, height: 75, type: 'lava' },
      { x: 1520, y: 505, width: 560, height: 75, type: 'lava' },
    ],
    traps: [
      { x: 340, y: 392, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.28, respawnDelay: 2.0 },
      { x: 505, y: 376, width: 95, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.6, warningDuration: 0.5, goneDuration: 1.0, phaseOffset: 0 },
      { x: 675, y: 362, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.28, respawnDelay: 2.0 },
      { x: 1140, y: 345, width: 75, height: 24, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.6, warningDuration: 0.5, goneDuration: 1.0, phaseOffset: 0.5 },
      { x: 1585, y: 334, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.28, respawnDelay: 2.0 },
      { x: 1750, y: 326, width: 95, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.6, warningDuration: 0.5, goneDuration: 1.0, phaseOffset: 0.4 },
      { x: 1915, y: 322, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.28, respawnDelay: 2.0 },
      { x: 2340, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 960, y: 190, patrolRange: 85 },
      { type: 'boom_bot', x: 2290, y: 286, patrolRange: 80 },
      { type: 'mini_knight', x: 2510, y: 280, patrolRange: 75 },
    ],
    events: [
      { id: 'c28_inv', x: 910, y: 240, width: 130, height: 115, triggerOn: 'jump', specificEvent: 'invisible_obstacles', anchorX: 980, anchorY: 255 },
      { id: 'c28_rev', x: 2120, y: 205, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'reverse_trap_attack', anchorY: 286 },
      { id: 'c28_win', x: 2650, y: 200, width: 130, height: 125, triggerOn: 'near_goal', specificEvent: 'fake_victory_event' },
    ],
    collectibles: [
      { type: 'coin', x: 375, y: 345 },
      { type: 'coin', x: 1620, y: 285 },
      { type: 'coin', x: 2440, y: 275 },
      { type: 'treasure', x: 1335, y: 206 },
    ],
    checkpoints: [{ x: 1270, y: 340 }],
    goal: { x: 2830, y: 320 },
    hiddenExit: { x: 1405, y: 238 },
    starConfig: { parTime: 72, maxDeaths: 1, minCollectibleRatio: 0.75, objectiveLabel: 'Discover the Hidden Exit on the ghost chaos ledge' },
  }),

  defineCampaignLevel({
    id: 29,
    levelNumber: 29,
    worldNumber: 6,
    world: 'chaos_dimension',
    name: 'Final Deception',
    subtitle: 'Every trick in the book guards the final gate.',
    difficultyRank: 6,
    width: 3040,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 210, y: 420, text: 'Trust NOTHING!' }],
    props: [
      { x: 120, y: 420 },
      { x: 1400, y: 340 },
      { x: 2520, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9, 4] }, // 0..360
      { template: 'hidden_ghost_ledge', args: [10.5, 9.4, 3] }, // 420..540
      { template: 'solid_ground', args: [15.5, 9.0, 8, 6] }, // 620..940 y=360
      { template: 'bounce_pad', args: [25, 9.2] }, // 1000..1084
      { template: 'solid_ground', args: [28.5, 7.6, 7.5, 7] }, // 1140..1440 y=304
      { template: 'moving_bridge', args: [37.5, 8.2, 3, 130, 0, 2.1] }, // 1500..1620 +130
      { template: 'solid_ground', args: [45.5, 8.0, 30.5, 7] }, // 1820..3040 y=320
    ],
    platforms: [
      { x: 1260, y: 165, width: 92, height: 22, type: 'solid' },
      { x: 2260, y: 320, width: 100, height: 22, type: 'troll_move', targetOffsetX: -85, targetOffsetY: 0, triggerZone: { x: 2200, y: 215, width: 95, height: 115 }, speed: 440, returnDelay: 1.2 },
    ],
    traps: [
      { x: 820, y: 298, type: 'fake_exit_door', surpriseType: 'boing', triggerRadius: 60 },
      { x: 1320, y: 282, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 1250, y: 190, width: 130, height: 120 }, delay: 0.08 },
      { x: 2100, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 2560, y: 258, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 120, triggerRadius: 62 },
    ],
    enemies: [
      { type: 'mini_knight', x: 1230, y: 266, patrolRange: 75 },
      { type: 'boom_bot', x: 2160, y: 286, patrolRange: 80 },
      { type: 'shadow_bat', x: 2480, y: 185, patrolRange: 90 },
    ],
    events: [
      { id: 'c29_fakedeath', x: 640, y: 245, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'fake_death_event' },
      { id: 'c29_warp', x: 2400, y: 205, width: 110, height: 115, triggerOn: 'enter', specificEvent: 'teleport_trap', anchorX: 1880, anchorY: 275 },
      { id: 'c29_revctrl', x: 1860, y: 205, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'reverse_controls' },
      { id: 'c29_goal', x: 2680, y: 200, width: 130, height: 125, triggerOn: 'near_goal', allowedEvents: ['unexpected_exit_door_change', 'fake_victory_event'], goalShiftX: 75, goalMinX: 2760, goalMaxX: 2970 },
    ],
    collectibles: [
      { type: 'coin', x: 470, y: 335 },
      { type: 'coin', x: 1560, y: 280 },
      { type: 'coin', x: 2310, y: 275 },
      { type: 'secret_gem', x: 1294, y: 125 },
    ],
    checkpoints: [{ x: 1840, y: 320 }],
    goal: { x: 2870, y: 320 },
  }),

  defineCampaignLevel({
    id: 30,
    levelNumber: 30,
    worldNumber: 6,
    world: 'chaos_dimension',
    name: 'FINAL BOSS: The Game Master',
    subtitle: 'Defeat the architect of every troll trap to win the crown!',
    difficultyRank: 6,
    width: 2800,
    height: 580,
    spawn: { x: 64, y: 372 },
    signs: [{ x: 1680, y: 300, text: 'FINAL BOSS!' }],
    props: [
      { x: 120, y: 420 },
      { x: 940, y: 340 },
      { x: 1700, y: 300 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8.5, 4] }, // 0..340
      { template: 'floating_cloud', args: [10.5, 9.4, 3, 12] }, // 420..540
      { template: 'solid_ground', args: [15.5, 8.6, 8, 6.5] }, // 620..940 y=344
      { template: 'hidden_ghost_ledge', args: [25, 8.2, 3] }, // 1000..1120
      { template: 'solid_ground', args: [29.5, 8.2, 6, 6.8] }, // 1180..1420 y=328
      { template: 'solid_ground', args: [37, 7.5, 33, 7.5] }, // 1480..2800 y=300 (final boss arena)
    ],
    platforms: [
      { x: 2020, y: 185, width: 115, height: 22, type: 'solid' },
    ],
    traps: [
      { x: 760, y: 322, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 1320, y: 105, width: 34, height: 34, type: 'falling_object', variant: 'spiked_ball', triggerType: 'proximity', triggerZone: { x: 1270, y: 105, width: 120, height: 225 }, delay: 0.2 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 840, y: 190, patrolRange: 80 },
      { type: 'boom_bot', x: 1270, y: 294, patrolRange: 60 },
    ],
    bosses: [
      {
        type: 'game_master',
        x: 2300,
        y: 208,
        groundY: 300,
        arenaMinX: 1750,
        arenaMaxX: 2530,
        hp: 18,
      },
    ],
    events: [
      { id: 'c30_world', x: 650, y: 230, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'world_transformation', targetWorld: 'haunted_forest' },
      { id: 'c30_revert', x: 1490, y: 190, width: 130, height: 115, triggerOn: 'enter', specificEvent: 'world_transformation', targetWorld: 'chaos_dimension' },
    ],
    collectibles: [
      { type: 'coin', x: 465, y: 320 },
      { type: 'coin', x: 1050, y: 275 },
      { type: 'heart', x: 1620, y: 260 },
      { type: 'secret_gem', x: 2065, y: 145 },
    ],
    checkpoints: [{ x: 1520, y: 300 }],
    goal: { x: 2645, y: 300 },
  }),
];
