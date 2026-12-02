import { ANIM_STATES, CharacterAnimator } from './CharacterAnimator.js';
import { aabbIntersects } from './Collision.js';

export const AI_STATES = Object.freeze({
  PATROL: 'patrol',
  IDLE: 'idle',
  DETECT: 'detect',
  CHASE: 'chase',
  ATTACK: 'attack',
  RETREAT: 'retreat',
  STUNNED: 'stunned',
  DEAD: 'dead',
});

/**
 * Base Enemy entity with 8-state AI, HP/damage, platform collision,
 * CharacterAnimator integration, and checkpoint-friendly reset.
 */
export class BaseEnemy {
  constructor(def, index = 0) {
    this.id = def.id ?? `enemy_${index}_${def.type}`;
    this.type = def.type || 'slime';
    this.spawnX = def.x;
    this.spawnY = def.y;
    this.x = def.x;
    this.y = def.y;
    this.width = def.width ?? 34;
    this.height = def.height ?? 30;

    this.vx = 0;
    this.vy = 0;
    this.facing = def.facing ?? -1;
    this.onGround = false;

    this.maxHp = def.hp ?? 2;
    this.hp = this.maxHp;
    this.contactDamage = def.damage ?? 1;

    // Configurable AI ranges & cooldowns
    this.patrolMinX = def.patrolMinX ?? def.x - (def.patrolRange ?? 90);
    this.patrolMaxX = def.patrolMaxX ?? def.x + (def.patrolRange ?? 90);
    this.detectRange = def.detectRange ?? 260;
    this.attackRange = def.attackRange ?? 85;
    this.attackCooldownDuration = def.attackCooldown ?? 1.4;
    this.moveSpeed = def.moveSpeed ?? 95;

    this.aiState = AI_STATES.PATROL;
    this.stateTimer = 0;
    this.attackCooldown = 0;
    this.damageTimer = 0;
    this.deathTimer = 0;
    this.active = true;
    this.shielding = false;
    this.fuseProgress = 0;

    this.animator = new CharacterAnimator();
    this._stepStamp = -1;
    this._queryBuffer = [];
  }

  reset() {
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.vx = 0;
    this.vy = 0;
    this.facing = -1;
    this.onGround = false;
    this.hp = this.maxHp;
    this.aiState = AI_STATES.PATROL;
    this.stateTimer = 0;
    this.attackCooldown = 0;
    this.damageTimer = 0;
    this.deathTimer = 0;
    this.active = true;
    this.shielding = false;
    this.fuseProgress = 0;
    this.animator.reset();
  }

  getCenter() {
    return {
      x: this.x + this.width * 0.5,
      y: this.y + this.height * 0.5,
    };
  }

  distanceToPlayer(player) {
    const c = this.getCenter();
    const px = player.x + player.width * 0.5;
    const py = player.y + player.height * 0.5;
    const dx = px - c.x;
    const dy = py - c.y;
    return { dx, dy, dist: Math.hypot(dx, dy) };
  }

  setAIState(nextState, duration = 0) {
    this.aiState = nextState;
    this.stateTimer = duration;
  }

  canBeStomped() {
    return this.active && this.aiState !== AI_STATES.DEAD && !this.shielding;
  }

  takeDamage(amount = 1, knockbackDir = 1, callbacks = {}) {
    if (!this.active || this.aiState === AI_STATES.DEAD) return 'ignored';

    // Mini Knight blocks frontal hits while shielding
    if (this.shielding && Math.sign(knockbackDir) !== this.facing) {
      this.vx = knockbackDir * 70;
      if (callbacks.onShieldBlock) callbacks.onShieldBlock(this);
      return 'blocked';
    }

    this.hp = Math.max(0, this.hp - amount);
    this.damageTimer = 0.24;
    this.vx = knockbackDir * 190;
    this.vy = Math.min(this.vy, -170);

    if (this.hp <= 0) {
      this.setAIState(AI_STATES.DEAD, 0.55);
      this.animator.setState(ANIM_STATES.DEATH);
      if (callbacks.onEnemyDeath) callbacks.onEnemyDeath(this);
      return 'killed';
    }

    this.setAIState(AI_STATES.STUNNED, 0.42);
    if (callbacks.onEnemyHit) callbacks.onEnemyHit(this);
    return 'hit';
  }

