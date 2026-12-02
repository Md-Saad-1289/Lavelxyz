/**
 * Structured JSON Level Data Architecture, Grid Construction, Reusable Templates,
 * Procedural Route Builders, and JSON Save/Load Repository.
 * Completely decoupled from Canvas rendering and physics execution.
 */
export const GRID_SIZE = 40;

export const PLATFORM_TEMPLATES = Object.freeze({
  solid_ground: (col, row, cols, rows = 4, extra = {}) => ({
    x: col * GRID_SIZE,
    y: row * GRID_SIZE,
    width: cols * GRID_SIZE,
    height: rows * GRID_SIZE,
    type: 'solid',
    ...extra,
  }),
  ice_floor: (col, row, cols, rows = 1) => ({
    x: col * GRID_SIZE,
    y: row * GRID_SIZE,
    width: cols * GRID_SIZE,
    height: rows * GRID_SIZE,
    type: 'solid',
    surface: 'ice',
  }),
  step_ledge: (col, row, cols = 3) => ({
    x: col * GRID_SIZE,
    y: row * GRID_SIZE,
    width: cols * GRID_SIZE,
    height: 26,
    type: 'solid',
  }),
  hidden_ghost_ledge: (col, row, cols = 3) => ({
    x: col * GRID_SIZE,
    y: row * GRID_SIZE,
    width: cols * GRID_SIZE,
    height: 26,
    type: 'hidden_ghost',
  }),
  floating_cloud: (col, row, cols = 3, bobAmp = 10) => ({
    x: col * GRID_SIZE,
    y: row * GRID_SIZE,
    width: cols * GRID_SIZE,
    height: 26,
    type: 'floating',
    bobAmplitude: bobAmp,
    bobSpeed: 2.2,
  }),
  bounce_pad: (col, row) => ({
    x: col * GRID_SIZE,
    y: row * GRID_SIZE + 16,
    width: 84,
    height: 24,
    type: 'bounce',
  }),
  moving_bridge: (col, row, cols, moveX, moveY, speed = 1.8) => ({
    x: col * GRID_SIZE,
    y: row * GRID_SIZE,
    width: cols * GRID_SIZE,
    height: 24,
    type: 'moving',
    moveX,
    moveY,
    speed,
  }),
});

/**
 * Expands grid-based templates or raw tile grids into normalized level JSON.
 */
