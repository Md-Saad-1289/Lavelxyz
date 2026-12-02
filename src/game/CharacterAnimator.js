/**
 * Frame & state-driven animation controller supporting:
 * idle, run, jump, fall, attack, damage, death.
 * Works with both procedural cartoon rigs and optional external sprite sheets.
 */
export const ANIM_STATES = Object.freeze({
  IDLE: 'idle',
  RUN: 'run',
  JUMP: 'jump',
  FALL: 'fall',
  ATTACK: 'attack',
  DAMAGE: 'damage',
  DEATH: 'death',
});

const DEFAULT_CONFIG = Object.freeze({
  idle: { frames: 4, fps: 5, loop: true },
  run: { frames: 4, fps: 12, loop: true },
  jump: { frames: 2, fps: 8, loop: false },
  fall: { frames: 2, fps: 8, loop: true },
  attack: { frames: 3, fps: 16, loop: false },
  damage: { frames: 2, fps: 14, loop: true },
  death: { frames: 4, fps: 10, loop: false },
});

export class CharacterAnimator {
  constructor(customConfig = {}, spriteSheet = null) {
    this.config = { ...DEFAULT_CONFIG, ...customConfig };
    this.spriteSheet = spriteSheet; // Optional { image, frameWidth, frameHeight, rows: { state: rowIndex } }
    this.state = ANIM_STATES.IDLE;
    this.time = 0;
    this.frame = 0;
    this.stateChanged = false;
  }

  reset() {
    this.state = ANIM_STATES.IDLE;
    this.time = 0;
    this.frame = 0;
    this.stateChanged = false;
  }

  setState(nextState) {
    if (this.state === nextState) {
      this.stateChanged = false;
      return;
    }
    this.state = nextState;
    this.time = 0;
    this.frame = 0;
    this.stateChanged = true;
  }

  update(dt) {
    this.time += dt;
    const cfg = this.config[this.state] || DEFAULT_CONFIG.idle;
    const rawFrame = Math.floor(this.time * cfg.fps);
    if (cfg.loop) {
      this.frame = rawFrame % cfg.frames;
    } else {
      this.frame = Math.min(cfg.frames - 1, rawFrame);
    }
  }

  /**
   * Resolves standard platformer character animation state from entity flags.
   */
  resolveFromCharacter({ dead, damageTimer, attackTimer, onGround, vx, vy }) {
    if (dead) {
      this.setState(ANIM_STATES.DEATH);
    } else if (damageTimer > 0) {
      this.setState(ANIM_STATES.DAMAGE);
    } else if (attackTimer > 0) {
      this.setState(ANIM_STATES.ATTACK);
    } else if (!onGround) {
      this.setState(vy < 0 ? ANIM_STATES.JUMP : ANIM_STATES.FALL);
    } else if (Math.abs(vx) > 22) {
      this.setState(ANIM_STATES.RUN);
    } else {
      this.setState(ANIM_STATES.IDLE);
    }
  }

  /**
   * Draws sprite sheet frame if an external sprite sheet is loaded; returns true if drawn.
   */
  drawSpriteIfAvailable(ctx, x, y, width, height, facing = 1) {
    const sheet = this.spriteSheet;
    if (!sheet || !sheet.image || !sheet.image.complete || sheet.image.naturalWidth === 0) {
      return false;
    }
    const row = sheet.rows?.[this.state] ?? 0;
    const fw = sheet.frameWidth;
    const fh = sheet.frameHeight;
    const sx = this.frame * fw;
    const sy = row * fh;

    ctx.save();
    ctx.translate(x + width * 0.5, y + height * 0.5);
    ctx.scale(facing < 0 ? -1 : 1, 1);
    ctx.drawImage(sheet.image, sx, sy, fw, fh, -width * 0.5, -height * 0.5, width, height);
    ctx.restore();
    return true;
  }
}
