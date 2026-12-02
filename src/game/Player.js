import { SKIN_DEFS } from './CampaignConfig.js';
import { ANIM_STATES, CharacterAnimator } from './CharacterAnimator.js';

/**
 * Cartoon Player Character with smooth squash-and-stretch animations,
 * strict ground-only jumping (zero double jumps), melee attack, damage/HP,
 * and state-driven CharacterAnimator.
 */
export class Player {
  constructor(x = 80, y = 300) {
    this.width = 32;
    this.height = 40;

    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;

    this.onGround = false;
    this.hasJumped = false;
    this.standingPlatform = null;
    this.gravityScale = 1;
    this.surfaceFriction = 1;
    this.windForceX = 0;
    this.windForceY = 0;
    this.facing = 1; // 1 right, -1 left

    // Health & Combat state
    this.maxHp = 3;
    this.hp = this.maxHp;
    this.invulnTimer = 0;
    this.damageTimer = 0;
    this.attackTimer = 0;
    this.attackDuration = 0.22;
    this.attackCooldown = 0;
    this.attackCooldownDuration = 0.3;
    this.attackHitTargets = new Set();

    // Death & Respawn state
    this.dead = false;
    this.deathTimer = 0;
    this.deathSpin = 0;
    this.spawnPopTimer = 0;

    // Troll Event status modifiers
    this.controlsReversedTimer = 0;
    this.trollGravityTimer = 0;
    this.trollGravityScale = 1;
    this.fakeDeathArmed = false;

    // Cartoon animation & Skin state
    this.skinId = 'sky_bean';
    this.hasGoldenMallet = false;
    this.animator = new CharacterAnimator();
    this.scaleX = 1;
    this.scaleY = 1;
    this.walkCycle = 0;
    this.blinkTimer = 2.4;
    this.isBlinking = false;
  }

  setSkin(skinId) {
    this.skinId = skinId || 'sky_bean';
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.hasJumped = false;
    this.standingPlatform = null;
    this.gravityScale = 1;
    this.surfaceFriction = 1;
    this.windForceX = 0;
    this.windForceY = 0;
    this.controlsReversedTimer = 0;
    this.trollGravityTimer = 0;
    this.trollGravityScale = 1;
    this.fakeDeathArmed = false;
    this.hp = this.maxHp;
    this.invulnTimer = 0;
    this.damageTimer = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.attackHitTargets.clear();
    this.dead = false;
    this.deathTimer = 0;
    this.deathSpin = 0;
    this.spawnPopTimer = 0.25;
    this.animator.reset();
    this.scaleX = 1.25;
    this.scaleY = 0.75;
  }

  /**
   * Strict ground check: prevents any double jumping in mid-air.
   */
  canJump() {
    return !this.dead && this.onGround === true && !this.hasJumped;
  }

  performJump(jumpVelocity) {
    if (!this.canJump()) return false;
    this.vy = -jumpVelocity;
    this.onGround = false;
    this.hasJumped = true;
    this.standingPlatform = null;
    this.scaleX = 0.76;
    this.scaleY = 1.28;
    return true;
  }

  performBounce(bounceVelocity) {
    this.vy = -bounceVelocity;
    this.onGround = false;
    this.hasJumped = true; // Must touch ground again before normal jump
    this.standingPlatform = null;
    this.scaleX = 0.7;
    this.scaleY = 1.36;
  }

  applyJumpCut(multiplier) {
    if (this.vy < -140) {
      this.vy *= multiplier;
    }
  }

  triggerLandSquash(impactVy) {
    const strength = Math.min(0.32, impactVy / 2200);
    this.scaleX = 1 + strength;
    this.scaleY = 1 - strength * 0.85;
  }

  canAttack() {
    return !this.dead && this.attackCooldown <= 0 && this.attackTimer <= 0;
  }

  performAttack() {
    if (!this.canAttack()) return false;
    this.attackTimer = this.attackDuration;
    this.attackCooldown = this.attackCooldownDuration;
    this.attackHitTargets.clear();
    this.scaleX = 1.18;
    this.scaleY = 0.88;
    return true;
  }

  getAttackHitbox() {
    if (this.dead || this.attackTimer <= 0) return null;
    const reach = 38;
    return {
      x: this.facing >= 0 ? this.x + this.width - 4 : this.x - reach + 4,
      y: this.y + 4,
      width: reach,
      height: this.height - 6,
    };
  }

  takeDamage(amount = 1, knockbackDir = 0) {
    if (this.dead || this.invulnTimer > 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) {
      this.triggerDeath();
      return true;
    }
    this.invulnTimer = 1.05;
    this.damageTimer = 0.28;
    this.attackTimer = 0;
    const dir = knockbackDir !== 0 ? Math.sign(knockbackDir) : -this.facing;
    this.vx = dir * 235;
    this.vy = -310;
    this.onGround = false;
    this.standingPlatform = null;
    this.scaleX = 1.24;
    this.scaleY = 0.78;
    return true;
  }

  healFull() {
    this.hp = this.maxHp;
  }

