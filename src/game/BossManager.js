import { ANIM_STATES, CharacterAnimator } from './CharacterAnimator.js';
import { aabbIntersects } from './Collision.js';

export const BOSS_STATES = Object.freeze({
  DORMANT: 'dormant',
  INTRO: 'intro',
  IDLE: 'idle',
  TELEGRAPH_A: 'telegraph_a',
  ATTACK_A: 'attack_a',
  TELEGRAPH_B: 'telegraph_b',
  ATTACK_B: 'attack_b',
  VULNERABLE: 'vulnerable',
  DEFEATING: 'defeating',
  DEFEATED: 'defeated',
});

class BaseBoss {
  constructor(def) {
    this.id = def.id ?? `boss_${def.type}`;
    this.type = def.type || 'lava_titan';
    const defaultNames = {
      giant_troll: 'Giant Troll',
      lava_titan: 'Lava Titan',
      frost_beast: 'Frost Beast',
      shadow_king: 'Shadow King',
      iron_crusher: 'Iron Crusher',
      game_master: 'The Game Master',
    };
    this.name = def.name || defaultNames[this.type] || 'Boss';

    this.spawnX = def.x;
    this.spawnY = def.y;
    this.x = def.x;
    this.y = def.y;
    this.width = def.width ?? 76;
    this.height = def.height ?? 84;

    this.arenaMinX = def.arenaMinX ?? def.x - 320;
    this.arenaMaxX = def.arenaMaxX ?? def.x + 120;
    this.groundY = def.groundY ?? def.y + this.height;
    this.engageRange = def.engageRange ?? 430;

    this.maxHp = def.hp ?? 12;
    this.hp = this.maxHp;
    this.phase = 1;
    this.facing = -1;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;

    this.state = BOSS_STATES.DORMANT;
    this.stateTimer = 0;
    this.vulnerable = false;
    this.hitsInWindow = 0;
    this.damageFlash = 0;
    this.patternToggle = 0;
    this.active = false;
    this.defeated = false;
    this.rewardGranted = false;

    this.animator = new CharacterAnimator();
  }

  reset() {
    this.x = this.spawnX;
    this.y = this.groundY - this.height;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;
    this.facing = -1;
    this.hp = this.maxHp;
    this.phase = 1;
    this.state = BOSS_STATES.DORMANT;
    this.stateTimer = 0;
    this.vulnerable = false;
    this.hitsInWindow = 0;
    this.damageFlash = 0;
    this.patternToggle = 0;
    this.active = false;
    this.defeated = false;
    this.rewardGranted = false;
    this.animator.reset();
  }

  takeDamage(amount = 1, callbacks = {}) {
    if (this.state === BOSS_STATES.DORMANT || this.state === BOSS_STATES.DEFEATING || this.defeated) {
      return 'ignored';
    }
    if (!this.vulnerable) {
      if (callbacks.onBossBlocked) callbacks.onBossBlocked(this);
      return 'blocked';
    }

    this.hp = Math.max(0, this.hp - amount);
    this.damageFlash = 0.22;
    this.hitsInWindow++;

    if (this.hp <= Math.ceil(this.maxHp * 0.5) && this.phase === 1) {
      this.phase = 2;
      if (callbacks.onBossPhase2) callbacks.onBossPhase2(this);
    }

    if (this.hp <= 0) {
      this.vulnerable = false;
      this.vx = 0;
      this.vy = 0;
      this.state = BOSS_STATES.DEFEATING;
      this.stateTimer = 1.25;
      this.animator.setState(ANIM_STATES.DEATH);
      if (callbacks.onBossDefeating) callbacks.onBossDefeating(this);
      return 'killed';
    }

    if (callbacks.onBossHit) callbacks.onBossHit(this);

    // End vulnerable window early if player already landed 4 clean hits
    if (this.hitsInWindow >= 4) {
      this.vulnerable = false;
      this.state = BOSS_STATES.IDLE;
      this.stateTimer = 0.45;
    }
    return 'hit';
  }

  update(dt, player, projectiles, callbacks) {
    if (this.defeated) return;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt);

    const cx = this.x + this.width * 0.5;
    const px = player.x + player.width * 0.5;

    if (this.state === BOSS_STATES.DORMANT) {
      if (!player.dead && Math.abs(px - cx) <= this.engageRange && player.x >= this.arenaMinX - 80) {
        this.active = true;
        this.state = BOSS_STATES.INTRO;
        this.stateTimer = 0.85;
        if (callbacks.onBossStart) callbacks.onBossStart(this);
      }
      return;
    }