  _applyGroundPhysics(dt, level, gravity = 1650) {
    this.vy = Math.min(820, this.vy + gravity * dt);

    // X move + clamp
    this.x += this.vx * dt;
    if (this.x < 0) {
      this.x = 0;
      this.vx = Math.abs(this.vx);
    } else if (this.x + this.width > level.width) {
      this.x = level.width - this.width;
      this.vx = -Math.abs(this.vx);
    }

    const nearbyX = level.queryNearbyPlatforms(this.x, this.y, this.width, this.height);
    for (let i = 0; i < nearbyX.length; i++) {
      const p = nearbyX[i];
      if (!p.active || !p.isSolidNow()) continue;
      if (p.type === 'invisible' && !p.revealed) continue;
      if (!aabbIntersects(this, p)) continue;
      if (this.vx > 0) {
        this.x = p.x - this.width;
        this.vx = -Math.abs(this.vx);
        this.facing = -1;
      } else if (this.vx < 0) {
        this.x = p.x + p.width;
        this.vx = Math.abs(this.vx);
        this.facing = 1;
      }
    }

    // Y move
    this.y += this.vy * dt;
    this.onGround = false;
    const nearbyY = level.queryNearbyPlatforms(this.x, this.y, this.width, this.height);
    for (let i = 0; i < nearbyY.length; i++) {
      const p = nearbyY[i];
      if (!p.active || !p.isSolidNow()) continue;
      if (p.type === 'invisible' && !p.revealed) continue;
      if (!aabbIntersects(this, p)) continue;
      if (this.vy >= 0) {
        this.y = p.y - this.height;
        this.vy = 0;
        this.onGround = true;
      } else {
        this.y = p.y + p.height;
        this.vy = 0;
      }
    }

    if (this.y > level.height + 120) {
      this.active = false;
      this.aiState = AI_STATES.DEAD;
    }
  }

  _hasGroundAhead(level, dir) {
    const probeX = dir > 0 ? this.x + this.width + 6 : this.x - 10;
    const probeY = this.y + this.height + 6;
    const nearby = level.queryNearbyPlatforms(probeX, probeY, 6, 10);
    for (let i = 0; i < nearby.length; i++) {
      const p = nearby[i];
      if (!p.active || !p.isSolidNow()) continue;
      if (probeX >= p.x && probeX <= p.x + p.width && probeY >= p.y && probeY <= p.y + p.height + 8) {
        return true;
      }
    }
    return false;
  }

  update(dt, player, level, projectiles, callbacks) {
    if (!this.active) return;

    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.damageTimer > 0) this.damageTimer = Math.max(0, this.damageTimer - dt);

    if (this.aiState === AI_STATES.DEAD) {
      this.deathTimer += dt;
      this.stateTimer -= dt;
      this.vx *= Math.pow(0.05, dt);
      if (this.type !== 'shadow_bat') {
        this._applyGroundPhysics(dt, level, 1500);
      }
      this.animator.setState(ANIM_STATES.DEATH);
      this.animator.update(dt);
      if (this.stateTimer <= 0) {
        this.active = false;
      }
      return;
    }

    if (this.aiState === AI_STATES.STUNNED) {
      this.stateTimer -= dt;
      this.vx *= Math.pow(0.15, dt);
      if (this.type !== 'shadow_bat') {
        this._applyGroundPhysics(dt, level);
      } else {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
      }
      if (this.stateTimer <= 0) {
        this.setAIState(AI_STATES.RETREAT, 0.55);
      }
      this.animator.resolveFromCharacter({
        dead: false,
        damageTimer: Math.max(this.damageTimer, 0.05),
        attackTimer: 0,
        onGround: this.onGround,
        vx: this.vx,
        vy: this.vy,
      });
      this.animator.update(dt);
      return;
    }

    this._updateBehavior(dt, player, level, projectiles, callbacks);

    this.animator.resolveFromCharacter({
      dead: false,
      damageTimer: this.damageTimer,
      attackTimer: this.aiState === AI_STATES.ATTACK ? 0.1 : 0,
      onGround: this.onGround,
      vx: this.vx,
      vy: this.vy,
    });
    this.animator.update(dt);
  }

  _updateBehavior() {}
}

