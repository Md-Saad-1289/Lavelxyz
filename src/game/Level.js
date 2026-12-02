import { BossManager } from './BossManager.js';
import { CAMPAIGN_LEVELS } from './CampaignLevels.js';
import { CollectibleManager } from './CollectibleManager.js';
import { SpatialGrid, aabbIntersects } from './Collision.js';
import { EnemyManager } from './EnemyManager.js';
import { EnvironmentManager } from './EnvironmentManager.js';
import { ProjectilePool } from './ProjectilePool.js';
import { TrapManager } from './TrapManager.js';
import { WORLD_ENVIRONMENTS, WorldEnvironmentRenderer } from './WorldEnvironments.js';

export const LEVEL_DEFINITIONS = CAMPAIGN_LEVELS;

/**
 * Reusable Platform entity supporting solid, crumble, fake, moving, bounce, troll_move, invisible,
 * hidden_ghost (haunted), and floating (sky) types, plus ice surface friction.
 */
export class Platform {
  constructor(def) {
    this.id = def.id ?? Math.random().toString(36).slice(2);
    this.baseX = def.x;
    this.baseY = def.y;
    this.x = def.x;
    this.y = def.y;
    this.width = def.width;
    this.height = def.height;
    this.type = def.type || 'solid';
    this.surface = def.surface || 'normal';

    // Moving / floating platform parameters
    this.moveX = def.moveX ?? 0;
    this.moveY = def.moveY ?? 0;
    this.speed = def.speed ?? 1.6;
    this.bobAmplitude = def.bobAmplitude ?? 10;
    this.bobSpeed = def.bobSpeed ?? 2.2;
    this.basePhase = def.phase ?? (this.type === 'floating' ? (def.x * 0.015) % (Math.PI * 2) : 0);
    this.phase = this.basePhase;
    this.dx = 0;
    this.dy = 0;

    // Troll move parameters
    this.targetOffsetX = def.targetOffsetX ?? 0;
    this.targetOffsetY = def.targetOffsetY ?? 0;
    this.triggerZone = def.triggerZone ? { ...def.triggerZone } : null;
    this.returnDelay = def.returnDelay ?? 1.4;
    this.trollState = 'idle'; // idle | moving_out | waiting | returning | done
    this.trollTimer = 0;

    // Crumble state
    this.crumbleState = 'idle'; // idle | shaking | broken
    this.crumbleTimer = 0;

    // Bounce animation
    this.bounceCompress = 0;

    // Invisible / Hidden Ghost / Fake state
    this.revealed = this.type !== 'invisible' && this.type !== 'hidden_ghost';
    this.active = true;
    this.label = def.label ?? null;
    this._lastQueryId = 0;
  }

  reset() {
    this.x = this.baseX;
    this.y = this.baseY;
    this.dx = 0;
    this.dy = 0;
    this.phase = this.basePhase;
    this.crumbleState = 'idle';
    this.crumbleTimer = 0;
    this.trollState = 'idle';
    this.trollTimer = 0;
    this.bounceCompress = 0;
    this.revealed = this.type !== 'invisible' && this.type !== 'hidden_ghost';
    this.active = true;
  }

  isDynamic() {
    return (
      this.type === 'moving' ||
      this.type === 'crumble' ||
      this.type === 'troll_move' ||
      this.type === 'bounce' ||
      this.type === 'floating' ||
      this.type === 'hidden_ghost'
    );
  }

  isSolidNow() {
    if (!this.active) return false;
    if (this.type === 'fake') return false;
    if (this.type === 'hidden_ghost' && !this.revealed) return false;
    if (this.type === 'crumble' && this.crumbleState === 'broken') return false;
    return true;
  }

  triggerCrumble() {
    if (this.type === 'crumble' && this.crumbleState === 'idle') {
      this.crumbleState = 'shaking';
      this.crumbleTimer = 0.38;
      return true;
    }
    return false;
  }

  triggerFake() {
    if (this.type === 'fake' && this.active) {
      this.active = false;
      return true;
    }
    return false;
  }

  triggerBounce() {
    this.bounceCompress = 1;
  }

  reveal() {
    this.revealed = true;
  }