    if (this.state === BOSS_STATES.DEFEATING) {
      this.stateTimer -= dt;
      this.animator.setState(ANIM_STATES.DEATH);
      this.animator.update(dt);
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.DEFEATED;
        this.defeated = true;
        this.active = false;
        if (!this.rewardGranted) {
          this.rewardGranted = true;
          player.healFull();
          if (callbacks.onBossDefeated) callbacks.onBossDefeated(this);
        }
      }
      return;
    }

    this.stateTimer = Math.max(0, this.stateTimer - dt);
    this._updateBossAI(dt, player, projectiles, callbacks);

    // Apply gravity & arena clamping
    if (!this.onGround || this.vy < 0) {
      this.vy = Math.min(920, this.vy + 1650 * dt);
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.x < this.arenaMinX) {
      this.x = this.arenaMinX;
      this.vx = 0;
    } else if (this.x + this.width > this.arenaMaxX) {
      this.x = this.arenaMaxX - this.width;
      this.vx = 0;
    }

    if (this.y + this.height >= this.groundY) {
      const landed = !this.onGround && this.vy > 180;
      this.y = this.groundY - this.height;
      this.vy = 0;
      this.onGround = true;
      if (landed && this._onArenaLand) {
        this._onArenaLand(projectiles, callbacks);
      }
    } else {
      this.onGround = false;
    }

    this.animator.resolveFromCharacter({
      dead: false,
      damageTimer: this.damageFlash,
      attackTimer: this.state === BOSS_STATES.ATTACK_A || this.state === BOSS_STATES.ATTACK_B ? 0.1 : 0,
      onGround: this.onGround,
      vx: this.vx,
      vy: this.vy,
    });
    this.animator.update(dt);
  }

  _updateBossAI() {}
}

/**
 * BOSS 1: LAVA TITAN
 * Patterns: (A) Magma Orb Volley, (B) Titan Leap Slam + Dual Lava Waves -> Vulnerable Core Exposure.
 */
export class LavaTitanBoss extends BaseBoss {
  constructor(def) {
    super({ width: 76, height: 84, hp: 12, name: 'Lava Titan', ...def });
    this._pendingSlam = false;
  }

  reset() {
    super.reset();
    this._pendingSlam = false;
  }

  _updateBossAI(dt, player, projectiles, callbacks) {
    const cx = this.x + this.width * 0.5;
    const px = player.x + player.width * 0.5;

    if (this.state === BOSS_STATES.INTRO) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.5;
      }
      return;
    }

    if (this.state === BOSS_STATES.IDLE) {
      this.vulnerable = false;
      this.vx = 0;
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.patternToggle = (this.patternToggle + 1) % 2;
        if (this.patternToggle === 0) {
          this.state = BOSS_STATES.TELEGRAPH_A;
          this.stateTimer = this.phase === 2 ? 0.5 : 0.68;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'MAGMA VOLLEY!');
        } else {
          this.state = BOSS_STATES.TELEGRAPH_B;
          this.stateTimer = this.phase === 2 ? 0.52 : 0.7;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'TITAN SLAM!');
        }
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_A) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_A;
        this.stateTimer = 0.55;
        const count = this.phase === 2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) * 0.5) * 95;
          projectiles.spawn({
            kind: 'magma_orb',
            x: cx - 10,
            y: this.y + 18,
            width: 20,
            height: 20,
            vx: this.facing * 175 + spread,
            vy: -430 - i * 35,
            gravity: 960,
            maxLife: 2.8,
          });
        }
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_A) {
      if (this.stateTimer <= 0) {
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.2 : 2.6;
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_B) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_B;
        this.stateTimer = 1.4;
        this._pendingSlam = true;
        this.vy = -590;
        this.vx = Math.max(-220, Math.min(220, (px - cx) * 1.15));
        this.onGround = false;
      }
    } else if (this.state === BOSS_STATES.ATTACK_B) {
      if (!this._pendingSlam && this.stateTimer <= 0) {
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.2 : 2.6;
      }
    } else if (this.state === BOSS_STATES.VULNERABLE) {
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.vulnerable = false;
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = this.phase === 2 ? 0.35 : 0.6;
      }
    }
  }

  _onArenaLand(projectiles, callbacks) {
    if (!this._pendingSlam) return;
    this._pendingSlam = false;
    this.vx = 0;
    this.stateTimer = 0.35;
    const speed = this.phase === 2 ? 290 : 230;
    projectiles.spawn({
      kind: 'lava_wave',
      x: this.x - 10,
      y: this.groundY - 24,
      width: 26,
      height: 24,
      vx: -speed,
      vy: 0,
      groundSkim: true,
      maxLife: 1.8,
      deflectable: false,
    });
    projectiles.spawn({
      kind: 'lava_wave',
      x: this.x + this.width - 14,
      y: this.groundY - 24,
      width: 26,
      height: 24,
      vx: speed,
      vy: 0,
      groundSkim: true,
      maxLife: 1.8,
      deflectable: false,
    });
    if (callbacks.onBossSlam) callbacks.onBossSlam(this);
  }
}

/**
 * BOSS 2: IRON CRUSHER
 * Patterns: (A) Hydraulic Arena Dash, (B) Saw Gear Barrage + Phase 2 Sky Drop -> Overheated Exhaust (Vulnerable).
 */
export class IronCrusherBoss extends BaseBoss {
  constructor(def) {
    super({ width: 82, height: 86, hp: 14, name: 'Iron Crusher', ...def });
    this._dashDir = -1;
    this._pendingDrop = false;
  }

  reset() {
    super.reset();
    this._dashDir = -1;
    this._pendingDrop = false;
  }