/**
 * 1. SLIME: Rhythmic hopping movement, player tracking, lunge attack, retreat hop.
 */
export class SlimeEnemy extends BaseEnemy {
  constructor(def, index) {
    super({ width: 34, height: 28, hp: 2, detectRange: 255, attackRange: 95, attackCooldown: 1.35, ...def }, index);
    this.hopCooldown = 0.45;
  }

  reset() {
    super.reset();
    this.hopCooldown = 0.45;
  }

  _updateBehavior(dt, player, level) {
    const { dx, dy, dist } = this.distanceToPlayer(player);
    const canSee = !player.dead && dist <= this.detectRange && Math.abs(dy) < 160;

    this.stateTimer = Math.max(0, this.stateTimer - dt);
    this.hopCooldown = Math.max(0, this.hopCooldown - dt);

    if (this.aiState === AI_STATES.IDLE) {
      this.vx = 0;
      if (canSee) this.setAIState(AI_STATES.DETECT, 0.22);
      else if (this.stateTimer <= 0) this.setAIState(AI_STATES.PATROL, 2.2);
    } else if (this.aiState === AI_STATES.PATROL) {
      if (canSee) {
        this.setAIState(AI_STATES.DETECT, 0.22);
      } else {
        if (this.onGround) {
          this.vx = 0;
          if (this.hopCooldown <= 0) {
            if (this.x <= this.patrolMinX) this.facing = 1;
            else if (this.x >= this.patrolMaxX) this.facing = -1;
            this.vx = this.facing * 95;
            this.vy = -340;
            this.onGround = false;
            this.hopCooldown = 0.72;
          }
        }
        if (this.stateTimer <= 0) this.setAIState(AI_STATES.IDLE, 0.8);
      }
    } else if (this.aiState === AI_STATES.DETECT) {
      this.facing = dx >= 0 ? 1 : -1;
      this.vx = 0;
      if (this.stateTimer <= 0) this.setAIState(AI_STATES.CHASE, 0);
    } else if (this.aiState === AI_STATES.CHASE) {
      if (!canSee) {
        this.setAIState(AI_STATES.PATROL, 2.0);
      } else {
        this.facing = dx >= 0 ? 1 : -1;
        if (dist <= this.attackRange && this.attackCooldown <= 0 && this.onGround) {
          this.vx = this.facing * 230;
          this.vy = -440;
          this.onGround = false;
          this.attackCooldown = this.attackCooldownDuration;
          this.setAIState(AI_STATES.ATTACK, 0.55);
        } else if (this.onGround) {
          this.vx = 0;
          if (this.hopCooldown <= 0) {
            this.vx = this.facing * 140;
            this.vy = -370;
            this.onGround = false;
            this.hopCooldown = 0.5;
          }
        }
      }
    } else if (this.aiState === AI_STATES.ATTACK) {
      if (this.onGround && this.stateTimer <= 0.25) {
        this.setAIState(AI_STATES.RETREAT, 0.5);
        this.vx = -this.facing * 120;
        this.vy = -260;
        this.onGround = false;
      }
    } else if (this.aiState === AI_STATES.RETREAT) {
      if (this.stateTimer <= 0 && this.onGround) {
        this.setAIState(canSee ? AI_STATES.CHASE : AI_STATES.PATROL, 1.5);
      }
    }

    this._applyGroundPhysics(dt, level, 1600);
  }
}

/**
 * 2. SHADOW BAT: Flying sine-wave movement, aerial pursuit, sonic bolt / swoop attack.
 */
export class ShadowBatEnemy extends BaseEnemy {
  constructor(def, index) {
    super({ width: 34, height: 26, hp: 2, detectRange: 330, attackRange: 230, attackCooldown: 1.75, moveSpeed: 115, ...def }, index);
    this.hoverTime = (def.x * 0.03) % (Math.PI * 2);
    this.baseAltitude = def.y;
  }

  reset() {
    super.reset();
    this.baseAltitude = this.spawnY;
  }