export function buildLevelFromGrid(gridSpec) {
  const platforms = [...(gridSpec.platforms || [])];
  const traps = [...(gridSpec.traps || [])];
  const hazards = [...(gridSpec.hazards || [])];
  const envHazards = [...(gridSpec.envHazards || [])];
  const windZones = [...(gridSpec.windZones || [])];
  const enemies = [...(gridSpec.enemies || [])];
  const bosses = [...(gridSpec.bosses || [])];
  const checkpoints = [...(gridSpec.checkpoints || [])];
  const props = [...(gridSpec.props || [])];
  let spawn = gridSpec.spawn ? { ...gridSpec.spawn } : { x: 64, y: 340 };
  let goal = gridSpec.goal ? { ...gridSpec.goal } : { x: 1000, y: 400 };

  // Expand reusable template blocks if provided
  if (Array.isArray(gridSpec.templates)) {
    for (const tpl of gridSpec.templates) {
      const builder = PLATFORM_TEMPLATES[tpl.template];
      if (builder) {
        platforms.push(builder(...(tpl.args || []), tpl.extra || {}));
      }
    }
  }

  // Expand 2D ASCII tile grid if provided (for Grid Editor & procedural chunks)
  // Legend: '#' solid, 'I' ice, 'H' hidden_ghost, 'F' floating, 'B' bounce,
  //         '^' spike, 'L' lava, 'W' wind_up, 'S' steam_jet, 'C' checkpoint, 'P' spawn, 'G' goal,
  //         'E' slime, 'M' shadow_bat, 'K' mini_knight, 'O' boom_bot
  if (Array.isArray(gridSpec.tileRows)) {
    const rows = gridSpec.tileRows;
    for (let r = 0; r < rows.length; r++) {
      const line = rows[r];
      let c = 0;
      while (c < line.length) {
        const ch = line[c];
        if (ch === '#' || ch === 'I' || ch === 'H' || ch === 'F' || ch === 'L') {
          let run = 1;
          while (c + run < line.length && line[c + run] === ch) run++;
          const x = c * GRID_SIZE;
          const y = r * GRID_SIZE;
          const w = run * GRID_SIZE;
          if (ch === '#') platforms.push({ x, y, width: w, height: GRID_SIZE, type: 'solid' });
          else if (ch === 'I') platforms.push({ x, y, width: w, height: GRID_SIZE, type: 'solid', surface: 'ice' });
          else if (ch === 'H') platforms.push({ x, y, width: w, height: 26, type: 'hidden_ghost' });
          else if (ch === 'F') platforms.push({ x, y, width: w, height: 26, type: 'floating', bobAmplitude: 10, bobSpeed: 2.2 });
          else if (ch === 'L') envHazards.push({ x, y: y + 10, width: w, height: GRID_SIZE - 10, type: 'lava' });
          c += run;
        } else {
          const x = c * GRID_SIZE;
          const y = r * GRID_SIZE;
          if (ch === 'B') platforms.push({ x, y: y + 16, width: 80, height: 24, type: 'bounce' });
          else if (ch === '^') hazards.push({ x: x + 4, y: y + 18, width: 32, height: 22, type: 'spike' });
          else if (ch === 'W') windZones.push({ x, y: y - 160, width: GRID_SIZE * 2, height: 200, forceX: 0, forceY: -2200 });
          else if (ch === 'S') envHazards.push({ x: x + 4, y: y - 70, width: 32, height: 110, type: 'steam_jet', idleDuration: 1.5, warningDuration: 0.55, activeDuration: 1.0, phaseOffset: 0 });
          else if (ch === 'E') enemies.push({ type: 'slime', x, y: y + 12 });
          else if (ch === 'M') enemies.push({ type: 'shadow_bat', x, y });
          else if (ch === 'K') enemies.push({ type: 'mini_knight', x, y: y + 2 });
          else if (ch === 'O') enemies.push({ type: 'boom_bot', x, y: y + 8 });
          else if (ch === 'C') checkpoints.push({ x, y: y + GRID_SIZE });
          else if (ch === 'P') spawn = { x: x + 4, y: y - 4 };
          else if (ch === 'G') goal = { x, y: y + GRID_SIZE };
          c++;
        }
      }
    }
  }

  return {
    id: gridSpec.id,
    name: gridSpec.name,
    subtitle: gridSpec.subtitle,
    world: gridSpec.world || 'green_valley',
    width: gridSpec.width || Math.max(1600, (gridSpec.tileRows?.[0]?.length || 40) * GRID_SIZE),
    height: gridSpec.height || 580,
    difficultyRank: gridSpec.difficultyRank ?? 1,
    spawn,
    signs: gridSpec.signs || [],
    props,
    platforms,
    hazards,
    traps,
    envHazards,
    windZones,
    enemies,
    bosses,
    events: gridSpec.events || [],
    checkpoints,
    goal,
    ...(Array.isArray(gridSpec.tileRows) ? { tileRows: [...gridSpec.tileRows] } : {}),
  };
}

/**
 * Six playable campaign levels stored as pure structured JSON (built from grid coordinates & templates).
 */