  _updateBossAI(dt, player, projectiles, callbacks) {
    const cx = this.x + this.width * 0.5;
    const px = player.x + player.width * 0.5;

    if (this.state === BOSS_STATES.INTRO) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.45;
      }
      return;
    }

    if (this.state === BOSS_STATES.IDLE) {
      this.vulnerable = false;
      this.vx = 0;
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.patternToggle = (this.patternToggle + 1) % 2;
        if (this.patternToggle === 0) {
          this.state = BOSS_STATES.TELEGRAPH_A;
          this.stateTimer = this.phase === 2 ? 0.5 : 0.68;
          this._dashDir = px >= cx ? 1 : -1;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'HYPER CHARGE!');
        } else {
          this.state = BOSS_STATES.TELEGRAPH_B;
          this.stateTimer = this.phase === 2 ? 0.48 : 0.62;
          if (callbacks.onBossTelegraph) {
            callbacks.onBossTelegraph(this, this.phase === 2 ? 'CRUSH & SAWS!' : 'SAW BARRAGE!');
          }
        }
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_A) {
      this.facing = this._dashDir;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_A;
        this.stateTimer = this.phase === 2 ? 0.8 : 0.9;
        this.vx = this._dashDir * (this.phase === 2 ? 410 : 340);
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_A) {
      if (this.x <= this.arenaMinX + 4 && this._dashDir < 0) {
        this._dashDir = 1;
        this.vx = Math.abs(this.vx);
      } else if (this.x + this.width >= this.arenaMaxX - 4 && this._dashDir > 0) {
        this._dashDir = -1;
        this.vx = -Math.abs(this.vx);
      }
      if (this.stateTimer <= 0) {
        this.vx = 0;
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.25 : 2.6;
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_B) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_B;
        if (this.phase === 2) {
          this._pendingDrop = true;
          this.vy = -560;
          this.vx = Math.max(-240, Math.min(240, (px - cx) * 1.25));
          this.onGround = false;
          this.stateTimer = 1.3;
        } else {
          this.stateTimer = 0.55;
        }

        const shots = this.phase === 2 ? 4 : 3;
        for (let i = 0; i < shots; i++) {
          const angleY = -80 + i * 55;
          projectiles.spawn({
            kind: 'gear_shot',
            x: cx - 10,
            y: this.y + 28,
            width: 20,
            height: 20,
            vx: this.facing * (230 + i * 35),
            vy: angleY,
            maxLife: 2.6,
          });
        }
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_B) {
      if (!this._pendingDrop && this.stateTimer <= 0) {
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.25 : 2.6;
      }
    } else if (this.state === BOSS_STATES.VULNERABLE) {
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.vulnerable = false;
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = this.phase === 2 ? 0.35 : 0.55;
      }
    }
  }

  _onArenaLand(projectiles, callbacks) {
    if (!this._pendingDrop) return;
    this._pendingDrop = false;
    this.vx = 0;
    this.stateTimer = 0.32;
    projectiles.spawn({
      kind: 'shockwave',
      x: this.x - 10,
      y: this.groundY - 24,
      width: 26,
      height: 24,
      vx: -280,
      vy: 0,
      groundSkim: true,
      maxLife: 1.7,
      deflectable: false,
    });
    projectiles.spawn({
      kind: 'shockwave',
      x: this.x + this.width - 14,
      y: this.groundY - 24,
      width: 26,
      height: 24,
      vx: 280,
      vy: 0,
      groundSkim: true,
      maxLife: 1.7,
      deflectable: false,
    });
    if (callbacks.onBossSlam) callbacks.onBossSlam(this);
  }
}

/**
 * BOSS 1 (Lv 5): GIANT TROLL
 * Patterns: (A) Boulder Toss + Shockwave Club Slam, (B) Fake-out Retreat into Furious Charge -> Dizzy Vulnerable Window.
 */
export class GiantTrollBoss extends BaseBoss {
  constructor(def) {
    super({ width: 82, height: 88, hp: 10, name: 'Giant Troll', ...def });
    this._dashDir = -1;
    this._pendingSlam = false;
  }

  reset() {
    super.reset();
    this._dashDir = -1;
    this._pendingSlam = false;
  }