  update(dt, player) {
    this.dx = 0;
    this.dy = 0;

    if (this.bounceCompress > 0) {
      this.bounceCompress = Math.max(0, this.bounceCompress - dt * 6);
    }

    if (this.type === 'moving') {
      const prevX = this.x;
      const prevY = this.y;
      this.phase += dt * this.speed;
      const t = (1 - Math.cos(this.phase)) * 0.5;
      this.x = this.baseX + this.moveX * t;
      this.y = this.baseY + this.moveY * t;
      this.dx = this.x - prevX;
      this.dy = this.y - prevY;
    } else if (this.type === 'crumble') {
      if (this.crumbleState === 'shaking') {
        this.crumbleTimer -= dt;
        if (this.crumbleTimer <= 0) {
          this.crumbleState = 'broken';
          this.crumbleTimer = 2.3;
        }
      } else if (this.crumbleState === 'broken') {
        this.crumbleTimer -= dt;
        if (this.crumbleTimer <= 0) {
          this.crumbleState = 'idle';
        }
      }
    } else if (this.type === 'troll_move') {
      const prevX = this.x;
      const prevY = this.y;
      const targetX = this.baseX + this.targetOffsetX;
      const targetY = this.baseY + this.targetOffsetY;

      if (this.trollState === 'idle' && this.triggerZone && !player.dead) {
        if (aabbIntersects(player, this.triggerZone)) {
          this.trollState = 'moving_out';
          this.trollTimer = 0;
        }
      } else if (this.trollState === 'moving_out') {
        const step = this.speed * dt;
        this.x = approach(this.x, targetX, step);
        this.y = approach(this.y, targetY, step);
        if (this.x === targetX && this.y === targetY) {
          this.trollState = 'waiting';
          this.trollTimer = this.returnDelay;
        }
      } else if (this.trollState === 'waiting') {
        this.trollTimer -= dt;
        if (this.trollTimer <= 0) {
          this.trollState = 'returning';
        }
      } else if (this.trollState === 'returning') {
        const step = this.speed * 0.65 * dt;
        this.x = approach(this.x, this.baseX, step);
        this.y = approach(this.y, this.baseY, step);
        if (this.x === this.baseX && this.y === this.baseY) {
          this.trollState = 'done';
        }
      }

      this.dx = this.x - prevX;
      this.dy = this.y - prevY;
    } else if (this.type === 'floating') {
      const prevY = this.y;
      this.phase += dt * this.bobSpeed;
      this.y = this.baseY + Math.sin(this.phase) * this.bobAmplitude;
      this.dy = this.y - prevY;
    } else if (this.type === 'hidden_ghost') {
      if (!this.revealed && player && !player.dead) {
        const px = player.x + player.width * 0.5;
        const py = player.y + player.height * 0.5;
        const cx = this.x + this.width * 0.5;
        const cy = this.y + this.height * 0.5;
        if (Math.abs(px - cx) <= this.width * 0.5 + 150 && Math.abs(py - cy) <= 135) {
          this.revealed = true;
        }
      }
    }
  }