export const WORLD_LEVELS_JSON = [
  // 1. GREEN VALLEY
  buildLevelFromGrid({
    id: 1,
    name: 'Green Valley',
    subtitle: 'Sunny meadows, secret upper route, and sneaky bridges.',
    world: 'green_valley',
    difficultyRank: 1,
    width: 2720,
    height: 560,
    spawn: { x: 68, y: 360 },
    signs: [
      { x: 165, y: 420, text: 'Jump!' },
      { x: 1120, y: 420, text: 'Look up?' },
      { x: 2150, y: 380, text: 'Careful!' },
    ],
    props: [
      { x: 110, y: 420 },
      { x: 360, y: 420 },
      { x: 610, y: 420 },
      { x: 1090, y: 420 },
      { x: 2220, y: 380 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 10.5, 4] },
      { template: 'solid_ground', args: [13, 10.5, 8, 4] },
      { template: 'step_ledge', args: [17.5, 8.6, 3] },
      { template: 'solid_ground', args: [23.5, 10.5, 8.5, 4] },
      { template: 'step_ledge', args: [29, 8.75, 2.75] },
      // Optional high secret route above Checkpoint 1
      { template: 'step_ledge', args: [32.5, 6.9, 2.75] },
      { template: 'step_ledge', args: [36.5, 6.2, 3.5] },
      { template: 'solid_ground', args: [38.75, 8.5, 5.5, 6] },
      { template: 'moving_bridge', args: [46, 8.5, 2.75, 115, 0, 1.85] },
      { template: 'solid_ground', args: [52, 9.5, 16, 5] },
    ],
    platforms: [{ x: 635, y: 288, width: 42, height: 32, type: 'invisible' }],
    hazards: [{ x: 255, y: 398, width: 32, height: 22, type: 'spike' }],
    traps: [
      { x: 848, y: 420, width: 84, height: 26, type: 'fake_platform', triggerType: 'collision' },
      { x: 1360, y: 320, width: 110, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.34, respawnDelay: 2.3 },
      { x: 1635, y: 318, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 12, delay: 0.08 },
      { x: 2285, y: 358, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 2205, y: 260, width: 135, height: 125 }, delay: 0.08 },
      { x: 2390, y: 318, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 120, triggerRadius: 64 },
    ],
    events: [
      { id: 'gv_bait', x: 525, y: 310, width: 140, height: 115, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 600, anchorY: 382 },
      { id: 'gv_idle', x: 1090, y: 300, width: 150, height: 125, triggerOn: 'idle', allowedEvents: ['fake_safety_zone', 'delayed_trap_activation'], anchorX: 1110, anchorY: 420 },
      { id: 'gv_win', x: 2180, y: 260, width: 130, height: 130, triggerOn: 'near_goal', specificEvent: 'fake_victory_event' },
    ],
    enemies: [
      { type: 'slime', x: 650, y: 388, patrolRange: 75 },
      { type: 'shadow_bat', x: 1470, y: 185, patrolRange: 95 },
    ],
    checkpoints: [{ x: 1020, y: 420 }],
    goal: { x: 2580, y: 380 },
  }),

  // 2. LAVA WORLD (Boss: Lava Titan)
  buildLevelFromGrid({
    id: 2,
    name: 'Lava World',
    subtitle: 'Volcanic basalt, bubbling magma, and the Lava Titan boss.',
    world: 'lava_world',
    difficultyRank: 2,
    width: 3120,
    height: 580,
    spawn: { x: 64, y: 360 },
    signs: [
      { x: 430, y: 420, text: 'Hot below!' },
      { x: 2415, y: 280, text: 'Boss Ahead!' },
    ],
    props: [
      { x: 150, y: 420 },
      { x: 740, y: 340 },
      { x: 1340, y: 350 },
      { x: 2420, y: 280 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8, 4] },
      { template: 'step_ledge', args: [9.5, 9.5, 3] },
      { template: 'bounce_pad', args: [13.5, 10.2] },
      { template: 'solid_ground', args: [17, 8.5, 5, 6] },
      // High secret basalt route vs lower moving bridge
      { template: 'step_ledge', args: [23.5, 6.8, 2.75] },
      { template: 'step_ledge', args: [27.5, 6.2, 3] },
      { template: 'moving_bridge', args: [23.5, 9.0, 2.8, 130, 0, 1.9] },
      { template: 'solid_ground', args: [32, 8.75, 7, 6] },
      { template: 'solid_ground', args: [43.5, 8.75, 7.5, 6] },
      { template: 'step_ledge', args: [45, 2.2, 2.5] },
      { template: 'moving_bridge', args: [53, 8.75, 2.6, 0, -105, 1.8] },
      { template: 'solid_ground', args: [58, 7.0, 20, 8] },
    ],
    platforms: [{ x: 2480, y: 155, width: 42, height: 32, type: 'invisible' }],
    envHazards: [
      { x: 320, y: 500, width: 360, height: 80, type: 'lava' },
      { x: 880, y: 500, width: 400, height: 80, type: 'lava' },
      { x: 1560, y: 500, width: 760, height: 80, type: 'lava' },
    ],
    hazards: [],
    traps: [
      { x: 1605, y: 350, width: 100, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.32, respawnDelay: 2.1 },
      { x: 1828, y: 118, width: 34, height: 34, type: 'falling_object', variant: 'boulder', triggerType: 'proximity', triggerZone: { x: 1780, y: 118, width: 130, height: 245 }, delay: 0.3, repeatInterval: 2.4 },
    ],
    enemies: [
      { type: 'slime', x: 1390, y: 320, patrolRange: 65 },
      { type: 'shadow_bat', x: 1920, y: 210, patrolRange: 95 },
    ],
    bosses: [
      {
        type: 'lava_titan',
        x: 2740,
        y: 196,
        groundY: 280,
        arenaMinX: 2430,
        arenaMaxX: 2920,
        hp: 10,
      },
    ],
    events: [
      { id: 'lw_nudge', x: 690, y: 230, width: 140, height: 120, triggerOn: 'enter', specificEvent: 'sudden_platform_movement', targetPlatformIndex: 4, moveOffsetX: 45, moveOffsetY: 0 },
      { id: 'lw_rev', x: 1320, y: 240, width: 150, height: 120, triggerOn: 'enter', allowedEvents: ['reverse_trap_attack', 'delayed_trap_activation'] },
    ],
    checkpoints: [
      { x: 1315, y: 350 },
      { x: 2350, y: 280 },
    ],
    goal: { x: 3000, y: 280 },
  }),

  // 3. FROZEN WORLD
  buildLevelFromGrid({
    id: 3,
    name: 'Frozen World',
    subtitle: 'Slippery ice rinks, falling icicles, and low-gravity aurora.',
    world: 'frozen_world',
    difficultyRank: 3,
    width: 3040,
    height: 580,
    spawn: { x: 64, y: 360 },
    signs: [{ x: 190, y: 420, text: 'Slippery!' }],
    props: [
      { x: 120, y: 420 },
      { x: 620, y: 360 },
      { x: 1420, y: 340 },
      { x: 2480, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 4, 4] },
      { template: 'ice_floor', args: [4, 10.5, 5, 4] },
      { template: 'ice_floor', args: [11, 9.0, 6, 6] },
      { template: 'bounce_pad', args: [18, 9.8] },
      { template: 'ice_floor', args: [21.5, 7.2, 5.5, 1] },
      // High hidden aurora ridge
      { template: 'step_ledge', args: [28.5, 5.8, 3], extra: { surface: 'ice' } },
      { template: 'solid_ground', args: [33, 8.5, 6.5, 6], extra: { surface: 'ice' } },
      { template: 'moving_bridge', args: [41, 8.5, 2.8, 125, 0, 1.85] },
      { template: 'ice_floor', args: [47.5, 8.5, 6.5, 6] },
      { template: 'step_ledge', args: [49, 2.0, 2.5] },
      { template: 'solid_ground', args: [56.5, 8.0, 19.5, 7], extra: { surface: 'ice' } },
    ],
    traps: [
      { x: 745, y: 165, width: 175, height: 265, type: 'gravity_zone', gravityScale: 0.5, label: '0.5x G' },
      { x: 1140, y: 288, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.75, warningDuration: 0.55, goneDuration: 1.2, phaseOffset: 0.2 },
      { x: 1995, y: 106, width: 30, height: 38, type: 'falling_object', variant: 'icicle', triggerType: 'proximity', triggerZone: { x: 1945, y: 106, width: 130, height: 245 }, delay: 0.25, repeatInterval: 2.3 },
      { x: 2560, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 2745, y: 258, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 115, triggerRadius: 62 },
    ],
    events: [
      { id: 'fw_bait', x: 520, y: 270, width: 135, height: 120, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 590, anchorY: 320 },
      { id: 'fw_idle', x: 1360, y: 240, width: 145, height: 115, triggerOn: 'idle', allowedEvents: ['fake_safety_zone', 'reverse_trap_attack'], anchorX: 1380, anchorY: 340 },
      { id: 'fw_win', x: 2640, y: 200, width: 125, height: 125, triggerOn: 'near_goal', specificEvent: 'fake_victory_event' },
    ],
    enemies: [
      { type: 'slime', x: 560, y: 330, patrolRange: 70 },
      { type: 'mini_knight', x: 1480, y: 300, patrolRange: 75 },
      { type: 'shadow_bat', x: 2460, y: 210, patrolRange: 95 },
    ],
    checkpoints: [
      { x: 1370, y: 340 },
      { x: 2330, y: 320 },
    ],
    goal: { x: 2905, y: 320 },
  }),

  // 4. HAUNTED FOREST
  buildLevelFromGrid({
    id: 4,
    name: 'Haunted Forest',
    subtitle: 'Hidden ghost paths, reverse attacks, and spooky tricks.',
    world: 'haunted_forest',
    difficultyRank: 4,
    width: 3120,
    height: 580,
    spawn: { x: 64, y: 360 },
    signs: [{ x: 350, y: 420, text: 'Trust the air' }],
    props: [
      { x: 140, y: 420 },
      { x: 760, y: 380 },
      { x: 1360, y: 360 },
      { x: 2220, y: 340 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 9.5, 4] },
      // Haunted hidden ghost stepping stones across the gap
      { template: 'hidden_ghost_ledge', args: [11, 9.8, 2.75] },
      { template: 'hidden_ghost_ledge', args: [15, 9.2, 2.75] },
      { template: 'solid_ground', args: [19, 9.5, 6.5, 5] },
      // Secret high ghost route
      { template: 'hidden_ghost_ledge', args: [26.5, 7.6, 2.75] },
      { template: 'hidden_ghost_ledge', args: [30.5, 6.8, 2.75] },
      { template: 'solid_ground', args: [34, 9.0, 6.5, 6] },
      { template: 'moving_bridge', args: [42, 9.0, 2.8, 120, -40, 1.9] },
      { template: 'solid_ground', args: [48.5, 8.0, 6.5, 7] },
      { template: 'hidden_ghost_ledge', args: [56.5, 7.8, 2.75] },
      { template: 'solid_ground', args: [60.5, 8.5, 17.5, 6] },
    ],
    hazards: [{ x: 235, y: 398, width: 32, height: 22, type: 'spike' }],
    traps: [
      { x: 860, y: 358, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 790, y: 270, width: 120, height: 120 }, delay: 0.08 },
      { x: 1095, y: 375, width: 95, height: 26, type: 'fake_platform', triggerType: 'collision' },
      { x: 1470, y: 360, width: 100, height: 26, type: 'troll_move', targetOffsetX: 90, targetOffsetY: 0, triggerZone: { x: 1365, y: 250, width: 110, height: 125 }, speed: 460, returnDelay: 1.3 },
      { x: 2040, y: 125, width: 34, height: 34, type: 'falling_object', variant: 'spiked_ball', triggerType: 'after_pass', passOffset: 10, delay: 0.2, repeatInterval: 2.6 },
      { x: 2720, y: 278, type: 'fake_exit_door', surpriseType: 'trap_reveal', triggerRadius: 56 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 920, y: 230, patrolRange: 90 },
      { type: 'mini_knight', x: 2060, y: 280, patrolRange: 70 },
      { type: 'boom_bot', x: 2590, y: 306, patrolRange: 85 },
    ],
    events: [
      { id: 'hf_safe', x: 775, y: 270, width: 140, height: 120, triggerOn: 'enter', specificEvent: 'fake_safety_zone', anchorX: 795, anchorY: 380 },
      { id: 'hf_rev', x: 1380, y: 250, width: 140, height: 120, triggerOn: 'jump', allowedEvents: ['reverse_trap_attack', 'delayed_trap_activation'] },
      { id: 'hf_goal', x: 2580, y: 220, width: 130, height: 125, triggerOn: 'near_goal', allowedEvents: ['unexpected_exit_door_change', 'fake_victory_event'], goalShiftX: 75, goalMinX: 2840, goalMaxX: 3040 },
    ],
    checkpoints: [
      { x: 1390, y: 360 },
      { x: 2450, y: 340 },
    ],
    goal: { x: 2955, y: 340 },
  }),

  // 5. MECHANICAL FACTORY (Boss: Iron Crusher)
  buildLevelFromGrid({
    id: 5,
    name: 'Mechanical Factory',
    subtitle: 'Steam vents, saw gears, and the Iron Crusher boss.',
    world: 'mechanical_factory',
    difficultyRank: 5,
    width: 3400,
    height: 580,
    spawn: { x: 64, y: 360 },
    signs: [
      { x: 350, y: 420, text: 'Watch steam!' },
      { x: 2590, y: 330, text: 'Boss Arena!' },
    ],
    props: [
      { x: 140, y: 420 },
      { x: 890, y: 380 },
      { x: 1710, y: 360 },
      { x: 2570, y: 330 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 11, 4] },
      { template: 'step_ledge', args: [12.5, 9.2, 3] },
      { template: 'step_ledge', args: [17, 8.4, 3] },
      { template: 'solid_ground', args: [21.5, 9.5, 7, 5] },
      { template: 'bounce_pad', args: [29.5, 9.2] },
      // Secret high catwalk vs lower machinery floor
      { template: 'step_ledge', args: [32.5, 5.5, 5.5] },
      { template: 'solid_ground', args: [33, 9.0, 9.5, 6] },
      { template: 'moving_bridge', args: [44, 8.8, 2.8, 130, 0, 2.0] },
      { template: 'solid_ground', args: [50.5, 8.5, 7, 6] },
      { template: 'step_ledge', args: [59, 8.2, 3] },
      { template: 'solid_ground', args: [63.5, 8.25, 21.5, 7] },
    ],
    envHazards: [
      { x: 280, y: 310, width: 32, height: 110, type: 'steam_jet', idleDuration: 1.5, warningDuration: 0.55, activeDuration: 1.0, phaseOffset: 0 },
      { x: 1000, y: 335, width: 36, height: 36, type: 'saw_gear', moveX: 110, moveY: 0, speed: 2.1 },
      { x: 1450, y: 250, width: 32, height: 110, type: 'steam_jet', idleDuration: 1.4, warningDuration: 0.55, activeDuration: 1.0, phaseOffset: 0.7 },
    ],
    traps: [
      { x: 500, y: 368, width: 120, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.3, respawnDelay: 2.2 },
      { x: 1380, y: 128, width: 40, height: 92, type: 'moving_wall', mode: 'ambush', targetX: -90, targetY: 0, speed: 420, returnDelay: 1.3, triggerType: 'on_jump', triggerZone: { x: 1245, y: 130, width: 175, height: 105 }, delay: 0.18 },
      { x: 1580, y: 230, width: 150, height: 145, type: 'gravity_zone', gravityScale: 1.55, label: '1.55x G' },
      { x: 2145, y: 105, width: 34, height: 32, type: 'falling_object', variant: 'anvil', triggerType: 'proximity', triggerZone: { x: 2100, y: 105, width: 120, height: 245 }, delay: 0.25, repeatInterval: 2.4 },
      { x: 2360, y: 328, width: 120, height: 26, type: 'disappearing_floor', triggerType: 'collision', solidDuration: 0.35, warningDuration: 0.45, goneDuration: 1.3 },
    ],
    enemies: [
      { type: 'boom_bot', x: 950, y: 346, patrolRange: 75 },
      { type: 'mini_knight', x: 2140, y: 300, patrolRange: 70 },
    ],
    bosses: [
      {
        type: 'iron_crusher',
        x: 2960,
        y: 244,
        groundY: 330,
        arenaMinX: 2640,
        arenaMaxX: 3170,
        hp: 12,
      },
    ],
    events: [
      { id: 'mf_bait', x: 870, y: 270, width: 135, height: 120, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 940, anchorY: 340 },
      { id: 'mf_delay', x: 2040, y: 220, width: 145, height: 125, triggerOn: 'enter', allowedEvents: ['delayed_trap_activation', 'reverse_trap_attack'] },
    ],
    checkpoints: [
      { x: 910, y: 380 },
      { x: 2560, y: 330 },
    ],
    goal: { x: 3255, y: 330 },
  }),

  // 6. SKY WORLD
  buildLevelFromGrid({
    id: 6,
    name: 'Sky World',
    subtitle: 'Floating cloud islands, wind gusts, and the final gauntlet.',
    world: 'sky_world',
    difficultyRank: 6,
    width: 3360,
    height: 580,
    spawn: { x: 64, y: 360 },
    signs: [{ x: 250, y: 420, text: 'Ride the wind!' }],
    props: [
      { x: 140, y: 420 },
      { x: 1220, y: 340 },
      { x: 2260, y: 320 },
    ],
    templates: [
      { template: 'solid_ground', args: [0, 10.5, 8.5, 4] },
      { template: 'floating_cloud', args: [11, 9.5, 3, 12] },
      { template: 'floating_cloud', args: [15.5, 8.2, 3, 12] },
      { template: 'floating_cloud', args: [20, 7.0, 3, 12] },
      // High secret rainbow cloud route
      { template: 'floating_cloud', args: [24.5, 5.2, 3.25, 8] },
      { template: 'solid_ground', args: [29.5, 8.5, 7.5, 6] },
      { template: 'floating_cloud', args: [38.5, 8.0, 3, 14] },
      { template: 'moving_bridge', args: [43.5, 8.0, 3, 140, 0, 2.0] },
      { template: 'solid_ground', args: [51.5, 8.0, 7, 7] },
      { template: 'floating_cloud', args: [60.5, 7.6, 3, 12] },
      { template: 'solid_ground', args: [65.5, 8.0, 18.5, 7] },
    ],
    windZones: [
      { x: 340, y: 180, width: 110, height: 250, forceX: 0, forceY: -2250 },
      { x: 1520, y: 190, width: 220, height: 160, forceX: 460, forceY: 0 },
    ],
    traps: [
      { x: 1320, y: 318, width: 34, height: 22, type: 'hidden_spike', triggerType: 'on_jump', triggerZone: { x: 1255, y: 230, width: 120, height: 120 }, delay: 0.08 },
      { x: 1550, y: 320, width: 95, height: 26, type: 'falling_platform', triggerType: 'collision', delay: 0.32, respawnDelay: 2.2 },
      { x: 2425, y: 304, width: 100, height: 26, type: 'disappearing_floor', triggerType: 'cyclic', solidDuration: 1.65, warningDuration: 0.55, goneDuration: 1.15 },
      { x: 2770, y: 298, width: 34, height: 22, type: 'hidden_spike', triggerType: 'after_pass', passOffset: 10, delay: 0.08 },
      { x: 2980, y: 258, type: 'fake_exit_door', surpriseType: 'dodge', targetOffsetX: 125, triggerRadius: 62 },
    ],
    enemies: [
      { type: 'shadow_bat', x: 840, y: 180, patrolRange: 100 },
      { type: 'slime', x: 1340, y: 308, patrolRange: 65 },
      { type: 'mini_knight', x: 2180, y: 280, patrolRange: 70 },
      { type: 'boom_bot', x: 2810, y: 286, patrolRange: 80 },
    ],
    events: [
      { id: 'sw_bait', x: 1190, y: 230, width: 140, height: 120, triggerOn: 'enter', specificEvent: 'bait_and_trap_event', anchorX: 1265, anchorY: 295 },
      { id: 'sw_rev', x: 2110, y: 210, width: 145, height: 125, triggerOn: 'jump', allowedEvents: ['reverse_trap_attack', 'fake_safety_zone'] },
      { id: 'sw_win', x: 2860, y: 200, width: 130, height: 130, triggerOn: 'near_goal', allowedEvents: ['fake_victory_event', 'unexpected_exit_door_change'], goalShiftX: 70, goalMinX: 3080, goalMaxX: 3290 },
    ],
    checkpoints: [
      { x: 1210, y: 340 },
      { x: 2115, y: 320 },
    ],
    goal: { x: 3190, y: 320 },
  }),
];