  _updateBossAI(_dt, player, projectiles, callbacks) {
    const cx = this.x + this.width * 0.5;
    const px = player.x + player.width * 0.5;

    if (this.state === BOSS_STATES.INTRO) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.5;
      }
      return;
    }

    if (this.state === BOSS_STATES.IDLE) {
      this.vulnerable = false;
      this.vx = 0;
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.patternToggle = (this.patternToggle + 1) % 2;
        if (this.patternToggle === 0) {
          this.state = BOSS_STATES.TELEGRAPH_A;
          this.stateTimer = this.phase === 2 ? 0.52 : 0.72;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'BOULDER TOSS!');
        } else {
          this.state = BOSS_STATES.TELEGRAPH_B;
          this.stateTimer = this.phase === 2 ? 0.48 : 0.68;
          this._dashDir = px >= cx ? 1 : -1;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'TROLL CHARGE!');
        }
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_A) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_A;
        this._pendingSlam = true;
        this.vy = -520;
        this.vx = this.facing * 95;
        this.onGround = false;
        this.stateTimer = 1.25;
        const count = this.phase === 2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          projectiles.spawn({
            kind: 'rock_boulder',
            x: cx - 12,
            y: this.y + 14,
            width: 24,
            height: 24,
            vx: this.facing * (185 + i * 75),
            vy: -430 - i * 45,
            gravity: 980,
            maxLife: 2.8,
          });
        }
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_A) {
      if (!this._pendingSlam && this.stateTimer <= 0) {
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.4 : 2.8;
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_B) {
      // Cheeky step backward fake-out before charging!
      this.vx = -this._dashDir * 55;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_B;
        this.stateTimer = this.phase === 2 ? 0.85 : 0.95;
        this.vx = this._dashDir * (this.phase === 2 ? 375 : 310);
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_B) {
      if (
        (this.x <= this.arenaMinX + 4 && this._dashDir < 0) ||
        (this.x + this.width >= this.arenaMaxX - 4 && this._dashDir > 0)
      ) {
        this.vx = 0;
        this.stateTimer = 0;
        if (callbacks.onBossSlam) callbacks.onBossSlam(this);
      }
      if (this.stateTimer <= 0) {
        this.vx = 0;
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.4 : 2.8;
      }
    } else if (this.state === BOSS_STATES.VULNERABLE) {
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.vulnerable = false;
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.5;
      }
    }
  }

  _onArenaLand(projectiles, callbacks) {
    if (!this._pendingSlam) return;
    this._pendingSlam = false;
    this.vx = 0;
    this.stateTimer = 0.28;
    projectiles.spawn({
      kind: 'shockwave',
      x: this.x - 10,
      y: this.groundY - 22,
      width: 24,
      height: 22,
      vx: -220,
      vy: 0,
      groundSkim: true,
      maxLife: 1.5,
      deflectable: false,
    });
    projectiles.spawn({
      kind: 'shockwave',
      x: this.x + this.width - 12,
      y: this.groundY - 22,
      width: 24,
      height: 22,
      vx: 220,
      vy: 0,
      groundSkim: true,
      maxLife: 1.5,
      deflectable: false,
    });
    if (callbacks.onBossSlam) callbacks.onBossSlam(this);
  }
}

/**
 * BOSS 3 (Lv 15): FROST BEAST
 * Patterns: (A) Triple Ice Shard Spread, (B) Blizzard Leap + Dual Frost Shockwaves -> Cracked Ice Core.
 */
export class FrostBeastBoss extends BaseBoss {
  constructor(def) {
    super({ width: 84, height: 84, hp: 12, name: 'Frost Beast', ...def });
    this._pendingSlam = false;
  }

  reset() {
    super.reset();
    this._pendingSlam = false;
  }

  _updateBossAI(_dt, player, projectiles, callbacks) {
    const cx = this.x + this.width * 0.5;
    const px = player.x + player.width * 0.5;

    if (this.state === BOSS_STATES.INTRO) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.45;
      }
      return;
    }

    if (this.state === BOSS_STATES.IDLE) {
      this.vulnerable = false;
      this.vx = 0;
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.patternToggle = (this.patternToggle + 1) % 2;
        if (this.patternToggle === 0) {
          this.state = BOSS_STATES.TELEGRAPH_A;
          this.stateTimer = this.phase === 2 ? 0.48 : 0.65;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'FROST SHARDS!');
        } else {
          this.state = BOSS_STATES.TELEGRAPH_B;
          this.stateTimer = this.phase === 2 ? 0.5 : 0.68;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'BLIZZARD POUNCE!');
        }
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_A) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_A;
        this.stateTimer = 0.55;
        const shots = this.phase === 2 ? 5 : 3;
        for (let i = 0; i < shots; i++) {
          const offset = i - (shots - 1) * 0.5;
          projectiles.spawn({
            kind: 'ice_shard',
            x: cx - 10,
            y: this.y + 32,
            width: 22,
            height: 14,
            vx: this.facing * (275 + Math.abs(offset) * 20),
            vy: offset * 75 - 25,
            maxLife: 2.3,
          });
        }
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_A) {
      if (this.stateTimer <= 0) {
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.2 : 2.6;
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_B) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_B;
        this._pendingSlam = true;
        this.vy = -610;
        this.vx = Math.max(-260, Math.min(260, (px - cx) * 1.25));
        this.onGround = false;
        this.stateTimer = 1.4;
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_B) {
      if (!this._pendingSlam && this.stateTimer <= 0) {
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.2 : 2.6;
      }
    } else if (this.state === BOSS_STATES.VULNERABLE) {
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.vulnerable = false;
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.42;
      }
    }
  }

  _onArenaLand(projectiles, callbacks) {
    if (!this._pendingSlam) return;
    this._pendingSlam = false;
    this.vx = 0;
    this.stateTimer = 0.3;
    const speed = this.phase === 2 ? 305 : 245;
    projectiles.spawn({
      kind: 'shockwave',
      x: this.x - 10,
      y: this.groundY - 22,
      width: 24,
      height: 22,
      vx: -speed,
      vy: 0,
      groundSkim: true,
      maxLife: 1.7,
      deflectable: false,
    });
    projectiles.spawn({
      kind: 'shockwave',
      x: this.x + this.width - 14,
      y: this.groundY - 22,
      width: 24,
      height: 22,
      vx: speed,
      vy: 0,
      groundSkim: true,
      maxLife: 1.7,
      deflectable: false,
    });
    if (callbacks.onBossSlam) callbacks.onBossSlam(this);
  }
}

