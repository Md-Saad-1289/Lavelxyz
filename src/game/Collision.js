/**
 * Spatial Hash Grid + Axis-Separated AABB Collision System.
 * Uses query stamps to avoid per-frame array/Set allocations.
 */
export class SpatialGrid {
  constructor(cellSize = 128) {
    this.cellSize = cellSize;
    this.cells = new Map();
    this._queryId = 0;
    this._resultBuffer = [];
  }

  clear() {
    this.cells.clear();
  }

  insert(item) {
    const cs = this.cellSize;
    const minCx = Math.floor(item.x / cs);
    const maxCx = Math.floor((item.x + item.width) / cs);
    const minCy = Math.floor(item.y / cs);
    const maxCy = Math.floor((item.y + item.height) / cs);

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = `${cx},${cy}`;
        let bucket = this.cells.get(key);
        if (!bucket) {
          bucket = [];
          this.cells.set(key, bucket);
        }
        bucket.push(item);
      }
    }
  }

  query(x, y, width, height) {
    const cs = this.cellSize;
    const minCx = Math.floor(x / cs);
    const maxCx = Math.floor((x + width) / cs);
    const minCy = Math.floor(y / cs);
    const maxCy = Math.floor((y + height) / cs);

    this._queryId++;
    const qid = this._queryId;
    const out = this._resultBuffer;
    out.length = 0;

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.cells.get(`${cx},${cy}`);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          if (item._lastQueryId !== qid) {
            item._lastQueryId = qid;
            out.push(item);
          }
        }
      }
    }
    return out;
  }
}

export function aabbIntersects(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export class CollisionSystem {
  /**
   * Resolves horizontal movement against active solid platforms.
   */
  resolveHorizontal(player, platforms, prevX, onTouchFake) {
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p.active) continue;

      if (p.type === 'fake' || p.type === 'fake_platform') {
        if (aabbIntersects(player, p) && onTouchFake) {
          onTouchFake(p);
        }
        continue;
      }

      if (p.type === 'invisible' && !p.revealed) {
        continue;
      }

      if (!p.isSolidNow()) continue;
      if (!aabbIntersects(player, p)) continue;

      if (p.dx) {
        if (p.dx > 0 && player.x + player.width * 0.5 >= p.x + p.width * 0.5) {
          player.x = p.x + p.width;
          player.vx = Math.max(0, player.vx);
          continue;
        } else if (p.dx < 0 && player.x + player.width * 0.5 <= p.x + p.width * 0.5) {
          player.x = p.x - player.width;
          player.vx = Math.min(0, player.vx);
          continue;
        }
      }

      const deltaX = player.x - prevX;
      if (player.vx > 0 || deltaX > 0 || prevX + player.width <= p.x + 2) {
        player.x = p.x - player.width;
        player.vx = 0;
      } else if (player.vx < 0 || deltaX < 0 || prevX >= p.x + p.width - 2) {
        player.x = p.x + p.width;
        player.vx = 0;
      }
    }
  }

  /**
   * Resolves vertical movement, sets accurate ground state, and triggers head-bonks / landings / bounces.
   */
  resolveVertical(player, platforms, prevY, callbacks) {
    const wasOnGround = player.onGround;
    player.onGround = false;
    player.standingPlatform = null;

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p.active) continue;

      if (p.type === 'fake' || p.type === 'fake_platform') {
        if (aabbIntersects(player, p) && callbacks.onTouchFake) {
          callbacks.onTouchFake(p);
        }
        continue;
      }

      // Hidden troll blocks only trigger when jumping upward into their underside
      if (p.type === 'invisible' && !p.revealed) {
        if (player.vy < 0 && prevY >= p.y + p.height - 4 && aabbIntersects(player, p)) {
          p.reveal();
          player.y = p.y + p.height;
          player.vy = 40;
          if (callbacks.onHeadBonk) {
            callbacks.onHeadBonk(p);
          }
        }
        continue;
      }

      if (!p.isSolidNow()) continue;
      if (!aabbIntersects(player, p)) continue;

      if (player.vy >= 0) {
        // Landing on top of platform
        player.y = p.y - player.height;
        const impactVy = player.vy;
        player.vy = 0;
        player.onGround = true;
        player.standingPlatform = p;
        if (p.onPlayerStand) {
          p.onPlayerStand();
        }

        if (p.type === 'bounce') {
          if (callbacks.onBounce) {
            callbacks.onBounce(p);
          }
        } else {
          if (!wasOnGround && impactVy > 140 && callbacks.onLand) {
            callbacks.onLand(impactVy, p);
          }
          if (p.type === 'crumble' && callbacks.onStepCrumble) {
            callbacks.onStepCrumble(p);
          }
        }
      } else if (player.vy < 0) {
        // Hitting ceiling / underside of platform
        player.y = p.y + p.height;
        player.vy = 0;
        if (callbacks.onHeadBonk) {
          callbacks.onHeadBonk(p);
        }
      }
    }
  }

  /**
   * Checks overlap between player and a hazard's slightly inset hurtbox for fair cartoon feel.
   */
  checkHazardOverlap(player, hazard) {
    if (!hazard.active || !hazard.isLethal()) return false;
    const hb = hazard.getHurtbox();
    // Slight player hurtbox inset (2px) so grazing outlines never feels unfair
    return (
      player.x + 2 < hb.x + hb.width &&
      player.x + player.width - 2 > hb.x &&
      player.y + 3 < hb.y + hb.height &&
      player.y + player.height - 1 > hb.y
    );
  }
}