  render(ctx, theme) {
    if (!this.active) return;
    if (this.type === 'invisible' && !this.revealed) return;

    if (this.type === 'hidden_ghost' && !this.revealed) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.fillStyle = 'rgba(192, 132, 252, 0.12)';
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.45)';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, this.x + 1, this.y + 1, this.width - 2, this.height - 2, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (this.type === 'crumble' && this.crumbleState === 'broken') {
      // Subtle dotted ghost outline showing it will respawn
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.x + 1, this.y + 1, this.width - 2, this.height - 2);
      ctx.restore();
      return;
    }

    let drawX = this.x;
    let drawY = this.y;
    if (this.type === 'crumble' && this.crumbleState === 'shaking') {
      drawX += (Math.random() - 0.5) * 5;
      drawY += (Math.random() - 0.5) * 3;
    }

    const ink = '#1e293b';

    if (this.type === 'bounce') {
      this._renderBouncePad(ctx, drawX, drawY, ink);
      return;
    }

    if (this.type === 'floating') {
      this._renderFloatingCloud(ctx, drawX, drawY, ink);
      return;
    }

    if (this.type === 'invisible' && this.revealed) {
      ctx.save();
      drawRoundedRect(ctx, drawX, drawY, this.width, this.height, 7);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Cheeky exclamation mark
      ctx.fillStyle = ink;
      ctx.font = '700 18px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', drawX + this.width * 0.5, drawY + this.height * 0.52);
      ctx.restore();
      return;
    }

    // Standard, ice, hidden_ghost (revealed), crumble, fake, moving, or troll_move platform
    ctx.save();
    const radius = Math.min(10, this.height * 0.35);

    let bodyColor = theme.dirtColor;
    let topColor = theme.grassColor;
    if (this.surface === 'ice') {
      bodyColor = '#38bdf8';
      topColor = '#e0f2fe';
    } else if (this.type === 'hidden_ghost') {
      bodyColor = '#581c87';
      topColor = '#c084fc';
    } else if (this.type === 'moving' || this.type === 'troll_move') {
      bodyColor = '#475569';
      topColor = '#38bdf8';
    } else if (this.type === 'crumble') {
      bodyColor = '#b45309';
      topColor = '#f59e0b';
    }

    drawRoundedRect(ctx, drawX, drawY, this.width, this.height, radius);
    ctx.fillStyle = bodyColor;
    ctx.fill();

    // Top turf / cap strip
    ctx.save();
    ctx.clip();
    ctx.fillStyle = topColor;
    ctx.fillRect(drawX, drawY, this.width, Math.min(12, this.height * 0.45));

    // Subtle cartoon surface highlight
    ctx.fillStyle = this.surface === 'ice' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)';
    ctx.fillRect(drawX, drawY, this.width, 4);

    // Glossy diagonal shine streaks on ice platforms
    if (this.surface === 'ice') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 3;
      for (let ix = drawX + 12; ix < drawX + this.width - 8; ix += 32) {
        ctx.beginPath();
        ctx.moveTo(ix, drawY + 2);
        ctx.lineTo(ix - 8, drawY + Math.min(18, this.height - 2));
        ctx.stroke();
      }
    }

    // Subtle crack visual on crumble blocks
    if (this.type === 'crumble') {
      ctx.strokeStyle = 'rgba(30,41,59,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const mid = drawX + this.width * 0.5;
      ctx.moveTo(mid - 8, drawY + 2);
      ctx.lineTo(mid - 2, drawY + 11);
      ctx.lineTo(mid + 6, drawY + 19);
      ctx.stroke();
    }
    ctx.restore();

    // Outer cartoon ink border
    drawRoundedRect(ctx, drawX, drawY, this.width, this.height, radius);
    ctx.strokeStyle = this.type === 'hidden_ghost' ? '#e9d5ff' : ink;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Rivets on moving platforms
    if (this.type === 'moving' || this.type === 'troll_move') {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(drawX + 10, drawY + this.height * 0.62, 2.5, 0, Math.PI * 2);
      ctx.arc(drawX + this.width - 10, drawY + this.height * 0.62, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderFloatingCloud(ctx, x, y, ink) {
    ctx.save();
    // Golden sky-stone base
    drawRoundedRect(ctx, x + 4, y + 6, this.width - 8, this.height - 4, 8);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Fluffy cloud top deck
    drawRoundedRect(ctx, x, y, this.width, 16, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _renderBouncePad(ctx, x, y, ink) {
    ctx.save();
    const squish = this.bounceCompress * 6;
    const capY = y + squish;
    const capH = Math.max(10, this.height - squish);

    // Stem
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.fillRect(x + this.width * 0.28, capY + capH * 0.45, this.width * 0.44, this.height - squish * 0.5);
    ctx.strokeRect(x + this.width * 0.28, capY + capH * 0.45, this.width * 0.44, this.height - squish * 0.5);

    // Bouncy red/white mushroom cap
    drawRoundedRect(ctx, x, capY, this.width, capH * 0.72, 10);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.stroke();

    // Cute white spots
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + this.width * 0.25, capY + capH * 0.34, 4, 0, Math.PI * 2);
    ctx.arc(x + this.width * 0.52, capY + capH * 0.28, 4.8, 0, Math.PI * 2);
    ctx.arc(x + this.width * 0.78, capY + capH * 0.36, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Reusable Hazard entity: static spikes, pop-up troll spikes, and falling ceiling spikes.
 */
export class Hazard {
  constructor(def) {
    this.baseX = def.x;
    this.baseY = def.y;
    this.x = def.x;
    this.y = def.y;
    this.width = def.width;
    this.height = def.height;
    this.type = def.type || 'spike'; // spike | popup_spike | falling_spike
    this.triggerZone = def.triggerZone ? { ...def.triggerZone } : null;

    this.triggered = false;
    this.popProgress = this.type === 'spike' ? 1 : 0;
    this.vy = 0;
    this.active = true;
  }

  reset() {
    this.x = this.baseX;
    this.y = this.baseY;
    this.triggered = false;
    this.popProgress = this.type === 'spike' ? 1 : 0;
    this.vy = 0;
    this.active = true;
  }

  isLethal() {
    if (!this.active) return false;
    if (this.type === 'popup_spike') return this.popProgress > 0.35;
    return true;
  }

  getHurtbox() {
    const insetX = Math.min(6, this.width * 0.18);
    const insetTop = Math.min(6, this.height * 0.25);
    return {
      x: this.x + insetX,
      y: this.y + insetTop,
      width: Math.max(4, this.width - insetX * 2),
      height: Math.max(4, this.height - insetTop),
    };
  }

  update(dt, player, levelHeight, onTrigger) {
    if (!this.active) return;

    if (this.type === 'popup_spike') {
      if (!this.triggered && this.triggerZone && !player.dead) {
        if (aabbIntersects(player, this.triggerZone)) {
          this.triggered = true;
          if (onTrigger) onTrigger(this);
        }
      }
      if (this.triggered && this.popProgress < 1) {
        this.popProgress = Math.min(1, this.popProgress + dt * 9);
      }
    } else if (this.type === 'falling_spike') {
      if (!this.triggered && this.triggerZone && !player.dead) {
        if (aabbIntersects(player, this.triggerZone)) {
          this.triggered = true;
          if (onTrigger) onTrigger(this);
        }
      }
      if (this.triggered) {
        this.vy = Math.min(900, this.vy + 1900 * dt);
        this.y += this.vy * dt;
        if (this.y > levelHeight + 100) {
          this.active = false;
        }
      }
    }
  }

  render(ctx) {
    if (!this.active) return;
    const ink = '#1e293b';

    if (this.type === 'popup_spike' && this.popProgress <= 0.02) {
      // Tiny barely-noticeable seam on the floor
      ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
      ctx.fillRect(this.x + 2, this.y + this.height - 3, this.width - 4, 3);
      return;
    }

    ctx.save();
    if (this.type === 'falling_spike') {
      // Pointing downward icicle/steel spike
      ctx.beginPath();
      ctx.moveTo(this.x + 2, this.y);
      ctx.lineTo(this.x + this.width - 2, this.y);
      ctx.lineTo(this.x + this.width * 0.5, this.y + this.height);
      ctx.closePath();
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Glint line
      ctx.beginPath();
      ctx.moveTo(this.x + this.width * 0.36, this.y + 4);
      ctx.lineTo(this.x + this.width * 0.48, this.y + this.height * 0.72);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Upward cartoon spike cluster
    const count = Math.max(1, Math.round(this.width / 16));
    const toothW = this.width / count;
    const visibleH = this.height * this.popProgress;
    const baseBottom = this.y + this.height;
    const tipY = baseBottom - visibleH;

    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';

    for (let i = 0; i < count; i++) {
      const sx = this.x + i * toothW;
      ctx.beginPath();
      ctx.moveTo(sx, baseBottom);
      ctx.lineTo(sx + toothW * 0.5, tipY);
      ctx.lineTo(sx + toothW, baseBottom);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export class Checkpoint {
  constructor(x, groundY) {
    this.x = x;
    this.y = groundY - 56;
    this.width = 36;
    this.height = 56;
    this.groundY = groundY;
    this.activated = false;
    this.waveTime = 0;
  }

  reset() {
    this.activated = false;
    this.waveTime = 0;
  }

  update(dt) {
    if (this.activated) {
      this.waveTime += dt * 6;
    }
  }

  render(ctx) {
    const ink = '#1e293b';
    ctx.save();

    // Pole
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, this.x + 6, this.y, 6, this.height, 3);
    ctx.fill();
    ctx.stroke();

    // Top finial ball
    ctx.beginPath();
    ctx.arc(this.x + 9, this.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = this.activated ? '#fde047' : '#94a3b8';
    ctx.fill();
    ctx.stroke();

    // Pennant flag
    const wave = this.activated ? Math.sin(this.waveTime) * 3 : 0;
    const flagY = this.activated ? this.y + 7 : this.y + 24;
    ctx.beginPath();
    ctx.moveTo(this.x + 12, flagY);
    ctx.lineTo(this.x + 36, flagY + 9 + wave);
    ctx.lineTo(this.x + 12, flagY + 19);
    ctx.closePath();
    ctx.fillStyle = this.activated ? '#10b981' : '#94a3b8';
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}

export class GoalFlag {
  constructor(x, groundY) {
    this.baseX = x;
    this.x = x;
    this.y = groundY - 72;
    this.width = 48;
    this.height = 72;
    this.groundY = groundY;
    this.bobTime = 0;
  }

  reset() {
    this.x = this.baseX;
  }

  update(dt) {
    this.bobTime += dt * 3.5;
  }

  render(ctx, locked = false) {
    const ink = '#1e293b';
    const bob = Math.sin(this.bobTime) * 4;

    ctx.save();
    // Pedestal
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.8;
    drawRoundedRect(ctx, this.x + 4, this.groundY - 14, 40, 14, 4);
    ctx.fill();
    ctx.stroke();

    // Pole
    ctx.fillStyle = locked ? '#94a3b8' : '#fde047';
    drawRoundedRect(ctx, this.x + 20, this.y + 8, 8, this.height - 20, 4);
    ctx.fill();
    ctx.stroke();

    // Golden Crown / Star Banner (dimmed + lock ring when Boss is active)
    const cx = this.x + 24;
    const cy = this.y + 12 + bob;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 18 : 8.5;
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = locked ? '#64748b' : '#facc15';
    ctx.fill();
    ctx.stroke();

    if (locked) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }
}

export class HiddenExitFlag {
  constructor(x, groundY) {
    this.x = x;
    this.y = groundY - 64;
    this.width = 44;
    this.height = 64;
    this.groundY = groundY;
    this.pulse = 0;
  }

  update(dt) {
    this.pulse += dt * 4.5;
  }

  render(ctx) {
    const ink = '#1e293b';
    const bob = Math.sin(this.pulse) * 3.5;
    ctx.save();

    // Base pedestal
    ctx.fillStyle = '#581c87';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    drawRoundedRect(ctx, this.x + 4, this.groundY - 12, 36, 12, 4);
    ctx.fill();
    ctx.stroke();

    // Portal ring
    const cx = this.x + 22;
    const cy = this.y + 26 + bob;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 15, 22, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#c084fc';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx, cy, 8, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#22d3ee';
    ctx.fill();

    ctx.fillStyle = '#f5d0fe';
    ctx.font = '700 10px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SECRET', cx, this.y - 2 + bob);

    ctx.restore();
  }
}

export class Level {
  constructor(definition) {
    this.definition = definition;
    this.id = definition.id;
    this.name = definition.name;
    this.subtitle = definition.subtitle || '';
    this.worldId = definition.world || definition.theme || 'green_valley';
    this.baseWorldId = this.worldId;
    this.env = WORLD_ENVIRONMENTS[this.worldId] || WORLD_ENVIRONMENTS.green_valley;
    this.themeName = this.worldId;
    this.theme = this.env;
    this.width = definition.width;
    this.height = definition.height;
    this.defaultSpawn = { ...definition.spawn };
    this.activeSpawn = { ...definition.spawn };

    this.envRenderer = new WorldEnvironmentRenderer();
    this.platforms = (definition.platforms || []).map((p, i) => new Platform({ ...p, id: `p_${i}` }));
    this.basePlatformsCount = this.platforms.length;
    this.hazards = (definition.hazards || []).map((h) => new Hazard(h));
    this.trapManager = new TrapManager(definition.traps || []);
    this.envManager = new EnvironmentManager(definition.envHazards || [], definition.windZones || []);
    this.projectilePool = new ProjectilePool(48);
    this.enemyManager = new EnemyManager(definition.enemies || []);
    this.bossManager = new BossManager(definition.bosses || []);
    this.collectibles = new CollectibleManager(definition.collectibles || []);
    this.events = definition.events || [];
    this.checkpoints = (definition.checkpoints || []).map((c) => new Checkpoint(c.x, c.y));
    this.goal = new GoalFlag(definition.goal.x, definition.goal.y);
    this.hiddenExit = definition.hiddenExit
      ? new HiddenExitFlag(definition.hiddenExit.x, definition.hiddenExit.y)
      : null;
    this.signs = (definition.signs || []).map((s) => ({ ...s }));
    this.props = (definition.props || []).map((p) => ({ ...p }));

    // Separate static spatial grid and dynamic platform list for fast O(1) collision queries
    this.staticGrid = new SpatialGrid(128);
    this.dynamicPlatforms = [];
    this._queryResults = [];

    this._partitionPlatforms();
  }

  setWorldTransform(targetWorldId) {
    const nextEnv = WORLD_ENVIRONMENTS[targetWorldId];
    if (!nextEnv) return;
    this.worldId = targetWorldId;
    this.env = nextEnv;
    this.themeName = targetWorldId;
    this.theme = nextEnv;
  }

  spawnSurprisePlatform(def) {
    const plat = new Platform({ ...def, id: `dyn_p_${this.platforms.length}` });
    this.platforms.push(plat);
    if (plat.isDynamic()) {
      this.dynamicPlatforms.push(plat);
    } else {
      this.staticGrid.insert(plat);
    }
    return plat;
  }

  _partitionPlatforms() {
    this.staticGrid.clear();
    this.dynamicPlatforms.length = 0;

    for (let i = 0; i < this.platforms.length; i++) {
      const p = this.platforms[i];
      if (p.isDynamic()) {
        this.dynamicPlatforms.push(p);
      } else {
        this.staticGrid.insert(p);
      }
    }
  }

  queryNearbyPlatforms(x, y, width, height) {
    const statics = this.staticGrid.query(x - 8, y - 8, width + 16, height + 16);
    const out = this._queryResults;
    out.length = 0;
    for (let i = 0; i < statics.length; i++) {
      out.push(statics[i]);
    }
    for (let i = 0; i < this.dynamicPlatforms.length; i++) {
      out.push(this.dynamicPlatforms[i]);
    }
    this.trapManager.getNearbySolidColliders(x, y, width, height, out);
    return out;
  }

  /**
   * Resets traps/platforms on respawn while preserving active checkpoint progress.
   */
  resetTrapsForRespawn() {
    if (this.worldId !== this.baseWorldId) {
      this.worldId = this.baseWorldId;
      this.env = WORLD_ENVIRONMENTS[this.baseWorldId] || WORLD_ENVIRONMENTS.green_valley;
      this.themeName = this.worldId;
      this.theme = this.env;
    }
    if (this.platforms.length > this.basePlatformsCount) {
      this.platforms.length = this.basePlatformsCount;
      this._partitionPlatforms();
    }
    for (let i = 0; i < this.platforms.length; i++) {
      this.platforms[i].reset();
    }
    for (let i = 0; i < this.hazards.length; i++) {
      this.hazards[i].reset();
    }
    this.trapManager.reset();
    this.envManager.reset();
    this.projectilePool.clear();
    this.enemyManager.reset();
    this.bossManager.reset();
    this.goal.reset();
  }

  /**
   * Full level reset (restarts from start spawn and clears checkpoints).
   */
  resetFull() {
    this.activeSpawn = { ...this.defaultSpawn };
    this.resetTrapsForRespawn();
    this.collectibles.resetFull();
    for (let i = 0; i < this.checkpoints.length; i++) {
      this.checkpoints[i].reset();
    }
  }

  isGoalLocked() {
    return this.bossManager.hasPendingBoss();
  }

  update(dt, player, callbacks = {}, playerJustJumped = false, camera = null) {
    for (let i = 0; i < this.dynamicPlatforms.length; i++) {
      const p = this.dynamicPlatforms[i];
      const prevState = p.trollState;
      const prevCrumble = p.crumbleState;
      p.update(dt, player);
      if (p.type === 'troll_move' && prevState === 'idle' && p.trollState === 'moving_out') {
        if (callbacks.onTrollMove) callbacks.onTrollMove(p);
      }
      if (p.type === 'crumble' && prevCrumble === 'shaking' && p.crumbleState === 'broken') {
        if (callbacks.onPlatformBreak) callbacks.onPlatformBreak(p);
      }
    }

    for (let i = 0; i < this.hazards.length; i++) {
      this.hazards[i].update(dt, player, this.height, callbacks.onHazardTrigger);
    }

    this.envManager.update(dt, player, callbacks);
    this.trapManager.update(dt, player, this, playerJustJumped, callbacks);

    // Update projectiles, enemies & bosses
    this.projectilePool.update(dt, this, callbacks.onProjectileExpire);
    const attackBox = player.getAttackHitbox();
    if (attackBox) {
      const deflected = this.projectilePool.deflectWithAttack(attackBox, player.facing);
      if (deflected > 0 && callbacks.onProjectileDeflect) {
        callbacks.onProjectileDeflect(deflected);
      }
    }

    this.enemyManager.update(dt, player, this, this.projectilePool, camera, callbacks);
    this.bossManager.update(dt, player, this.projectilePool, callbacks);

    const hitProj = this.projectilePool.checkPlayerHit(player);
    if (hitProj && callbacks.onPlayerDamaged) {
      callbacks.onPlayerDamaged(hitProj.damage, Math.sign(hitProj.vx) || -player.facing, 'ZAP!');
    }

    this.checkpoints.forEach((cp, idx) => {
      cp.update(dt);
      if (!cp.activated && !player.dead && aabbIntersects(player, cp)) {
        cp.activated = true;
        this.activeSpawn = {
          x: cp.x + 2,
          y: cp.groundY - player.height - 2,
        };
        if (callbacks.onCheckpoint) callbacks.onCheckpoint(cp, idx);
      }
    });

    this.collectibles.update(dt, player, callbacks);
    this.goal.update(dt);
    if (this.hiddenExit) this.hiddenExit.update(dt);
  }

  renderBackground(ctx, camera) {
    this.envRenderer.renderBackground(ctx, camera, this.env);
  }

  renderWorld(ctx, camera) {
    // World-specific ambient props (culled)
    for (let i = 0; i < this.props.length; i++) {
      const prop = this.props[i];
      if (!camera.isVisible(prop.x - 30, prop.y - 60, 60, 70)) continue;
      this.envRenderer.renderProp(ctx, prop, this.env);
    }

    // Signposts (culled)
    for (let i = 0; i < this.signs.length; i++) {
      const s = this.signs[i];
      if (!camera.isVisible(s.x - 40, s.y - 60, 120, 70)) continue;
      this._renderSign(ctx, s.x, s.y, s.text);
    }

    // Checkpoints (culled)
    for (let i = 0; i < this.checkpoints.length; i++) {
      const cp = this.checkpoints[i];
      if (camera.isVisible(cp.x, cp.y, cp.width, cp.height)) {
        cp.render(ctx);
      }
    }

    // Goal Flag & Optional Hidden Exit (culled)
    if (camera.isVisible(this.goal.x - 20, this.goal.y - 20, this.goal.width + 40, this.goal.height + 40)) {
      this.goal.render(ctx, this.isGoalLocked());
    }
    if (
      this.hiddenExit &&
      camera.isVisible(this.hiddenExit.x - 20, this.hiddenExit.y - 20, this.hiddenExit.width + 40, this.hiddenExit.height + 40)
    ) {
      this.hiddenExit.render(ctx);
    }

    // Platforms (culled)
    for (let i = 0; i < this.platforms.length; i++) {
      const p = this.platforms[i];
      if (camera.isVisible(p.x, p.y, p.width, p.height)) {
        p.render(ctx, this.theme);
      }
    }

    // Hazards (culled)
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      if (camera.isVisible(h.x, h.y, h.width, h.height)) {
        h.render(ctx);
      }
    }

    // World Environmental Hazards & Wind Zones (culled)
    this.envManager.render(ctx, camera);

    // Advanced Troll Trap System (culled + pooled falling objects)
    this.trapManager.render(ctx, camera, this.theme);

    // Enemies, Bosses, Collectibles, & Pooled Projectiles (culled)
    this.collectibles.render(ctx, camera);
    this.enemyManager.render(ctx, camera);
    this.bossManager.render(ctx, camera);
    this.projectilePool.render(ctx, camera);
  }

  _renderSign(ctx, x, groundY, text) {
    const ink = '#1e293b';
    ctx.save();
    // Wooden post
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.fillRect(x - 4, groundY - 38, 8, 38);
    ctx.strokeRect(x - 4, groundY - 38, 8, 38);

    // Sign board
    drawRoundedRect(ctx, x - 38, groundY - 62, 76, 26, 6);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '700 12px Plus Jakarta Sans, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, groundY - 49);
    ctx.restore();
  }
}

function approach(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