/**
 * BOSS 4 (Lv 20): SHADOW KING
 * Patterns: (A) Shadow Blink Teleport + Radial Shadow Orbs, (B) Phantom Dash Strike -> Exhausted Vulnerable Crown.
 */
export class ShadowKingBoss extends BaseBoss {
  constructor(def) {
    super({ width: 72, height: 86, hp: 14, name: 'Shadow King', ...def });
    this._decoyX = null;
    this._dashDir = -1;
  }

  reset() {
    super.reset();
    this._decoyX = null;
    this._dashDir = -1;
  }

  _updateBossAI(_dt, player, projectiles, callbacks) {
    const cx = this.x + this.width * 0.5;
    const px = player.x + player.width * 0.5;

    if (this.state === BOSS_STATES.INTRO) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.45;
      }
      return;
    }

    if (this.state === BOSS_STATES.IDLE) {
      this.vulnerable = false;
      this._decoyX = null;
      this.vx = 0;
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.patternToggle = (this.patternToggle + 1) % 2;
        if (this.patternToggle === 0) {
          this.state = BOSS_STATES.TELEGRAPH_A;
          this.stateTimer = this.phase === 2 ? 0.46 : 0.62;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'SHADOW BLINK!');
        } else {
          this.state = BOSS_STATES.TELEGRAPH_B;
          this.stateTimer = this.phase === 2 ? 0.46 : 0.62;
          this._dashDir = px >= cx ? 1 : -1;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'PHANTOM SLASH!');
        }
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_A) {
      if (this.stateTimer <= 0) {
        this._decoyX = this.x;
        // Blink to the opposite side of the arena from the player!
        const mid = (this.arenaMinX + this.arenaMaxX) * 0.5;
        this.x = px > mid ? this.arenaMinX + 24 : this.arenaMaxX - this.width - 24;
        this.facing = px >= this.x + this.width * 0.5 ? 1 : -1;
        this.state = BOSS_STATES.ATTACK_A;
        this.stateTimer = 0.65;

        const newCx = this.x + this.width * 0.5;
        const orbCount = this.phase === 2 ? 5 : 3;
        for (let i = 0; i < orbCount; i++) {
          const ang = -0.35 + (i / Math.max(1, orbCount - 1)) * 0.7;
          const speed = 250 + (this.phase === 2 ? 45 : 0);
          projectiles.spawn({
            kind: 'shadow_orb',
            x: newCx - 9,
            y: this.y + 30,
            width: 18,
            height: 18,
            vx: this.facing * Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed - 35,
            maxLife: 2.5,
          });
        }
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_A) {
      if (this.stateTimer <= 0) {
        this._decoyX = null;
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.1 : 2.5;
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_B) {
      this.facing = this._dashDir;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_B;
        this.stateTimer = 0.72;
        this.vx = this._dashDir * (this.phase === 2 ? 430 : 350);
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_B) {
      if (this.stateTimer <= 0) {
        this.vx = 0;
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.1 : 2.5;
      }
    } else if (this.state === BOSS_STATES.VULNERABLE) {
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.vulnerable = false;
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.4;
      }
    }
  }
}

/**
 * BOSS 6 (Lv 30 FINAL BOSS): THE GAME MASTER
 * Patterns: (A) Chaos Bolt Matrix + Reality Twist (brief reverse controls or gravity toggle),
 *           (B) Dimensional Warp Slam + Dual Glitch Waves -> Glitch Core Vulnerability.
 */
export class GameMasterBoss extends BaseBoss {
  constructor(def) {
    super({ width: 88, height: 92, hp: 18, name: 'The Game Master', ...def });
    this._pendingSlam = false;
    this._twistToggle = 0;
  }

  reset() {
    super.reset();
    this._pendingSlam = false;
    this._twistToggle = 0;
  }