  triggerDeath() {
    if (this.dead) return;
    this.hp = 0;
    this.dead = true;
    this.deathTimer = 0.65;
    this.attackTimer = 0;
    this.damageTimer = 0;
    this.vx = -this.facing * 90;
    this.vy = -440;
    this.onGround = false;
    this.standingPlatform = null;
    this.scaleX = 1.2;
    this.scaleY = 0.8;
    this.animator.setState(ANIM_STATES.DEATH);
  }

  updateAnimation(dt, inputAxis) {
    if (inputAxis !== 0 && !this.dead) {
      this.facing = inputAxis > 0 ? 1 : -1;
    }

    if (this.onGround) {
      this.hasJumped = false;
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.damageTimer > 0) this.damageTimer = Math.max(0, this.damageTimer - dt);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.controlsReversedTimer > 0) {
      this.controlsReversedTimer = Math.max(0, this.controlsReversedTimer - dt);
    }
    if (this.trollGravityTimer > 0) {
      this.trollGravityTimer = Math.max(0, this.trollGravityTimer - dt);
      if (this.trollGravityTimer === 0) {
        this.trollGravityScale = 1;
      }
    }

    if (this.spawnPopTimer > 0) {
      this.spawnPopTimer = Math.max(0, this.spawnPopTimer - dt);
    }

    // Resolve animation state & advance frame clock
    this.animator.resolveFromCharacter(this);
    this.animator.update(dt);

    // Springy squash & stretch recovery toward (1, 1)
    const springLerp = 1 - Math.exp(-15 * dt);
    this.scaleX += (1 - this.scaleX) * springLerp;
    this.scaleY += (1 - this.scaleY) * springLerp;

    if (this.dead) {
      this.deathSpin += dt * 11 * this.facing;
      return;
    }

    // Walk cycle animation
    if (this.onGround && Math.abs(this.vx) > 25) {
      this.walkCycle += dt * (Math.abs(this.vx) * 0.055);
    } else {
      this.walkCycle = 0;
    }