const CUSTOM_LEVELS_STORAGE_KEY = 'gotcha_hollow_custom_levels_v1';

export class LevelRepository {
  static validateLevelJson(data) {
    if (!data || typeof data !== 'object') return false;
    if (!data.name || !Array.isArray(data.platforms) || !data.spawn || !data.goal) return false;
    return true;
  }

  static loadSavedLevels() {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    try {
      const raw = window.localStorage.getItem(CUSTOM_LEVELS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((lvl) => LevelRepository.validateLevelJson(lvl)) : [];
    } catch {
      return [];
    }
  }

  static saveCustomLevel(levelJson) {
    if (!LevelRepository.validateLevelJson(levelJson)) {
      throw new Error('Invalid level JSON structure');
    }
    const normalized = buildLevelFromGrid(levelJson);
    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = LevelRepository.loadSavedLevels();
      const idx = existing.findIndex((l) => l.id === normalized.id);
      if (idx >= 0) existing[idx] = normalized;
      else existing.push(normalized);
      window.localStorage.setItem(CUSTOM_LEVELS_STORAGE_KEY, JSON.stringify(existing));
    }
    return normalized;
  }

  static exportLevelJson(levelJson) {
    return JSON.stringify(levelJson, null, 2);
  }

  static importLevelJson(jsonString) {
    const parsed = JSON.parse(jsonString);
    if (!LevelRepository.validateLevelJson(parsed)) {
      throw new Error('Missing required fields: name, platforms, spawn, or goal');
    }
    return buildLevelFromGrid(parsed);
  }

  static deleteCustomLevel(id) {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const existing = LevelRepository.loadSavedLevels().filter((l) => l.id !== id);
    window.localStorage.setItem(CUSTOM_LEVELS_STORAGE_KEY, JSON.stringify(existing));
    return existing;
  }
}