  _updateBossAI(_dt, player, projectiles, callbacks) {
    const cx = this.x + this.width * 0.5;
    const px = player.x + player.width * 0.5;

    if (this.state === BOSS_STATES.INTRO) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.45;
      }
      return;
    }

    if (this.state === BOSS_STATES.IDLE) {
      this.vulnerable = false;
      this.vx = 0;
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.patternToggle = (this.patternToggle + 1) % 2;
        if (this.patternToggle === 0) {
          this.state = BOSS_STATES.TELEGRAPH_A;
          this.stateTimer = this.phase === 2 ? 0.46 : 0.62;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'REALITY HACK!');
        } else {
          this.state = BOSS_STATES.TELEGRAPH_B;
          this.stateTimer = this.phase === 2 ? 0.48 : 0.64;
          if (callbacks.onBossTelegraph) callbacks.onBossTelegraph(this, 'GLITCH DROP!');
        }
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_A) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_A;
        this.stateTimer = 0.62;

        // Fire Chaos Bolts
        const count = this.phase === 2 ? 5 : 4;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) * 0.5) * 70;
          projectiles.spawn({
            kind: 'chaos_bolt',
            x: cx - 10,
            y: this.y + 26,
            width: 20,
            height: 20,
            vx: this.facing * 245 + spread * 0.45,
            vy: spread - 40,
            maxLife: 2.5,
          });
        }

        // Trigger a short, fair Reality Twist (reverse controls OR low gravity)
        if (callbacks.onBossRealityTwist) {
          this._twistToggle = (this._twistToggle + 1) % 2;
          callbacks.onBossRealityTwist(this, this._twistToggle === 0 ? 'reverse_controls' : 'low_gravity');
        }
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_A) {
      if (this.stateTimer <= 0) {
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.3 : 2.6;
      }
    } else if (this.state === BOSS_STATES.TELEGRAPH_B) {
      this.facing = px >= cx ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = BOSS_STATES.ATTACK_B;
        this._pendingSlam = true;
        this.vy = -640;
        this.vx = Math.max(-280, Math.min(280, (px - cx) * 1.35));
        this.onGround = false;
        this.stateTimer = 1.4;
        if (callbacks.onBossAttack) callbacks.onBossAttack(this);
      }
    } else if (this.state === BOSS_STATES.ATTACK_B) {
      if (!this._pendingSlam && this.stateTimer <= 0) {
        this.vulnerable = true;
        this.hitsInWindow = 0;
        this.state = BOSS_STATES.VULNERABLE;
        this.stateTimer = this.phase === 2 ? 2.3 : 2.6;
      }
    } else if (this.state === BOSS_STATES.VULNERABLE) {
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.vulnerable = false;
        this.state = BOSS_STATES.IDLE;
        this.stateTimer = 0.4;
      }
    }
  }

  _onArenaLand(projectiles, callbacks) {
    if (!this._pendingSlam) return;
    this._pendingSlam = false;
    this.vx = 0;
    this.stateTimer = 0.28;
    const speed = this.phase === 2 ? 320 : 260;
    projectiles.spawn({
      kind: 'glitch_wave',
      x: this.x - 10,
      y: this.groundY - 24,
      width: 26,
      height: 24,
      vx: -speed,
      vy: 0,
      groundSkim: true,
      maxLife: 1.8,
      deflectable: false,
    });
    projectiles.spawn({
      kind: 'glitch_wave',
      x: this.x + this.width - 14,
      y: this.groundY - 24,
      width: 26,
      height: 24,
      vx: speed,
      vy: 0,
      groundSkim: true,
      maxLife: 1.8,
      deflectable: false,
    });
    if (callbacks.onBossSlam) callbacks.onBossSlam(this);
  }
}

export class BossManager {
  constructor(defs = []) {
    this.bosses = defs.map((d) => {
      switch (d.type) {
        case 'giant_troll':
          return new GiantTrollBoss(d);
        case 'frost_beast':
          return new FrostBeastBoss(d);
        case 'shadow_king':
          return new ShadowKingBoss(d);
        case 'iron_crusher':
          return new IronCrusherBoss(d);
        case 'game_master':
          return new GameMasterBoss(d);
        case 'lava_titan':
        default:
          return new LavaTitanBoss(d);
      }
    });
  }

  reset() {
    for (let i = 0; i < this.bosses.length; i++) {
      this.bosses[i].reset();
    }
  }

  getActiveBoss() {
    for (let i = 0; i < this.bosses.length; i++) {
      const b = this.bosses[i];
      if (b.active && !b.defeated) return b;
    }
    return null;
  }

  hasPendingBoss() {
    for (let i = 0; i < this.bosses.length; i++) {
      if (!this.bosses[i].defeated) return true;
    }
    return false;
  }

  update(dt, player, projectiles, callbacks = {}) {
    const attackBox = player.getAttackHitbox();

    for (let i = 0; i < this.bosses.length; i++) {
      const boss = this.bosses[i];
      if (boss.defeated) continue;

      boss.update(dt, player, projectiles, callbacks);

      if (!boss.active || boss.defeated || boss.state === BOSS_STATES.DEFEATING || player.dead) {
        continue;
      }

      // Check melee attack hit
      if (attackBox && !player.attackHitTargets.has(boss.id) && aabbIntersects(attackBox, boss)) {
        player.attackHitTargets.add(boss.id);
        boss.takeDamage(1, callbacks);
        continue;
      }

      // Check deflected player projectiles vs boss
      for (let pIdx = 0; pIdx < projectiles.items.length; pIdx++) {
        const proj = projectiles.items[pIdx];
        if (!proj.active || !proj.fromPlayer) continue;
        if (aabbIntersects(proj, boss)) {
          proj.active = false;
          boss.takeDamage(1, callbacks);
        }
      }

      if (boss.defeated || boss.state === BOSS_STATES.DEFEATING) continue;

      // Stomp or contact damage
      if (aabbIntersects(player, boss)) {
        const playerBottom = player.y + player.height;
        const stompZone = boss.y + boss.height * 0.34;
        if (player.vy > 40 && playerBottom <= stompZone + 14) {
          if (boss.vulnerable) {
            boss.takeDamage(1, callbacks);
          } else if (callbacks.onBossBlocked) {
            callbacks.onBossBlocked(boss);
          }
          player.vy = -490;
          player.hasJumped = true;
        } else if (player.invulnTimer <= 0) {
          const knockDir = player.x + player.width * 0.5 >= boss.x + boss.width * 0.5 ? 1 : -1;
          if (callbacks.onPlayerDamaged) {
            callbacks.onPlayerDamaged(1, knockDir, 'BOSS HIT!');
          }
        }
      }
    }
  }