  _updateBehavior(dt, player, _level, projectiles, callbacks) {
    this.hoverTime += dt * 4.5;
    this.stateTimer = Math.max(0, this.stateTimer - dt);
    const { dx, dy, dist } = this.distanceToPlayer(player);
    const canSee = !player.dead && dist <= this.detectRange;

    if (this.aiState === AI_STATES.IDLE) {
      this.vx = 0;
      this.vy = Math.sin(this.hoverTime) * 28;
      if (canSee) this.setAIState(AI_STATES.DETECT, 0.2);
      else if (this.stateTimer <= 0) this.setAIState(AI_STATES.PATROL, 2.5);
    } else if (this.aiState === AI_STATES.PATROL) {
      if (canSee) {
        this.setAIState(AI_STATES.DETECT, 0.2);
      } else {
        if (this.x <= this.patrolMinX) this.facing = 1;
        else if (this.x >= this.patrolMaxX) this.facing = -1;
        this.vx = this.facing * 85;
        const targetY = this.baseAltitude + Math.sin(this.hoverTime) * 18;
        this.vy = (targetY - this.y) * 4;
        if (this.stateTimer <= 0) this.setAIState(AI_STATES.IDLE, 0.65);
      }
    } else if (this.aiState === AI_STATES.DETECT) {
      this.facing = dx >= 0 ? 1 : -1;
      this.vx = 0;
      this.vy = -30;
      if (this.stateTimer <= 0) this.setAIState(AI_STATES.CHASE, 0);
    } else if (this.aiState === AI_STATES.CHASE) {
      if (!canSee) {
        this.setAIState(AI_STATES.PATROL, 2.0);
      } else {
        this.facing = dx >= 0 ? 1 : -1;
        const desiredDist = 140;
        if (dist > desiredDist) {
          this.vx = (dx / Math.max(1, dist)) * this.moveSpeed;
        } else {
          this.vx = -this.facing * 50;
        }
        const hoverY = player.y - 68 + Math.sin(this.hoverTime) * 14;
        this.vy = Math.max(-140, Math.min(140, (hoverY - this.y) * 3.5));

        if (dist <= this.attackRange && this.attackCooldown <= 0) {
          this.attackCooldown = this.attackCooldownDuration;
          this.setAIState(AI_STATES.ATTACK, 0.42);
          const cx = this.x + this.width * 0.5;
          const cy = this.y + this.height * 0.5;
          const norm = Math.max(1, Math.hypot(dx, dy));
          projectiles.spawn({
            kind: 'bat_bolt',
            x: cx - 7,
            y: cy - 7,
            width: 14,
            height: 14,
            vx: (dx / norm) * 260,
            vy: (dy / norm) * 260,
            maxLife: 2.4,
          });
          if (callbacks.onEnemyAttack) callbacks.onEnemyAttack(this);
        }
      }
    } else if (this.aiState === AI_STATES.ATTACK) {
      this.vx = -this.facing * 65;
      this.vy = -85;
      if (this.stateTimer <= 0) {
        this.setAIState(AI_STATES.RETREAT, 0.55);
      }
    } else if (this.aiState === AI_STATES.RETREAT) {
      this.vx = -this.facing * 95;
      this.vy = -75;
      if (this.stateTimer <= 0) {
        this.setAIState(canSee ? AI_STATES.CHASE : AI_STATES.PATROL, 2.0);
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }
}

/**
 * 3. MINI KNIGHT: Patrols with ledge safety, raises front shield against front attacks,
 * drops guard briefly during sword lunge so player can counter-attack!
 */
export class MiniKnightEnemy extends BaseEnemy {
  constructor(def, index) {
    super({ width: 34, height: 38, hp: 3, detectRange: 245, attackRange: 62, attackCooldown: 1.5, moveSpeed: 105, ...def }, index);
    this.shielding = true;
  }

  reset() {
    super.reset();
    this.shielding = true;
  }

  _updateBehavior(dt, player, level, _projectiles, callbacks) {
    this.stateTimer = Math.max(0, this.stateTimer - dt);
    const { dx, dy, dist } = this.distanceToPlayer(player);
    const canSee = !player.dead && dist <= this.detectRange && Math.abs(dy) < 120;

    if (this.aiState === AI_STATES.IDLE) {
      this.shielding = true;
      this.vx = 0;
      if (canSee) this.setAIState(AI_STATES.DETECT, 0.25);
      else if (this.stateTimer <= 0) this.setAIState(AI_STATES.PATROL, 2.6);
    } else if (this.aiState === AI_STATES.PATROL) {
      this.shielding = true;
      if (canSee) {
        this.setAIState(AI_STATES.DETECT, 0.25);
      } else {
        if (this.x <= this.patrolMinX) this.facing = 1;
        else if (this.x >= this.patrolMaxX) this.facing = -1;
        else if (this.onGround && !this._hasGroundAhead(level, this.facing)) {
          this.facing *= -1;
        }
        this.vx = this.facing * 68;
        if (this.stateTimer <= 0) this.setAIState(AI_STATES.IDLE, 0.75);
      }
    } else if (this.aiState === AI_STATES.DETECT) {
      this.shielding = true;
      this.facing = dx >= 0 ? 1 : -1;
      this.vx = 0;
      if (this.stateTimer <= 0) this.setAIState(AI_STATES.CHASE, 0);
    } else if (this.aiState === AI_STATES.CHASE) {
      this.shielding = true;
      if (!canSee) {
        this.setAIState(AI_STATES.PATROL, 2.0);
      } else {
        this.facing = dx >= 0 ? 1 : -1;
        if (this.onGround && !this._hasGroundAhead(level, this.facing)) {
          this.vx = 0;
        } else {
          this.vx = this.facing * this.moveSpeed;
        }
        if (dist <= this.attackRange && this.attackCooldown <= 0) {
          this.shielding = false; // Shield drops during lunge!
          this.attackCooldown = this.attackCooldownDuration;
          this.vx = this.facing * 210;
          this.setAIState(AI_STATES.ATTACK, 0.48);
          if (callbacks.onEnemyAttack) callbacks.onEnemyAttack(this);
        }
      }
    } else if (this.aiState === AI_STATES.ATTACK) {
      this.shielding = false;
      this.vx *= Math.pow(0.18, dt);
      if (this.stateTimer <= 0) {
        this.setAIState(AI_STATES.RETREAT, 0.55);
      }
    } else if (this.aiState === AI_STATES.RETREAT) {
      this.shielding = false; // Brief counter window before raising shield again
      this.vx = -this.facing * 55;
      if (this.stateTimer <= 0) {
        this.shielding = true;
        this.setAIState(canSee ? AI_STATES.CHASE : AI_STATES.PATROL, 2.0);
      }
    }

    this._applyGroundPhysics(dt, level);
  }
}

/**
 * 4. BOOM BOT: Patrols, spots player, chases fast, lights fuse countdown & explodes!
 */
export class BoomBotEnemy extends BaseEnemy {
  constructor(def, index) {
    super({ width: 32, height: 32, hp: 2, detectRange: 270, attackRange: 72, attackCooldown: 1.05, moveSpeed: 155, ...def }, index);
    this.explosionRadius = def.explosionRadius ?? 78;
    this.wheelSpin = 0;
  }

  reset() {
    super.reset();
    this.wheelSpin = 0;
  }

  _updateBehavior(dt, player, level, _projectiles, callbacks) {
    this.wheelSpin += this.vx * dt * 0.14;
    this.stateTimer = Math.max(0, this.stateTimer - dt);
    const { dx, dy, dist } = this.distanceToPlayer(player);
    const canSee = !player.dead && dist <= this.detectRange && Math.abs(dy) < 130;

    if (this.aiState === AI_STATES.IDLE) {
      this.fuseProgress = 0;
      this.vx = 0;
      if (canSee) this.setAIState(AI_STATES.DETECT, 0.24);
      else if (this.stateTimer <= 0) this.setAIState(AI_STATES.PATROL, 2.0);
    } else if (this.aiState === AI_STATES.PATROL) {
      this.fuseProgress = 0;
      if (canSee) {
        this.setAIState(AI_STATES.DETECT, 0.24);
      } else {
        if (this.x <= this.patrolMinX) this.facing = 1;
        else if (this.x >= this.patrolMaxX) this.facing = -1;
        else if (this.onGround && !this._hasGroundAhead(level, this.facing)) this.facing *= -1;
        this.vx = this.facing * 75;
        if (this.stateTimer <= 0) this.setAIState(AI_STATES.IDLE, 0.6);
      }
    } else if (this.aiState === AI_STATES.DETECT) {
      this.facing = dx >= 0 ? 1 : -1;
      this.vx = 0;
      if (this.stateTimer <= 0) this.setAIState(AI_STATES.CHASE, 0);
    } else if (this.aiState === AI_STATES.CHASE) {
      this.fuseProgress = 0;
      if (!canSee) {
        this.setAIState(AI_STATES.PATROL, 1.8);
      } else {
        this.facing = dx >= 0 ? 1 : -1;
        if (this.onGround && !this._hasGroundAhead(level, this.facing)) {
          this.vx = 0;
        } else {
          this.vx = this.facing * this.moveSpeed;
        }
        if (dist <= this.attackRange) {
          this.setAIState(AI_STATES.ATTACK, this.attackCooldownDuration);
          if (callbacks.onEnemyAttack) callbacks.onEnemyAttack(this);
        }
      }
    } else if (this.aiState === AI_STATES.ATTACK) {
      this.vx *= Math.pow(0.12, dt);
      this.fuseProgress = 1 - Math.max(0, this.stateTimer / this.attackCooldownDuration);
      if (this.stateTimer <= 0) {
        // Timed detonation!
        this.setAIState(AI_STATES.DEAD, 0.25);
        this.animator.setState(ANIM_STATES.DEATH);
        if (callbacks.onBoomExplode) callbacks.onBoomExplode(this);
        if (!player.dead && dist <= this.explosionRadius) {
          const knockDir = dx >= 0 ? 1 : -1;
          if (callbacks.onPlayerDamaged) callbacks.onPlayerDamaged(1, knockDir, 'BOOM!');
        }
      }
    } else if (this.aiState === AI_STATES.RETREAT) {
      this.fuseProgress = 0;
      this.vx = -this.facing * 95;
      if (this.stateTimer <= 0) {
        this.setAIState(canSee ? AI_STATES.CHASE : AI_STATES.PATROL, 1.5);
      }
    }

    this._applyGroundPhysics(dt, level);
  }
}

export class EnemyManager {
  constructor(defs = []) {
    this._baseCount = defs.length;
    this.enemies = defs.map((d, i) => this._createEnemy(d, i));
    this._tickStamp = 0;
  }

  _createEnemy(d, i) {
    if (d.type === 'shadow_bat') return new ShadowBatEnemy(d, i);
    if (d.type === 'mini_knight') return new MiniKnightEnemy(d, i);
    if (d.type === 'boom_bot') return new BoomBotEnemy(d, i);
    return new SlimeEnemy(d, i);
  }

  spawnDynamicEnemy(def) {
    const enemy = this._createEnemy(
      { ...def, id: def.id ?? `dyn_enemy_${this.enemies.length}` },
      this.enemies.length
    );
    enemy._runtimeSpawned = true;
    this.enemies.push(enemy);
    return enemy;
  }

  reset() {
    this._tickStamp = 0;
    if (this.enemies.length > this._baseCount) {
      this.enemies.length = this._baseCount;
    }
    for (let i = 0; i < this.enemies.length; i++) {
      this.enemies[i].reset();
    }
  }

  update(dt, player, level, projectiles, camera, callbacks = {}) {
    this._tickStamp++;
    const stamp = this._tickStamp;
    const attackBox = player.getAttackHitbox();
    const viewMinX = camera ? camera.x - 300 : -Infinity;
    const viewMaxX = camera ? camera.x + camera.viewWidth + 300 : Infinity;

    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (!enemy.active) continue;
      if (enemy._stepStamp === stamp) continue; // Prevent duplicate AI update in same step
      enemy._stepStamp = stamp;

      // Skip distant off-screen enemies when idle/patrolling to save CPU
      if (
        enemy.aiState === AI_STATES.PATROL ||
        enemy.aiState === AI_STATES.IDLE
      ) {
        if (enemy.x + enemy.width < viewMinX || enemy.x > viewMaxX) {
          continue;
        }
      }

      enemy.update(dt, player, level, projectiles, callbacks);

      if (!enemy.active || enemy.aiState === AI_STATES.DEAD || player.dead) continue;

      // Check player melee attack vs enemy
      if (attackBox && !player.attackHitTargets.has(enemy.id) && aabbIntersects(attackBox, enemy)) {
        player.attackHitTargets.add(enemy.id);
        enemy.takeDamage(1, player.facing, callbacks);
        continue;
      }

      // Check deflected player projectiles vs enemy
      for (let pIdx = 0; pIdx < projectiles.items.length; pIdx++) {
        const proj = projectiles.items[pIdx];
        if (!proj.active || !proj.fromPlayer) continue;
        if (aabbIntersects(proj, enemy)) {
          proj.active = false;
          enemy.takeDamage(1, Math.sign(proj.vx) || 1, callbacks);
        }
      }

      if (!enemy.active || enemy.aiState === AI_STATES.DEAD) continue;

      // Player vs enemy contact / stomp detection
      if (aabbIntersects(player, enemy)) {
        const playerBottom = player.y + player.height;
        const stompZone = enemy.y + enemy.height * 0.48;
        if (player.vy > 40 && playerBottom <= stompZone + 12) {
          if (enemy.canBeStomped()) {
            enemy.takeDamage(1, player.facing, callbacks);
            player.vy = -440;
            player.hasJumped = true;
            if (callbacks.onPlayerStomp) callbacks.onPlayerStomp(enemy);
          } else {
            // Shielded Mini Knight bounces player off safely or clangs
            player.vy = -340;
            if (callbacks.onShieldBlock) callbacks.onShieldBlock(enemy);
          }
        } else if (player.invulnTimer <= 0) {
          const knockDir = player.x + player.width * 0.5 >= enemy.x + enemy.width * 0.5 ? 1 : -1;
          if (callbacks.onPlayerDamaged) {
            callbacks.onPlayerDamaged(enemy.contactDamage, knockDir, 'OUCH!');
          }
        }
      }
    }
  }

  render(ctx, camera) {
    const ink = '#1e293b';
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;
      if (!camera.isVisible(e.x - 24, e.y - 24, e.width + 48, e.height + 48)) continue;

      if (e.animator.drawSpriteIfAvailable(ctx, e.x, e.y, e.width, e.height, e.facing)) {
        continue;
      }

      ctx.save();
      if (e.aiState === AI_STATES.DEAD) {
        ctx.globalAlpha = Math.max(0, 1 - e.deathTimer * 1.8);
      }

      if (e.type === 'slime') this._renderSlime(ctx, e, ink);
      else if (e.type === 'shadow_bat') this._renderShadowBat(ctx, e, ink);
      else if (e.type === 'mini_knight') this._renderMiniKnight(ctx, e, ink);
      else if (e.type === 'boom_bot') this._renderBoomBot(ctx, e, ink);

      // Alert indicator during DETECT or ATTACK telegraph
      if (e.aiState === AI_STATES.DETECT) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.font = '700 18px Fredoka, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('!', e.x + e.width * 0.5, e.y - 10);
        ctx.fillText('!', e.x + e.width * 0.5, e.y - 10);
      }

      // Tiny HP bar when damaged
      if (e.hp < e.maxHp && e.aiState !== AI_STATES.DEAD) {
        const bw = e.width;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(e.x, e.y - 8, bw, 5);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(e.x + 1, e.y - 7, Math.max(0, (bw - 2) * (e.hp / e.maxHp)), 3);
      }

      ctx.restore();
    }
  }

  _renderSlime(ctx, e, ink) {
    const cx = e.x + e.width * 0.5;
    const bottom = e.y + e.height;
    const stretchY = e.aiState === AI_STATES.DEAD ? 0.35 : e.onGround ? 1 + Math.sin(e.animator.time * 6) * 0.08 : 1.18;
    const stretchX = e.aiState === AI_STATES.DEAD ? 1.45 : 2 - stretchY;

    ctx.save();
    ctx.translate(cx, bottom);
    ctx.scale(stretchX, stretchY);

    ctx.beginPath();
    ctx.arc(0, -e.height * 0.4, e.width * 0.5, Math.PI, 0);
    ctx.lineTo(e.width * 0.5, 0);
    ctx.lineTo(-e.width * 0.5, 0);
    ctx.closePath();
    ctx.fillStyle = e.damageTimer > 0 ? '#fda4af' : '#4ade80';
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Eyes
    const ex = e.facing * 5;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(ex - 5, -e.height * 0.5, 2.7, 0, Math.PI * 2);
    ctx.arc(ex + 5, -e.height * 0.5, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderShadowBat(ctx, e, ink) {
    const cx = e.x + e.width * 0.5;
    const cy = e.y + e.height * 0.5;
    const flap = Math.sin(e.hoverTime * 3.4) * 10;

    ctx.save();
    ctx.translate(cx, cy);

    // Wings
    ctx.fillStyle = e.damageTimer > 0 ? '#fda4af' : '#6b21a8';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(-18, -12 + flap, -22, 4 + flap * 0.5);
    ctx.lineTo(-6, 6);
    ctx.moveTo(6, 0);
    ctx.quadraticCurveTo(18, -12 + flap, 22, 4 + flap * 0.5);
    ctx.lineTo(6, 6);
    ctx.fill();
    ctx.stroke();

    // Body + ears
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fillStyle = e.damageTimer > 0 ? '#fb7185' : '#4c1d95';
    ctx.fill();
    ctx.stroke();

    // Glowing eyes
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(e.facing * 2 - 4, -1, 2.4, 0, Math.PI * 2);
    ctx.arc(e.facing * 2 + 4, -1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderMiniKnight(ctx, e, ink) {
    const cx = e.x + e.width * 0.5;
    const bottom = e.y + e.height;
    ctx.save();
    ctx.translate(cx, bottom);

    // Armored helmet body
    ctx.fillStyle = e.damageTimer > 0 ? '#fda4af' : '#94a3b8';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.fillRect(-13, -e.height + 6, 26, e.height - 8);
    ctx.strokeRect(-13, -e.height + 6, 26, e.height - 8);

    // Plume
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-e.facing * 2, -e.height + 4, 7, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    // Visor slit
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(e.facing > 0 ? -2 : -10, -e.height + 14, 12, 5);

    // Shield when defending
    if (e.shielding) {
      const sx = e.facing > 0 ? 9 : -19;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx, -e.height + 14, 10, 20);
      ctx.strokeRect(sx, -e.height + 14, 10, 20);
    } else if (e.aiState === AI_STATES.ATTACK) {
      // Sword lunge!
      ctx.fillStyle = '#e2e8f0';
      const swx = e.facing > 0 ? 12 : -30;
      ctx.fillRect(swx, -e.height + 18, 18, 5);
      ctx.strokeRect(swx, -e.height + 18, 18, 5);
    }

    ctx.restore();
  }

  _renderBoomBot(ctx, e, ink) {
    const cx = e.x + e.width * 0.5;
    const cy = e.y + e.height * 0.5;
    ctx.save();
    ctx.translate(cx, cy);

    // Explosive blink warning during fuse countdown
    const blink = e.aiState === AI_STATES.ATTACK && Math.floor(e.fuseProgress * 16) % 2 === 0;
    ctx.fillStyle = blink ? '#ef4444' : e.damageTimer > 0 ? '#fda4af' : '#334155';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;

    // Bomb dome body
    ctx.beginPath();
    ctx.arc(0, -2, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fuse spark on top
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(4, -21);
    ctx.stroke();
    ctx.fillStyle = e.aiState === AI_STATES.ATTACK ? '#fde047' : '#fb923c';
    ctx.beginPath();
    ctx.arc(5, -22, blink ? 5 : 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Angry glowing eye
    ctx.fillStyle = blink ? '#ffffff' : '#f97316';
    ctx.fillRect(e.facing * 3 - 5, -5, 10, 4);

    // Wheel
    ctx.beginPath();
    ctx.arc(0, 11, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();
    ctx.stroke();

    // Blast radius warning ring while priming
    if (e.aiState === AI_STATES.ATTACK) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.explosionRadius * (0.45 + e.fuseProgress * 0.55), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
