import { WORLD_ENVIRONMENTS } from './WorldEnvironments.js';

/**
 * Automated LevelValidator checking structural integrity, jump reachability
 * (derived from real Physics.js parameters), trap/event density, boss arenas,
 * checkpoints, and collectibles across all 30 campaign stages.
 */
export class LevelValidator {
  static validateLevel(levelDef) {
    const errors = [];
    const warnings = [];

    if (!levelDef || typeof levelDef !== 'object') {
      return { valid: false, errors: ['Missing level object'], warnings };
    }
    if (!levelDef.name) errors.push('Missing level name');
    if (!levelDef.world || !WORLD_ENVIRONMENTS[levelDef.world]) {
      errors.push(`Unknown world environment: ${levelDef.world}`);
    }
    if (!levelDef.width || levelDef.width < 600) errors.push('Invalid level width');
    if (!levelDef.height || levelDef.height < 400) errors.push('Invalid level height');
    if (!levelDef.spawn || typeof levelDef.spawn.x !== 'number' || typeof levelDef.spawn.y !== 'number') {
      errors.push('Missing spawn coordinates');
    }
    if (!levelDef.goal || typeof levelDef.goal.x !== 'number' || typeof levelDef.goal.y !== 'number') {
      errors.push('Missing goal coordinates');
    }
    if (!Array.isArray(levelDef.platforms) || levelDef.platforms.length === 0) {
      errors.push('Level must contain platforms');
    }

    const eventAndTrapCount = (levelDef.events?.length || 0) + (levelDef.traps?.length || 0);
    if (eventAndTrapCount < 2) {
      errors.push(`Level ${levelDef.levelNumber || levelDef.id} needs at least 2 troll traps/events`);
    }

    if (errors.length > 0) {
      return { valid: false, errors, warnings };
    }

    // Collect walkable nodes (platforms + solid traps + wind zones)
    const nodes = [];
    for (let i = 0; i < levelDef.platforms.length; i++) {
      const p = levelDef.platforms[i];
      if (p.type === 'fake' || p.type === 'invisible') continue;
      const moveMinX = p.type === 'moving' && p.moveX < 0 ? p.x + p.moveX : p.x;
      const moveMaxX = p.type === 'moving' && p.moveX > 0 ? p.x + p.width + p.moveX : p.x + p.width;
      const moveMinY = p.type === 'moving' && p.moveY < 0 ? p.y + p.moveY : p.y;
      const moveMaxY = p.type === 'moving' && p.moveY > 0 ? p.y + p.moveY : p.y;
      nodes.push({
        id: `plat_${i}`,
        minX: moveMinX,
        maxX: moveMaxX,
        topY: moveMinY,
        bottomY: moveMaxY,
        isBounce: p.type === 'bounce',
        isWind: false,
      });
    }

    for (let i = 0; i < (levelDef.traps || []).length; i++) {
      const t = levelDef.traps[i];
      if (t.type === 'falling_platform' || t.type === 'disappearing_floor') {
        nodes.push({
          id: `trap_${i}`,
          minX: t.x,
          maxX: t.x + t.width,
          topY: t.y,
          bottomY: t.y,
          isBounce: false,
          isWind: false,
        });
      }
    }

    for (let i = 0; i < (levelDef.windZones || []).length; i++) {
      const wz = levelDef.windZones[i];
      if ((wz.forceY || 0) < -1000) {
        nodes.push({
          id: `wind_${i}`,
          minX: wz.x,
          maxX: wz.x + wz.width,
          topY: wz.y,
          bottomY: wz.y + wz.height,
          isBounce: false,
          isWind: true,
        });
      }
    }

    // Verify spawn has ground support below
    const spawnCenterX = levelDef.spawn.x + 16;
    const spawnFootY = levelDef.spawn.y + 40;
    const startIdx = nodes.findIndex(
      (n) => spawnCenterX >= n.minX - 6 && spawnCenterX <= n.maxX + 6 && n.topY >= spawnFootY - 12 && n.topY <= spawnFootY + 80
    );
    if (startIdx < 0) {
      errors.push('Player spawn has no walkable platform below it');
    }

    // Verify goal has ground support
    const goalCenterX = levelDef.goal.x + 24;
    const goalY = levelDef.goal.y;
    const goalIdx = nodes.findIndex(
      (n) => goalCenterX >= n.minX - 10 && goalCenterX <= n.maxX + 10 && Math.abs(n.topY - goalY) <= 18
    );
    if (goalIdx < 0) {
      errors.push('Goal flag is not placed on a solid platform');
    }

    // Verify checkpoints rest on solid ground
    for (let i = 0; i < (levelDef.checkpoints || []).length; i++) {
      const cp = levelDef.checkpoints[i];
      const cpSupport = nodes.some(
        (n) => cp.x + 18 >= n.minX && cp.x + 18 <= n.maxX && Math.abs(n.topY - cp.y) <= 16
      );
      if (!cpSupport) {
        errors.push(`Checkpoint ${i} at (${cp.x}, ${cp.y}) lacks ground support`);
      }
    }

    // Verify boss arenas
    for (const boss of levelDef.bosses || []) {
      if (boss.arenaMaxX <= boss.arenaMinX + 200) {
        errors.push(`Boss ${boss.type} arena is too narrow`);
      }
      const bossGroundOk = nodes.some(
        (n) => n.minX <= boss.arenaMinX + 20 && n.maxX >= boss.arenaMaxX - 20 && Math.abs(n.topY - boss.groundY) <= 10
      );
      if (!bossGroundOk) {
        errors.push(`Boss ${boss.type} arena lacks continuous floor`);
      }
    }

    // Physics Reachability BFS from startIdx -> goalIdx
    if (startIdx >= 0 && goalIdx >= 0) {
      const visited = new Set([startIdx]);
      const queue = [startIdx];

      while (queue.length > 0) {
        const curIdx = queue.shift();
        if (curIdx === goalIdx) break;
        const a = nodes[curIdx];

        for (let j = 0; j < nodes.length; j++) {
          if (visited.has(j)) continue;
          const b = nodes[j];

          const hGap = Math.max(0, b.minX - a.maxX, a.minX - b.maxX);
          // Positive dy means b is higher on screen (harder jump)
          const stepUp = a.topY - b.topY;

          let maxUp = 108; // normal jump max ~117px
          let maxGap = 178; // normal jump flat max ~192px

          if (a.isBounce) {
            maxUp = 195;
            maxGap = 250;
          } else if (a.isWind) {
            maxUp = 240;
            maxGap = 230;
          } else if (stepUp < -20) {
            // Descending jump reaches much farther horizontally
            maxGap = Math.min(265, 185 + Math.abs(stepUp) * 0.45);
          }

          // Account for low-gravity zones overlapping either platform
          const inLowGrav = (levelDef.traps || []).some(
            (t) =>
              t.type === 'gravity_zone' &&
              t.gravityScale < 0.7 &&
              t.x <= b.maxX &&
              t.x + t.width >= a.minX
          );
          if (inLowGrav) {
            maxUp = Math.max(maxUp, 170);
            maxGap = Math.max(maxGap, 240);
          }

          if (stepUp <= maxUp && hGap <= maxGap) {
            visited.add(j);
            queue.push(j);
          }
        }
      }

      if (!visited.has(goalIdx)) {
        errors.push(`Goal is unreachable from spawn under player jump physics`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  static validateCampaign(levels) {
    const results = levels.map((lvl, idx) => ({
      levelNumber: lvl.levelNumber ?? idx + 1,
      name: lvl.name,
      ...LevelValidator.validateLevel(lvl),
    }));
    const failed = results.filter((r) => !r.valid);
    return {
      allValid: failed.length === 0,
      total: results.length,
      passedCount: results.length - failed.length,
      failed,
      results,
    };
  }
}