  render(ctx, camera) {
    const ink = '#1e293b';
    for (let i = 0; i < this.bosses.length; i++) {
      const b = this.bosses[i];
      if (b.defeated) continue;
      if (!camera.isVisible(b.x - 40, b.y - 40, b.width + 80, b.height + 80)) continue;

      if (b.animator.drawSpriteIfAvailable(ctx, b.x, b.y, b.width, b.height, b.facing)) {
        continue;
      }

      ctx.save();
      if (b.state === BOSS_STATES.DEFEATING) {
        ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
        ctx.globalAlpha = Math.max(0.25, b.stateTimer / 1.25);
      }

      if (b.type === 'giant_troll') {
        this._renderGiantTroll(ctx, b, ink);
      } else if (b.type === 'frost_beast') {
        this._renderFrostBeast(ctx, b, ink);
      } else if (b.type === 'shadow_king') {
        this._renderShadowKing(ctx, b, ink);
      } else if (b.type === 'game_master') {
        this._renderGameMaster(ctx, b, ink);
      } else if (b.type === 'lava_titan') {
        this._renderLavaTitan(ctx, b, ink);
      } else {
        this._renderIronCrusher(ctx, b, ink);
      }

      // Telegraph aura / Vulnerable tag
      if (b.state === BOSS_STATES.TELEGRAPH_A || b.state === BOSS_STATES.TELEGRAPH_B) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(b.x - 6, b.y - 6, b.width + 12, b.height + 12);
        ctx.setLineDash([]);
      } else if (b.vulnerable) {
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.font = '700 14px Fredoka, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('HIT CORE!', b.x + b.width * 0.5, b.y - 12);
        ctx.fillText('HIT CORE!', b.x + b.width * 0.5, b.y - 12);
      }

      ctx.restore();
    }
  }

  _renderGiantTroll(ctx, b, ink) {
    const cx = b.x + b.width * 0.5;
    const bottom = b.y + b.height;
    ctx.save();
    ctx.translate(cx, bottom);

    // Big mossy forest troll silhouette
    ctx.fillStyle = b.damageFlash > 0 ? '#ffffff' : b.phase === 2 ? '#15803d' : '#16a34a';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, -40, 38, Math.PI, 0);
    ctx.lineTo(38, 0);
    ctx.lineTo(-38, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tusks & nose
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.lineTo(-12, -36);
    ctx.lineTo(-7, -24);
    ctx.moveTo(16, -24);
    ctx.lineTo(12, -36);
    ctx.lineTo(7, -24);
    ctx.fill();
    ctx.stroke();

    // Glowing dizzy belly core when vulnerable
    if (b.vulnerable) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -18, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Wooden club
    ctx.fillStyle = '#92400e';
    ctx.fillRect(b.facing * 26 - 6, -54, 12, 42);
    ctx.strokeRect(b.facing * 26 - 6, -54, 12, 42);

    // Angry eyes
    ctx.fillStyle = b.vulnerable ? '#fde047' : '#ef4444';
    ctx.fillRect(b.facing * 4 - 14, -64, 9, 7);
    ctx.fillRect(b.facing * 4 + 5, -64, 9, 7);

    ctx.restore();
  }

  _renderFrostBeast(ctx, b, ink) {
    const cx = b.x + b.width * 0.5;
    const bottom = b.y + b.height;
    ctx.save();
    ctx.translate(cx, bottom);

    ctx.fillStyle = b.damageFlash > 0 ? '#ffffff' : b.phase === 2 ? '#0284c7' : '#38bdf8';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-38, 0);
    ctx.lineTo(-42, -50);
    ctx.lineTo(-22, -b.height);
    ctx.lineTo(0, -b.height + 8);
    ctx.lineTo(22, -b.height);
    ctx.lineTo(42, -50);
    ctx.lineTo(38, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ice shoulder spikes
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(-36, -58);
    ctx.lineTo(-48, -80);
    ctx.lineTo(-20, -70);
    ctx.moveTo(36, -58);
    ctx.lineTo(48, -80);
    ctx.lineTo(20, -70);
    ctx.fill();
    ctx.stroke();

    if (b.vulnerable) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -34, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(b.facing * 5 - 16, -62, 10, 7);
    ctx.fillRect(b.facing * 5 + 6, -62, 10, 7);
    ctx.restore();
  }

  _renderShadowKing(ctx, b, ink) {
    const cx = b.x + b.width * 0.5;
    const bottom = b.y + b.height;

    if (b._decoyX !== null) {
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(b._decoyX + 8, b.y + 8, b.width - 16, b.height - 12);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, bottom);

    // Floating phantom cloak
    ctx.fillStyle = b.damageFlash > 0 ? '#ffffff' : b.phase === 2 ? '#581c87' : '#312e81';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-34, -4);
    ctx.lineTo(-26, -b.height + 16);
    ctx.lineTo(0, -b.height);
    ctx.lineTo(26, -b.height + 16);
    ctx.lineTo(34, -4);
    ctx.lineTo(14, -14);
    ctx.lineTo(0, -2);
    ctx.lineTo(-14, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shadow Crown
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-18, -b.height + 14);
    ctx.lineTo(-18, -b.height - 4);
    ctx.lineTo(-6, -b.height + 6);
    ctx.lineTo(0, -b.height - 8);
    ctx.lineTo(6, -b.height + 6);
    ctx.lineTo(18, -b.height - 4);
    ctx.lineTo(18, -b.height + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing eyes + core
    ctx.fillStyle = b.vulnerable ? '#4ade80' : '#f43f5e';
    ctx.beginPath();
    ctx.arc(b.facing * 5 - 9, -56, 4.5, 0, Math.PI * 2);
    ctx.arc(b.facing * 5 + 9, -56, 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (b.vulnerable) {
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(0, -32, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderGameMaster(ctx, b, ink) {
    const cx = b.x + b.width * 0.5;
    const bottom = b.y + b.height;
    const pulse = Math.sin(performance.now() * 0.008) * 4;
    ctx.save();
    ctx.translate(cx, bottom);

    // Floating Chaos Aura Ring
    ctx.strokeStyle = b.phase === 2 ? '#ec4899' : '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -46 + pulse, 42, 0, Math.PI * 2);
    ctx.stroke();

    // Geometric Cosmic Boss Body
    ctx.fillStyle = b.damageFlash > 0 ? '#ffffff' : b.phase === 2 ? '#86198f' : '#312e81';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, -b.height - 4 + pulse);
    ctx.lineTo(38, -56 + pulse);
    ctx.lineTo(28, -4);
    ctx.lineTo(-28, -4);
    ctx.lineTo(-38, -56 + pulse);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Master Mask Eyes
    ctx.fillStyle = b.vulnerable ? '#4ade80' : '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(b.facing * 4 - 20, -64 + pulse);
    ctx.lineTo(b.facing * 4 - 4, -56 + pulse);
    ctx.lineTo(b.facing * 4 - 16, -50 + pulse);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(b.facing * 4 + 20, -64 + pulse);
    ctx.lineTo(b.facing * 4 + 4, -56 + pulse);
    ctx.lineTo(b.facing * 4 + 16, -50 + pulse);
    ctx.closePath();
    ctx.fill();

    // Glitch Core when vulnerable
    if (b.vulnerable) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -28 + pulse, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderLavaTitan(ctx, b, ink) {
    const cx = b.x + b.width * 0.5;
    const bottom = b.y + b.height;
    ctx.save();
    ctx.translate(cx, bottom);

    const armorColor = b.damageFlash > 0 ? '#ffffff' : b.phase === 2 ? '#7f1d1d' : '#44403c';
    ctx.fillStyle = armorColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;

    // Massive volcanic torso
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.lineTo(-40, -56);
    ctx.lineTo(-22, -b.height);
    ctx.lineTo(22, -b.height);
    ctx.lineTo(40, -56);
    ctx.lineTo(36, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Molten horns
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-24, -b.height);
    ctx.lineTo(-34, -b.height - 16);
    ctx.lineTo(-10, -b.height);
    ctx.moveTo(24, -b.height);
    ctx.lineTo(34, -b.height - 16);
    ctx.lineTo(10, -b.height);
    ctx.fill();
    ctx.stroke();

    // Exposed core when vulnerable, sealed obsidian plate otherwise
    if (b.vulnerable) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -36, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ea580c';
      ctx.stroke();
    } else {
      ctx.fillStyle = '#292524';
      ctx.fillRect(-14, -46, 28, 20);
      ctx.strokeRect(-14, -46, 28, 20);
    }

    // Glowing magma eyes
    ctx.fillStyle = b.state === BOSS_STATES.TELEGRAPH_A || b.state === BOSS_STATES.TELEGRAPH_B ? '#fde047' : '#fb923c';
    ctx.fillRect(b.facing * 5 - 16, -68, 10, 7);
    ctx.fillRect(b.facing * 5 + 6, -68, 10, 7);

    ctx.restore();
  }

  _renderIronCrusher(ctx, b, ink) {
    const cx = b.x + b.width * 0.5;
    const bottom = b.y + b.height;
    ctx.save();
    ctx.translate(cx, bottom);

    // Armored steel chassis
    ctx.fillStyle = b.damageFlash > 0 ? '#ffffff' : b.phase === 2 ? '#991b1b' : '#475569';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.fillRect(-38, -b.height + 10, 76, b.height - 18);
    ctx.strokeRect(-38, -b.height + 10, 76, b.height - 18);

    // Exposed glowing reactor hatch when overheated (vulnerable)
    if (b.vulnerable) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-18, -b.height - 4, 36, 16);
      ctx.strokeRect(-18, -b.height - 4, 36, 16);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-20, -b.height + 4, 40, 8);
      ctx.strokeRect(-20, -b.height + 4, 40, 8);
    }

    // Cyclops visor scanner
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-26, -60, 52, 16);
    ctx.fillStyle = b.vulnerable ? '#4ade80' : '#ef4444';
    ctx.beginPath();
    ctx.arc(b.facing * 10, -52, 6, 0, Math.PI * 2);
    ctx.fill();

    // Heavy crusher treads
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-40, -14, 80, 14);
    ctx.fillStyle = '#cbd5e1';
    for (let wx = -28; wx <= 28; wx += 28) {
      ctx.beginPath();
      ctx.arc(wx, -7, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