    // Occasional cartoon blink
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      if (this.isBlinking) {
        this.isBlinking = false;
        this.blinkTimer = 2.1 + Math.random() * 2.5;
      } else {
        this.isBlinking = true;
        this.blinkTimer = 0.11;
      }
    }
  }

  render(ctx) {
    if (this.animator.drawSpriteIfAvailable(ctx, this.x, this.y, this.width, this.height, this.facing)) {
      return;
    }

    // Brief flicker during post-damage invulnerability
    if (!this.dead && this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      this._renderCartoonRig(ctx);
      ctx.restore();
    } else {
      this._renderCartoonRig(ctx);
    }

    // Visual halo when controls are reversed
    if (!this.dead && this.controlsReversedTimer > 0) {
      ctx.save();
      ctx.fillStyle = '#f43f5e';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.font = '700 11px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = '<- REVERSED ->';
      ctx.strokeText(label, this.x + this.width * 0.5, this.y - 16);
      ctx.fillText(label, this.x + this.width * 0.5, this.y - 16);
      ctx.restore();
    }
  }

  _renderCartoonRig(ctx) {
    const cx = this.x + this.width * 0.5;
    const bottomY = this.y + this.height;

    ctx.save();
    // Anchor squash-and-stretch at the character's feet
    ctx.translate(cx, bottomY);
    if (this.dead) {
      ctx.translate(0, -this.height * 0.5);
      ctx.rotate(this.deathSpin);
      ctx.translate(0, this.height * 0.5);
    }
    ctx.scale(this.scaleX, this.scaleY);

    const w = this.width;
    const h = this.height;
    const ink = '#1e293b';

    const skin = SKIN_DEFS.find((s) => s.id === this.skinId) || SKIN_DEFS[0];

    // Little animated cartoon feet
    const stride = this.onGround ? Math.sin(this.walkCycle) * 5.5 : 3;
    const leftFootY = this.onGround ? Math.max(0, -Math.cos(this.walkCycle) * 3) : -2;
    const rightFootY = this.onGround ? Math.max(0, Math.cos(this.walkCycle) * 3) : 1;

    ctx.fillStyle = skin.bootColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;

    // Back foot
    this._drawRoundedRect(ctx, -10 - stride * 0.6, -7 - leftFootY, 10, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    // Front foot
    this._drawRoundedRect(ctx, 1 + stride * 0.6, -7 - rightFootY, 10, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    // Springy leaf/tuft antenna on top of head
    const tuftLean = -this.vx * 0.015;
    if (skin.accessory !== 'crown' && skin.accessory !== 'horns') {
      ctx.beginPath();
      ctx.moveTo(0, -h + 4);
      ctx.quadraticCurveTo(tuftLean * 0.7, -h - 7, 4 * this.facing + tuftLean, -h - 9);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(4 * this.facing + tuftLean, -h - 9, skin.accessory === 'leaf' ? 5 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = skin.tuftColor;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // Rounded pill-bean cartoon torso/head
    const bodyX = -w * 0.5;
    const bodyY = -h + 3;
    const bodyW = w;
    const bodyH = h - 7;

    this._drawRoundedRect(ctx, bodyX, bodyY, bodyW, bodyH, 13);
    ctx.fillStyle = this.dead ? '#fb7185' : skin.bodyColor;
    ctx.fill();

    // Soft cartoon belly highlight
    ctx.save();
    ctx.clip();
    ctx.fillStyle = this.dead ? '#fda4af' : skin.highlightColor;
    ctx.beginPath();
    ctx.ellipse(2 * this.facing, bodyY + bodyH * 0.62, bodyW * 0.36, bodyH * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp outer ink stroke
    this._drawRoundedRect(ctx, bodyX, bodyY, bodyW, bodyH, 13);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Skin Accessories
    if (!this.dead && skin.accessory === 'headband') {
      ctx.fillStyle = '#e11d48';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.fillRect(bodyX + 1, bodyY + 5, bodyW - 2, 5.5);
      ctx.strokeRect(bodyX + 1, bodyY + 5, bodyW - 2, 5.5);
      // Trailing ribbon
      ctx.beginPath();
      ctx.moveTo(-this.facing * 15, bodyY + 7);
      ctx.lineTo(-this.facing * 23, bodyY + 4 + Math.sin(this.walkCycle) * 2);
      ctx.lineTo(-this.facing * 21, bodyY + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (!this.dead && skin.accessory === 'crown') {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-9, bodyY + 1);
      ctx.lineTo(-10, bodyY - 9);
      ctx.lineTo(-4, bodyY - 4);
      ctx.lineTo(0, bodyY - 11);
      ctx.lineTo(4, bodyY - 4);
      ctx.lineTo(10, bodyY - 9);
      ctx.lineTo(9, bodyY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (!this.dead && skin.accessory === 'horns') {
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 6, bodyY + 2);
        ctx.lineTo(side * 12, bodyY - 9);
        ctx.lineTo(side * 2, bodyY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (!this.dead && skin.accessory === 'visor') {
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      this._drawRoundedRect(ctx, this.facing * 4.5 - 10, bodyY + 7, 20, 11, 5);
      ctx.fill();
      ctx.stroke();
    }

    // Rosy cartoon cheek
    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
    ctx.beginPath();
    ctx.ellipse(this.facing * 8, bodyY + 20, 3.8, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive Cartoon Eyes
    const eyeCenterX = this.facing * 4.5;
    const eyeY = bodyY + 13;
    const eyeSpacing = 6.2;

    if (this.dead) {
      // X_X knocked-out eyes
      this._drawCrossEye(ctx, eyeCenterX - eyeSpacing, eyeY, ink);
      this._drawCrossEye(ctx, eyeCenterX + eyeSpacing, eyeY, ink);
    } else if (this.isBlinking) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (const offset of [-eyeSpacing, eyeSpacing]) {
        ctx.beginPath();
        ctx.moveTo(eyeCenterX + offset - 3.5, eyeY);
        ctx.lineTo(eyeCenterX + offset + 3.5, eyeY);
        ctx.stroke();
      }
    } else {
      const shocked = this.vy > 480;
      const eyeRadius = shocked ? 5.6 : 4.7;
      const pupilOffsetX = this.facing * 1.4;
      const pupilOffsetY = Math.max(-1.6, Math.min(1.8, this.vy * 0.003));

      for (const offset of [-eyeSpacing, eyeSpacing]) {
        const ex = eyeCenterX + offset;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ex, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Pupil
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(ex + pupilOffsetX, eyeY + pupilOffsetY, shocked ? 1.8 : 2.3, 0, Math.PI * 2);
        ctx.fill();

        // Eye catchlight
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + pupilOffsetX - 0.8, eyeY + pupilOffsetY - 1, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tiny surprised mouth when falling fast
      if (shocked) {
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.ellipse(eyeCenterX, eyeY + 8.5, 2.8, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cartoon Melee Attack Arc & Mallet Swipe
    if (!this.dead && this.attackTimer > 0) {
      const progress = 1 - this.attackTimer / this.attackDuration;
      const swingAngle = (-0.9 + progress * 2.1) * this.facing;
      ctx.save();
      ctx.translate(this.facing * 10, -h * 0.52);
      ctx.rotate(swingAngle);

      // Swoosh crescent
      ctx.strokeStyle = this.hasGoldenMallet ? '#facc15' : '#fde047';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 26, -0.7, 0.7);
      ctx.stroke();

      // Toy mallet / glove pop
      ctx.fillStyle = this.hasGoldenMallet ? '#facc15' : '#fb923c';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      this._drawRoundedRect(ctx, 14, -7, 14, 14, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawCrossEye(ctx, x, y, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 3);
    ctx.lineTo(x + 3, y + 3);
    ctx.moveTo(x + 3, y - 3);
    ctx.lineTo(x - 3, y + 3);
    ctx.stroke();
  }

  _drawRoundedRect(ctx, x, y, w, h, r) {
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
}
