import { SpatialGrid, aabbIntersects } from './Collision.js';

/**
 * Object Pool for falling objects (anvils, boulders, spiked balls, icicles).
 * Zero per-frame object allocations during gameplay.
 */
export class FallingObjectPool {
  constructor(capacity = 32) {
    this.items = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      width: 34,
      height: 34,
      vx: 0,
      vy: 0,
      gravity: 1650,
      maxSpeed: 880,
      variant: 'boulder', // 'boulder' | 'anvil' | 'spiked_ball' | 'icicle'
      rotation: 0,
      vRot: 0,
      shadowY: null,
      _lastQueryId: 0,
    }));
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
  }

  acquire(cfg) {
    for (let i = 0; i < this.items.length; i++) {
      const obj = this.items[i];
      if (!obj.active) {
        obj.active = true;
        obj.x = cfg.x;
        obj.y = cfg.y;
        obj.width = cfg.width ?? 34;
        obj.height = cfg.height ?? 34;
        obj.vx = cfg.vx ?? 0;
        obj.vy = cfg.vy ?? 0;
        obj.gravity = cfg.gravity ?? 1650;
        obj.maxSpeed = cfg.maxSpeed ?? 880;
        obj.variant = cfg.variant ?? 'boulder';
        obj.rotation = 0;
        obj.vRot = cfg.vRot ?? (cfg.variant === 'boulder' || cfg.variant === 'spiked_ball' ? 3.8 : 0);
        obj.shadowY = cfg.shadowY ?? null;
        return obj;
      }
    }
    return null;
  }

  update(dt, level, onImpact) {
    for (let i = 0; i < this.items.length; i++) {
      const obj = this.items[i];
      if (!obj.active) continue;

      obj.vy = Math.min(obj.maxSpeed, obj.vy + obj.gravity * dt);
      obj.x += obj.vx * dt;
      obj.y += obj.vy * dt;
      obj.rotation += obj.vRot * dt;

      // Update ground shadow height below object
      obj.shadowY = findGroundYBelow(level, obj.x + obj.width * 0.5, obj.y + obj.height);

      // Check solid platform impact
      const nearby = level.staticGrid.query(obj.x, obj.y, obj.width, obj.height);
      let hit = false;
      for (let j = 0; j < nearby.length; j++) {
        const p = nearby[j];
        if (!p.active || !p.isSolidNow()) continue;
        if (p.type === 'invisible' && !p.revealed) continue;
        if (aabbIntersects(obj, p)) {
          hit = true;
          break;
        }
      }

      if (hit || obj.y > level.height + 80) {
        if (hit && onImpact) {
          onImpact(obj);
        }
        obj.active = false;
      }
    }
  }

  checkPlayerHit(player) {
    if (player.dead) return false;
    for (let i = 0; i < this.items.length; i++) {
      const obj = this.items[i];
      if (!obj.active) continue;
      // Forgiving cartoon hurtbox inset
      const insetX = obj.width * 0.16;
      const insetY = obj.height * 0.14;
      if (
        player.x + 2 < obj.x + obj.width - insetX &&
        player.x + player.width - 2 > obj.x + insetX &&
        player.y + 3 < obj.y + obj.height - insetY &&
        player.y + player.height - 1 > obj.y + insetY
      ) {
        return true;
      }
    }
    return false;
  }

  render(ctx, camera) {
    const ink = '#1e293b';
    for (let i = 0; i < this.items.length; i++) {
      const obj = this.items[i];
      if (!obj.active) continue;
      if (!camera.isVisible(obj.x - 12, obj.y - 12, obj.width + 24, obj.height + 24)) continue;

      // Ground drop shadow indicator
      if (obj.shadowY !== null && obj.shadowY >= obj.y + obj.height) {
        const dist = obj.shadowY - (obj.y + obj.height);
        if (dist < 380) {
          const factor = Math.max(0.25, 1 - dist / 380);
          ctx.save();
          ctx.fillStyle = `rgba(15, 23, 42, ${(0.38 * factor).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(
            obj.x + obj.width * 0.5,
            obj.shadowY - 1,
            obj.width * 0.45 * factor,
            4.5 * factor,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.restore();
        }
      }

      const cx = obj.x + obj.width * 0.5;
      const cy = obj.y + obj.height * 0.5;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(obj.rotation);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';

      if (obj.variant === 'anvil') {
        const hw = obj.width * 0.5;
        const hh = obj.height * 0.5;
        ctx.beginPath();
        ctx.moveTo(-hw, -hh + 3);
        ctx.lineTo(hw, -hh + 3);
        ctx.lineTo(hw * 0.72, -hh + 13);
        ctx.lineTo(hw * 0.45, hh - 8);
        ctx.lineTo(hw * 0.85, hh);
        ctx.lineTo(-hw * 0.85, hh);
        ctx.lineTo(-hw * 0.45, hh - 8);
        ctx.lineTo(-hw * 0.72, -hh + 13);
        ctx.closePath();
        ctx.fillStyle = '#475569';
        ctx.fill();
        ctx.stroke();

        // Top highlight
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-hw + 4, -hh + 5, obj.width - 8, 4);
      } else if (obj.variant === 'spiked_ball') {
        const r = obj.width * 0.38;
        ctx.fillStyle = '#334155';
        for (let s = 0; s < 8; s++) {
          const ang = (s * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang - 0.22) * r * 0.85, Math.sin(ang - 0.22) * r * 0.85);
          ctx.lineTo(Math.cos(ang) * (r + 7), Math.sin(ang) * (r + 7));
          ctx.lineTo(Math.cos(ang + 0.22) * r * 0.85, Math.sin(ang + 0.22) * r * 0.85);
          ctx.closePath();
          ctx.fillStyle = '#f43f5e';
          ctx.fill();
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = '#475569';
        ctx.fill();
        ctx.stroke();
      } else if (obj.variant === 'icicle') {
        const hw = obj.width * 0.46;
        const hh = obj.height * 0.5;
        ctx.beginPath();
        ctx.moveTo(-hw, -hh);
        ctx.lineTo(hw, -hh);
        ctx.lineTo(0, hh);
        ctx.closePath();
        ctx.fillStyle = '#bae6fd';
        ctx.fill();
        ctx.stroke();
      } else {
        // Cartoon Boulder
        const r = obj.width * 0.46;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = '#78716c';
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a8a29e';
        ctx.beginPath();
        ctx.arc(-r * 0.28, -r * 0.28, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }
}

/**
 * Base class providing unified trigger detection, activation delay, and warning states.
 */
class BaseTrap {
  constructor(def) {
    this.id = def.id ?? Math.random().toString(36).slice(2);
    this.type = def.type;
    this.baseX = def.x;
    this.baseY = def.y;
    this.x = def.x;
    this.y = def.y;
    this.width = def.width ?? 36;
    this.height = def.height ?? 24;

    // Trigger configuration
    this.triggerType = def.triggerType ?? 'proximity'; // proximity | collision | after_pass | on_jump | cyclic | always
    this.triggerZone = def.triggerZone ? { ...def.triggerZone } : null;
    this.triggerRadius = def.triggerRadius ?? 110;
    this.passOffset = def.passOffset ?? 26;
    this.delay = def.delay ?? 0;

    // Runtime state
    this.state = 'idle'; // idle | warning | active | expired
    this.stateTimer = 0;
    this.active = true;
    this.dx = 0;
    this.dy = 0;

    // Internal pass-tracking flags for 'after_pass'
    this._approachedSide = 0; // -1 left, 1 right
    this._stoodOnThisStep = false;
    this._lastQueryId = 0;
  }

  reset() {
    this.x = this.baseX;
    this.y = this.baseY;
    this.state = 'idle';
    this.stateTimer = 0;
    this.active = true;
    this.dx = 0;
    this.dy = 0;
    this._approachedSide = 0;
    this._stoodOnThisStep = false;
  }

  isSolidNow() {
    return false;
  }

  isLethal() {
    return false;
  }

  isDynamic() {
    return false;
  }

  onPlayerStand() {
    this._stoodOnThisStep = true;
  }

  onPlayerTouch() {
    this._stoodOnThisStep = true;
  }

  _isPlayerInTriggerArea(player) {
    if (this.triggerZone) {
      return aabbIntersects(player, this.triggerZone);
    }
    const px = player.x + player.width * 0.5;
    const py = player.y + player.height * 0.5;
    const tx = this.baseX + this.width * 0.5;
    const ty = this.baseY + this.height * 0.5;
    const dx = px - tx;
    const dy = py - ty;
    return dx * dx + dy * dy <= this.triggerRadius * this.triggerRadius;
  }

  _evaluateTrigger(player, playerJustJumped) {
    if (this.state !== 'idle' || player.dead) return false;

    if (this.triggerType === 'always') {
      return true;
    }

    if (this.triggerType === 'collision') {
      const hit = this._stoodOnThisStep || aabbIntersects(player, this);
      this._stoodOnThisStep = false;
      return hit;
    }

    if (this.triggerType === 'proximity') {
      return this._isPlayerInTriggerArea(player);
    }

    if (this.triggerType === 'on_jump') {
      return Boolean(playerJustJumped) && this._isPlayerInTriggerArea(player);
    }

    if (this.triggerType === 'after_pass') {
      const playerCenterX = player.x + player.width * 0.5;
      const trapLeft = this.baseX;
      const trapRight = this.baseX + this.width;
      const verticalReach = Math.abs(player.y + player.height * 0.5 - (this.baseY + this.height * 0.5)) < 150;

      if (this._approachedSide === 0 && verticalReach) {
        if (playerCenterX < trapLeft && trapLeft - playerCenterX < 180) {
          this._approachedSide = -1;
        } else if (playerCenterX > trapRight && playerCenterX - trapRight < 180) {
          this._approachedSide = 1;
        }
      } else if (this._approachedSide === -1) {
        if (player.x > trapRight + this.passOffset && verticalReach) {
          return true;
        }
      } else if (this._approachedSide === 1) {
        if (player.x + player.width < trapLeft - this.passOffset && verticalReach) {
          return true;
        }
      }
      return false;
    }

    return false;
  }

  _beginTrigger(context) {
    if (this.delay > 0) {
      this.state = 'warning';
      this.stateTimer = this.delay;
      if (context.onTrapWarning) context.onTrapWarning(this);
    } else {
      this.state = 'active';
      this.stateTimer = 0;
      this.onActivate(context);
    }
  }

  onActivate(_context) {}

  update(dt, context) {
    this.dx = 0;
    this.dy = 0;

    if (this.state === 'idle') {
      if (this._evaluateTrigger(context.player, context.playerJustJumped)) {
        this._beginTrigger(context);
      }
    } else if (this.state === 'warning') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'active';
        this.stateTimer = 0;
        this.onActivate(context);
      }
    }
    this._stoodOnThisStep = false;
  }
}

/**
 * 1. Hidden Spikes: floor seam -> warning pulse -> springs upward.
 */
class HiddenSpikeTrap extends BaseTrap {
  constructor(def) {
    super(def);
    this.delay = def.delay ?? 0.14;
    this.popProgress = 0;
    this.retractAfter = def.retractAfter ?? 0;
    this.activeElapsed = 0;
  }

  reset() {
    super.reset();
    this.popProgress = 0;
    this.activeElapsed = 0;
  }

  isLethal() {
    return this.active && this.popProgress > 0.35;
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

  onActivate(context) {
    if (context.onTrapActivate) {
      context.onTrapActivate(this, 'GOTCHA!', '#fda4af');
    }
  }

  update(dt, context) {
    super.update(dt, context);

    if (this.state === 'active') {
      this.popProgress = Math.min(1, this.popProgress + dt * 11);
      if (this.retractAfter > 0) {
        this.activeElapsed += dt;
        if (this.activeElapsed >= this.retractAfter) {
          this.state = 'retracting';
        }
      }
    } else if (this.state === 'retracting') {
      this.popProgress = Math.max(0, this.popProgress - dt * 5);
      if (this.popProgress === 0) {
        this.state = 'idle';
        this.activeElapsed = 0;
      }
    }
  }

  render(ctx) {
    if (!this.active) return;
    const ink = '#1e293b';

    if (this.state === 'idle') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(this.x + 2, this.y + this.height - 3, this.width - 4, 3);
      return;
    }

    if (this.state === 'warning') {
      const jitterX = (Math.random() - 0.5) * 4;
      ctx.save();
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(this.x + 2 + jitterX, this.y + this.height - 5, this.width - 4, 5);
      ctx.restore();
      return;
    }

    const count = Math.max(1, Math.round(this.width / 16));
    const toothW = this.width / count;
    const visibleH = this.height * this.popProgress;
    const baseBottom = this.y + this.height;
    const tipY = baseBottom - visibleH;

    ctx.save();
    // Subtle spike shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.fillRect(this.x + 2, baseBottom - 2, this.width - 4, 3);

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

/**
 * 2. Falling Platforms: warning tremble -> falls downward with delta-time gravity.
 */
class FallingPlatformTrap extends BaseTrap {
  constructor(def) {
    super(def);
    this.triggerType = def.triggerType ?? 'collision';
    this.delay = def.delay ?? 0.34;
    this.respawnDelay = def.respawnDelay ?? 2.6;
    this.vy = 0;
    this.respawnTimer = 0;
  }

  reset() {
    super.reset();
    this.vy = 0;
    this.respawnTimer = 0;
  }

  isSolidNow() {
    return this.active && (this.state === 'idle' || this.state === 'warning' || (this.state === 'active' && this.vy < 420));
  }

  isDynamic() {
    return true;
  }

  onActivate(context) {
    if (context.onPlatformCollapse) {
      context.onPlatformCollapse(this);
    }
  }

  update(dt, context) {
    const prevY = this.y;
    super.update(dt, context);

    if (this.state === 'active') {
      this.vy = Math.min(820, this.vy + 1500 * dt);
      this.y += this.vy * dt;
      this.dy = this.y - prevY;

      if (this.y > context.levelHeight + 70) {
        this.state = 'expired';
        this.active = false;
        this.respawnTimer = this.respawnDelay;
      }
    } else if (this.state === 'expired' && this.respawnDelay > 0) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.reset();
      }
    }
  }

  render(ctx, theme) {
    if (!this.active) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.baseX + 1, this.baseY + 1, this.width - 2, this.height - 2);
      ctx.restore();
      return;
    }

    let drawX = this.x;
    let drawY = this.y;
    if (this.state === 'warning') {
      drawX += (Math.random() - 0.5) * 6;
      drawY += (Math.random() - 0.5) * 3;
    }

    ctx.save();
    // Drop shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    drawRoundedRect(ctx, drawX + 3, drawY + 5, this.width, this.height, 8);
    ctx.fill();

    drawRoundedRect(ctx, drawX, drawY, this.width, this.height, 8);
    ctx.fillStyle = this.state === 'warning' ? '#ea580c' : '#d97706';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = this.state === 'warning' ? '#fde047' : (theme?.grassColor ?? '#fbbf24');
    ctx.fillRect(drawX, drawY, this.width, 9);
    // Crack lines
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(drawX + this.width * 0.35, drawY + 2);
    ctx.lineTo(drawX + this.width * 0.44, drawY + 12);
    ctx.lineTo(drawX + this.width * 0.38, drawY + this.height);
    ctx.stroke();
    ctx.restore();

    drawRoundedRect(ctx, drawX, drawY, this.width, this.height, 8);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * 3. Fake Platforms: looks real, dissolves/poofs on trigger.
 */
class FakePlatformTrap extends BaseTrap {
  constructor(def) {
    super(def);
    this.triggerType = def.triggerType ?? 'collision';
    this.delay = def.delay ?? 0;
  }

  isSolidNow() {
    return false; // Allows immediate overlap trigger and fall-through
  }

  onTouchOrOverlap(context) {
    if (this.state === 'idle' && this.triggerType === 'collision') {
      this._beginTrigger(context);
    }
  }

  onActivate(context) {
    this.active = false;
    this.state = 'expired';
    if (context.onTrapPoof) {
      context.onTrapPoof(this, 'NOPE!', '#fde047');
    }
  }

  render(ctx, theme) {
    if (!this.active) return;

    let drawX = this.x;
    let drawY = this.y;
    if (this.state === 'warning') {
      drawX += (Math.random() - 0.5) * 5;
      drawY += (Math.random() - 0.5) * 3;
    }

    ctx.save();
    drawRoundedRect(ctx, drawX, drawY, this.width, this.height, 8);
    ctx.fillStyle = theme?.dirtColor ?? '#b45309';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = theme?.grassColor ?? '#22c55e';
    ctx.fillRect(drawX, drawY, this.width, Math.min(11, this.height * 0.45));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(drawX, drawY, this.width, 4);
    ctx.restore();

    drawRoundedRect(ctx, drawX, drawY, this.width, this.height, 8);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * 4. Moving Walls: solid sliding walls (ambush slam or patrol) with smooth delta-time motion.
 */
class MovingWallTrap extends BaseTrap {
  constructor(def) {
    super(def);
    this.mode = def.mode ?? 'ambush'; // 'ambush' | 'patrol'
    this.targetX = def.targetX ?? 0;
    this.targetY = def.targetY ?? 0;
    this.speed = def.speed ?? 440;
    this.patrolSpeed = def.patrolSpeed ?? 1.8;
    this.returnDelay = def.returnDelay ?? 1.2;
    this.delay = def.delay ?? (this.mode === 'patrol' ? 0 : 0.18);
    this.phase = def.phase ?? 0;
    this.subState = 'out'; // 'out' | 'wait' | 'back' | 'done'
    this.waitTimer = 0;

    if (this.mode === 'patrol') {
      this.triggerType = 'always';
    }
  }

  reset() {
    super.reset();
    this.phase = 0;
    this.subState = 'out';
    this.waitTimer = 0;
  }

  isSolidNow() {
    return this.active;
  }

  isDynamic() {
    return true;
  }

  onActivate(context) {
    if (this.mode === 'ambush' && context.onTrapActivate) {
      context.onTrapActivate(this, 'SURPRISE!', '#38bdf8');
    }
  }

  update(dt, context) {
    const prevX = this.x;
    const prevY = this.y;
    super.update(dt, context);

    if (this.state === 'active') {
      if (this.mode === 'patrol') {
        this.phase += dt * this.patrolSpeed;
        const t = (1 - Math.cos(this.phase)) * 0.5;
        this.x = this.baseX + this.targetX * t;
        this.y = this.baseY + this.targetY * t;
      } else {
        const destX = this.baseX + this.targetX;
        const destY = this.baseY + this.targetY;
        if (this.subState === 'out') {
          this.x = approach(this.x, destX, this.speed * dt);
          this.y = approach(this.y, destY, this.speed * dt);
          if (this.x === destX && this.y === destY) {
            if (this.returnDelay > 0) {
              this.subState = 'wait';
              this.waitTimer = this.returnDelay;
            } else {
              this.subState = 'done';
            }
          }
        } else if (this.subState === 'wait') {
          this.waitTimer -= dt;
          if (this.waitTimer <= 0) {
            this.subState = 'back';
          }
        } else if (this.subState === 'back') {
          this.x = approach(this.x, this.baseX, this.speed * 0.55 * dt);
          this.y = approach(this.y, this.baseY, this.speed * 0.55 * dt);
          if (this.x === this.baseX && this.y === this.baseY) {
            this.subState = 'done';
          }
        }
      }
    }

    this.dx = this.x - prevX;
    this.dy = this.y - prevY;
  }

  render(ctx) {
    if (!this.active) return;
    let drawX = this.x;
    let drawY = this.y;
    if (this.state === 'warning') {
      drawX += (Math.random() - 0.5) * 5;
    }

    ctx.save();
    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    drawRoundedRect(ctx, drawX + 4, drawY + 5, this.width, this.height, 8);
    ctx.fill();

    // Iron wall body
    drawRoundedRect(ctx, drawX, drawY, this.width, this.height, 8);
    ctx.fillStyle = this.state === 'warning' ? '#f97316' : '#475569';
    ctx.fill();

    // Caution diagonal stripes along top/bottom
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(drawX, drawY, this.width, 8);
    ctx.fillStyle = '#1e293b';
    for (let sx = -16; sx < this.width + 16; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(drawX + sx, drawY);
      ctx.lineTo(drawX + sx + 8, drawY);
      ctx.lineTo(drawX + sx + 2, drawY + 8);
      ctx.lineTo(drawX + sx - 6, drawY + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    drawRoundedRect(ctx, drawX, drawY, this.width, this.height, 8);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * 5. Fake Exit Doors: looks like an exit door, triggers cheeky surprise events.
 */
class FakeExitDoorTrap extends BaseTrap {
  constructor(def) {
    super(def);
    this.width = def.width ?? 44;
    this.height = def.height ?? 62;
    this.triggerType = def.triggerType ?? 'proximity';
    this.triggerRadius = def.triggerRadius ?? 64;
    this.surpriseType = def.surpriseType ?? 'dodge'; // 'dodge' | 'trap_reveal' | 'boing'
    this.targetOffsetX = def.targetOffsetX ?? 110;
    this.vy = 0;
    this.vx = 0;
    this.doorOpen = 0;
    this.delay = def.delay ?? 0.06;
  }

  reset() {
    super.reset();
    this.vy = 0;
    this.vx = 0;
    this.doorOpen = 0;
  }

  onActivate(context) {
    if (this.surpriseType === 'dodge') {
      this.vx = this.targetOffsetX >= 0 ? 310 : -310;
      this.vy = -310;
      if (context.onTrapActivate) {
        context.onTrapActivate(this, 'TOO SLOW!', '#fde047');
      }
    } else if (this.surpriseType === 'trap_reveal') {
      this.doorOpen = 1;
      // Spawn two pooled falling objects overhead!
      context.pool.acquire({
        x: this.x + 4,
        y: Math.max(20, this.y - 210),
        width: 34,
        height: 32,
        variant: 'anvil',
        vy: 60,
      });
      if (context.onTrapActivate) {
        context.onTrapActivate(this, 'GOTCHA!', '#fb7185');
      }
    } else if (this.surpriseType === 'boing') {
      this.doorOpen = 1;
      const p = context.player;
      p.vx = -360;
      p.vy = -440;
      p.onGround = false;
      p.hasJumped = true;
      if (context.onBouncePlayer) {
        context.onBouncePlayer(this, 'WRONG DOOR!');
      }
    }
  }

  update(dt, context) {
    super.update(dt, context);

    if (this.state === 'active' && this.surpriseType === 'dodge') {
      const targetX = this.baseX + this.targetOffsetX;
      const reachedX =
        (this.targetOffsetX >= 0 && this.x >= targetX) ||
        (this.targetOffsetX < 0 && this.x <= targetX);

      if (!reachedX) {
        this.x += this.vx * dt;
      } else {
        this.x = targetX;
        this.vx = 0;
      }

      if (this.y < this.baseY || this.vy < 0) {
        this.vy += 1250 * dt;
        this.y += this.vy * dt;
        if (this.y >= this.baseY) {
          this.y = this.baseY;
          this.vy = 0;
        }
      }
    }
  }

  render(ctx) {
    if (!this.active) return;
    const ink = '#1e293b';
    const drawX = this.state === 'warning' ? this.x + (Math.random() - 0.5) * 4 : this.x;
    const drawY = this.y;

    ctx.save();
    // Door shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.fillRect(drawX + 4, drawY + 6, this.width, this.height - 4);

    // Door frame
    ctx.beginPath();
    ctx.moveTo(drawX, drawY + this.height);
    ctx.lineTo(drawX, drawY + 18);
    ctx.arc(drawX + this.width * 0.5, drawY + 18, this.width * 0.5, Math.PI, 0);
    ctx.lineTo(drawX + this.width, drawY + this.height);
    ctx.closePath();
    ctx.fillStyle = this.doorOpen ? '#0f172a' : '#b45309';
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.stroke();

    if (!this.doorOpen) {
      // Wooden planks & golden knob
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(drawX + this.width * 0.5, drawY + 6);
      ctx.lineTo(drawX + this.width * 0.5, drawY + this.height - 2);
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(drawX + this.width - 10, drawY + this.height * 0.58, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Little EXIT star badge
      ctx.fillStyle = '#fde047';
      ctx.font = '700 10px Plus Jakarta Sans, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', drawX + this.width * 0.5, drawY + 28);
    } else {
      // Cheeky skull/X inside opened fake door
      ctx.fillStyle = '#fb7185';
      ctx.font = '700 16px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NOPE!', drawX + this.width * 0.5, drawY + this.height * 0.56);
    }

    // Little spring legs when dodging!
    if (this.state === 'active' && this.surpriseType === 'dodge') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(drawX + 12, drawY + this.height);
      ctx.lineTo(drawX + 8, drawY + this.height + 8);
      ctx.moveTo(drawX + this.width - 12, drawY + this.height);
      ctx.lineTo(drawX + this.width - 8, drawY + this.height + 8);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * 6. Falling Object Spawner Trap: warning marker + acquires pooled falling object.
 */
class FallingObjectTrap extends BaseTrap {
  constructor(def) {
    super(def);
    this.width = def.width ?? 34;
    this.height = def.height ?? 34;
    this.variant = def.variant ?? 'anvil'; // 'anvil' | 'boulder' | 'spiked_ball' | 'icicle'
    this.delay = def.delay ?? 0.35;
    this.repeatInterval = def.repeatInterval ?? 0;
    this.repeatTimer = 0;
    this.shadowY = null;
  }

  reset() {
    super.reset();
    this.repeatTimer = 0;
    this.shadowY = null;
  }

  onActivate(context) {
    context.pool.acquire({
      x: this.baseX,
      y: this.baseY,
      width: this.width,
      height: this.height,
      variant: this.variant,
      vy: 40,
      shadowY: this.shadowY,
    });
    if (context.onFallingSpawn) {
      context.onFallingSpawn(this);
    }
    if (this.repeatInterval > 0) {
      this.repeatTimer = this.repeatInterval;
    } else {
      this.state = 'expired';
    }
  }

  update(dt, context) {
    if (this.shadowY === null) {
      this.shadowY = findGroundYBelow(context.level, this.baseX + this.width * 0.5, this.baseY + this.height);
    }
    super.update(dt, context);

    if (this.state === 'active' && this.repeatInterval > 0) {
      this.repeatTimer -= dt;
      if (this.repeatTimer <= 0) {
        this.state = 'warning';
        this.stateTimer = this.delay;
      }
    }
  }

  render(ctx) {
    if (this.state === 'expired') return;

    // Draw warning shadow on ground below when armed or in warning
    if (this.state === 'warning' && this.shadowY !== null) {
      ctx.save();
      const pulse = 0.75 + Math.sin(performance.now() * 0.025) * 0.25;
      ctx.fillStyle = `rgba(244, 63, 94, ${(0.45 * pulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(
        this.baseX + this.width * 0.5,
        this.shadowY - 1,
        this.width * 0.5 * pulse,
        5,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }

    // Draw hanging silhouette before drop
    if (this.state === 'idle' || this.state === 'warning') {
      const jitter = this.state === 'warning' ? (Math.random() - 0.5) * 5 : 0;
      ctx.save();
      ctx.translate(this.baseX + this.width * 0.5 + jitter, this.baseY + this.height * 0.5);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      ctx.fillStyle = this.state === 'warning' ? '#fb7185' : '#64748b';
      if (this.variant === 'icicle') {
        ctx.beginPath();
        ctx.moveTo(-this.width * 0.44, -this.height * 0.5);
        ctx.lineTo(this.width * 0.44, -this.height * 0.5);
        ctx.lineTo(0, this.height * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, this.width * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

/**
 * 7. Disappearing Floors: solid -> blinking warning -> vanished -> reappear.
 */
class DisappearingFloorTrap extends BaseTrap {
  constructor(def) {
    super(def);
    this.triggerType = def.triggerType ?? 'cyclic'; // 'cyclic' | 'collision' | 'proximity' | 'on_jump' | 'after_pass'
    this.solidDuration = def.solidDuration ?? 1.8;
    this.warningDuration = def.warningDuration ?? 0.6;
    this.goneDuration = def.goneDuration ?? 1.4;
    this.phaseOffset = def.phaseOffset ?? 0;

    this.floorPhase = 'solid'; // 'solid' | 'warning' | 'gone'
    this.phaseTimer = this.solidDuration;
    this.cyclicTime = this.phaseOffset;
  }

  reset() {
    super.reset();
    this.floorPhase = 'solid';
    this.phaseTimer = this.solidDuration;
    this.cyclicTime = this.phaseOffset;
  }

  isSolidNow() {
    return this.active && this.floorPhase !== 'gone';
  }

  isDynamic() {
    return true;
  }

  onActivate() {
    this.floorPhase = 'warning';
    this.phaseTimer = this.warningDuration;
  }

  update(dt, context) {
    if (this.triggerType === 'cyclic') {
      this.cyclicTime += dt;
      const total = this.solidDuration + this.warningDuration + this.goneDuration;
      const t = ((this.cyclicTime % total) + total) % total;
      if (t < this.solidDuration) {
        this.floorPhase = 'solid';
      } else if (t < this.solidDuration + this.warningDuration) {
        this.floorPhase = 'warning';
      } else {
        this.floorPhase = 'gone';
      }
      return;
    }

    super.update(dt, context);

    if (this.state === 'active') {
      this.phaseTimer -= dt;
      if (this.floorPhase === 'warning' && this.phaseTimer <= 0) {
        this.floorPhase = 'gone';
        this.phaseTimer = this.goneDuration;
        if (context.onTrapPoof) {
          context.onTrapPoof(this, '', '#38bdf8');
        }
      } else if (this.floorPhase === 'gone' && this.phaseTimer <= 0) {
        this.floorPhase = 'solid';
        this.state = 'idle';
        this.phaseTimer = this.solidDuration;
      }
    }
  }

  render(ctx) {
    if (this.floorPhase === 'gone') {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.x + 1, this.y + 1, this.width - 2, this.height - 2);
      ctx.restore();
      return;
    }

    const blinkHide = this.floorPhase === 'warning' && Math.floor(performance.now() / 75) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blinkHide ? 0.42 : 1;

    drawRoundedRect(ctx, this.x, this.y, this.width, this.height, 8);
    ctx.fillStyle = this.floorPhase === 'warning' ? '#f59e0b' : '#06b6d4';
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(this.x + 4, this.y + 3, this.width - 8, 5);

    drawRoundedRect(ctx, this.x, this.y, this.width, this.height, 8);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * 8. Gravity Changing Zones: modifies player.gravityScale inside zone bounds.
 */
class GravityZoneTrap extends BaseTrap {
  constructor(def) {
    super(def);
    this.triggerType = 'always';
    this.gravityScale = def.gravityScale ?? 0.45;
    this.label = def.label ?? (this.gravityScale < 0 ? 'ANTI-G' : `${this.gravityScale}x G`);
    this.animTime = 0;
    this.playerInside = false;
  }

  reset() {
    super.reset();
    this.playerInside = false;
  }

  update(dt, context) {
    this.animTime += dt;
    this.playerInside = !context.player.dead && aabbIntersects(context.player, this);
    if (this.playerInside) {
      context.gravityOverride = this.gravityScale;
    }
  }

  render(ctx) {
    const isAnti = this.gravityScale < 0;
    const isLow = this.gravityScale >= 0 && this.gravityScale < 1;

    const fillColor = isAnti
      ? 'rgba(16, 185, 129, 0.18)'
      : isLow
      ? 'rgba(56, 189, 248, 0.18)'
      : 'rgba(168, 85, 247, 0.2)';
    const borderColor = isAnti
      ? 'rgba(16, 185, 129, 0.7)'
      : isLow
      ? 'rgba(14, 165, 233, 0.7)'
      : 'rgba(147, 51, 234, 0.7)';

    ctx.save();
    drawRoundedRect(ctx, this.x, this.y, this.width, this.height, 12);
    ctx.fillStyle = fillColor;
    ctx.fill();

    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.setLineDash([]);

    // Animated directional chevrons indicating gravity direction
    ctx.save();
    ctx.clip();
    const dir = isAnti ? -1 : isLow ? -1 : 1;
    const speed = isAnti ? 48 : isLow ? 26 : 62;
    const offset = ((this.animTime * speed) % 36) * dir;

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const cols = Math.max(1, Math.floor(this.width / 48));
    const colStep = this.width / cols;

    for (let c = 0; c < cols; c++) {
      const cx = this.x + colStep * (c + 0.5);
      for (let cy = this.y - 36; cy < this.y + this.height + 36; cy += 36) {
        const py = cy + offset;
        ctx.beginPath();
        ctx.moveTo(cx - 7, py - 4 * dir);
        ctx.lineTo(cx, py + 4 * dir);
        ctx.lineTo(cx + 7, py - 4 * dir);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Small clean label at top of zone
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 11px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.label, this.x + this.width * 0.5, this.y + 15);
    ctx.restore();
  }
}

/**
 * Reusable TrapManager orchestrating all 8 trap types, pooled falling objects,
 * spatial solid lookup, and level-scoped configuration.
 */
export class TrapManager {
  constructor(trapDefinitions = []) {
    this.pool = new FallingObjectPool(32);
    this.traps = trapDefinitions.map((def, i) => this._createTrap({ ...def, id: def.id ?? `trap_${i}` }));
    this.solidTraps = this.traps.filter(
      (t) =>
        t.type === 'falling_platform' ||
        t.type === 'moving_wall' ||
        t.type === 'disappearing_floor' ||
        t.type === 'fake_platform'
    );
    this.solidGrid = new SpatialGrid(128);
    this._solidQueryBuffer = [];
    this._rebuildStaticSolidGrid();
  }

  _createTrap(def) {
    switch (def.type) {
      case 'hidden_spike':
        return new HiddenSpikeTrap(def);
      case 'falling_platform':
        return new FallingPlatformTrap(def);
      case 'fake_platform':
        return new FakePlatformTrap(def);
      case 'moving_wall':
        return new MovingWallTrap(def);
      case 'fake_exit_door':
        return new FakeExitDoorTrap(def);
      case 'falling_object':
        return new FallingObjectTrap(def);
      case 'disappearing_floor':
        return new DisappearingFloorTrap(def);
      case 'gravity_zone':
        return new GravityZoneTrap(def);
      default:
        return new HiddenSpikeTrap(def);
    }
  }

  _rebuildStaticSolidGrid() {
    this.solidGrid.clear();
    for (let i = 0; i < this.solidTraps.length; i++) {
      const t = this.solidTraps[i];
      if (!t.isDynamic()) {
        this.solidGrid.insert(t);
      }
    }
  }

  reset() {
    this.pool.clear();
    for (let i = 0; i < this.traps.length; i++) {
      this.traps[i].reset();
    }
  }

  getNearbySolidColliders(x, y, width, height, outBuffer) {
    const statics = this.solidGrid.query(x - 8, y - 8, width + 16, height + 16);
    for (let i = 0; i < statics.length; i++) {
      outBuffer.push(statics[i]);
    }
    for (let i = 0; i < this.solidTraps.length; i++) {
      const t = this.solidTraps[i];
      if (t.isDynamic()) {
        outBuffer.push(t);
      }
    }
    return outBuffer;
  }

  update(dt, player, level, playerJustJumped, callbacks = {}) {
    const context = {
      player,
      level,
      levelHeight: level.height,
      playerJustJumped,
      pool: this.pool,
      gravityOverride: null,
      onTrapWarning: callbacks.onTrapWarning,
      onTrapActivate: callbacks.onTrapActivate,
      onTrapPoof: callbacks.onTrapPoof,
      onPlatformCollapse: callbacks.onPlatformCollapse,
      onBouncePlayer: callbacks.onBouncePlayer,
      onFallingSpawn: callbacks.onFallingSpawn,
    };

    for (let i = 0; i < this.traps.length; i++) {
      const trap = this.traps[i];
      if (trap.state === 'expired' && trap.type !== 'falling_platform' && trap.type !== 'disappearing_floor') {
        continue;
      }
      trap.update(dt, context);

      // Push player smoothly if a moving wall slides into them horizontally
      if (trap.type === 'moving_wall' && trap.dx !== 0 && !player.dead && aabbIntersects(player, trap)) {
        if (trap.dx > 0) {
          player.x = trap.x + trap.width;
        } else {
          player.x = trap.x - player.width;
        }
        // Check if wall crushed player against another solid obstacle
        const nearby = level.queryNearbyPlatforms(player.x, player.y, player.width, player.height);
        for (let k = 0; k < nearby.length; k++) {
          const other = nearby[k];
          if (other === trap || !other.active || !other.isSolidNow()) continue;
          if (other.type === 'invisible' && !other.revealed) continue;
          if (aabbIntersects(player, other)) {
            if (callbacks.onPlayerCrushed) {
              callbacks.onPlayerCrushed(trap);
            }
            break;
          }
        }
      }
    }

    // Apply gravity zone scale (defaults back to 1.0 outside zones)
    player.gravityScale = context.gravityOverride !== null ? context.gravityOverride : 1.0;

    // Update pooled falling objects
    this.pool.update(dt, level, callbacks.onFallingImpact);

    // Check lethal trap & pooled object collisions
    if (!player.dead) {
      for (let i = 0; i < this.traps.length; i++) {
        const trap = this.traps[i];
        if (!trap.isLethal()) continue;
        const hb = trap.getHurtbox ? trap.getHurtbox() : trap;
        if (
          player.x + 2 < hb.x + hb.width &&
          player.x + player.width - 2 > hb.x &&
          player.y + 3 < hb.y + hb.height &&
          player.y + player.height - 1 > hb.y
        ) {
          if (callbacks.onPlayerHitTrap) callbacks.onPlayerHitTrap(trap);
          return;
        }
      }

      if (this.pool.checkPlayerHit(player)) {
        if (callbacks.onPlayerHitTrap) callbacks.onPlayerHitTrap(null);
      }
    }
  }

  render(ctx, camera, theme) {
    // Render gravity zones first (underneath world details)
    for (let i = 0; i < this.traps.length; i++) {
      const t = this.traps[i];
      if (t.type !== 'gravity_zone') continue;
      if (camera.isVisible(t.x, t.y, t.width, t.height)) {
        t.render(ctx, theme);
      }
    }

    // Render all other traps (culled)
    for (let i = 0; i < this.traps.length; i++) {
      const t = this.traps[i];
      if (t.type === 'gravity_zone') continue;
      if (camera.isVisible(t.x - 16, t.y - 16, t.width + 32, t.height + 32)) {
        t.render(ctx, theme);
      }
    }

    // Render pooled falling objects
    this.pool.render(ctx, camera);
  }
}

function findGroundYBelow(level, centerX, startY) {
  let bestY = null;
  for (let i = 0; i < level.platforms.length; i++) {
    const p = level.platforms[i];
    if (!p.active || !p.isSolidNow()) continue;
    if (p.type === 'invisible' && !p.revealed) continue;
    if (centerX >= p.x && centerX <= p.x + p.width && p.y >= startY - 4) {
      if (bestY === null || p.y < bestY) {
        bestY = p.y;
      }
    }
  }
  return bestY;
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
