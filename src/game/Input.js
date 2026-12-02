/**
 * Unified keyboard and touch input manager.
 * Tracks edge-triggered jumps and buffers them briefly for crisp platforming without allowing double jumps.
 */
export class InputManager {
  constructor() {
    this.keys = new Set();
    this.touchState = {
      left: false,
      right: false,
      jump: false,
      attack: false,
    };

    this.prevJumpHeld = false;
    this.jumpBufferTimer = 0;
    this.jumpBufferWindow = 0.09; // 90ms input buffer before landing

    this.prevAttackHeld = false;
    this.attackBufferTimer = 0;
    this.attackBufferWindow = 0.12;

    this.onResetRequested = null;
    this.onPauseRequested = null;

    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handleKeyUp = this._handleKeyUp.bind(this);
    this._handleBlur = this._handleBlur.bind(this);
  }

  attach() {
    window.addEventListener('keydown', this._handleKeyDown);
    window.addEventListener('keyup', this._handleKeyUp);
    window.addEventListener('blur', this._handleBlur);
  }

  detach() {
    window.removeEventListener('keydown', this._handleKeyDown);
    window.removeEventListener('keyup', this._handleKeyUp);
    window.removeEventListener('blur', this._handleBlur);
  }

  _handleKeyDown(e) {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (code === 'KeyR' && this.onResetRequested) {
        this.onResetRequested();
      }
      if ((code === 'Escape' || code === 'KeyP') && this.onPauseRequested) {
        this.onPauseRequested();
      }
    }

    this.keys.add(code);
  }

  _handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  _handleBlur() {
    this.keys.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.jump = false;
    this.touchState.attack = false;
    this.prevJumpHeld = false;
    this.jumpBufferTimer = 0;
    this.prevAttackHeld = false;
    this.attackBufferTimer = 0;
  }

  setTouchAction(action, pressed) {
    if (action in this.touchState) {
      this.touchState[action] = Boolean(pressed);
    }
  }

  clearAll() {
    this._handleBlur();
  }

  get moveLeft() {
    return this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touchState.left;
  }

  get moveRight() {
    return this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touchState.right;
  }

  get horizontalAxis() {
    return (this.moveRight ? 1 : 0) - (this.moveLeft ? 1 : 0);
  }

  get jumpHeld() {
    return (
      this.keys.has('Space') ||
      this.keys.has('ArrowUp') ||
      this.keys.has('KeyW') ||
      this.touchState.jump
    );
  }

  get attackHeld() {
    return (
      this.keys.has('KeyJ') ||
      this.keys.has('KeyX') ||
      this.keys.has('KeyZ') ||
      this.keys.has('KeyF') ||
      this.touchState.attack
    );
  }

  /**
   * Called once per physics substep to update edge-triggered jump and attack buffers.
   */
  update(dt) {
    const held = this.jumpHeld;
    if (held && !this.prevJumpHeld) {
      this.jumpBufferTimer = this.jumpBufferWindow;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }
    this.prevJumpHeld = held;

    const atkHeld = this.attackHeld;
    if (atkHeld && !this.prevAttackHeld) {
      this.attackBufferTimer = this.attackBufferWindow;
    } else if (this.attackBufferTimer > 0) {
      this.attackBufferTimer = Math.max(0, this.attackBufferTimer - dt);
    }
    this.prevAttackHeld = atkHeld;
  }

  hasBufferedJump() {
    return this.jumpBufferTimer > 0;
  }

  consumeBufferedJump() {
    this.jumpBufferTimer = 0;
  }

  hasBufferedAttack() {
    return this.attackBufferTimer > 0;
  }

  consumeBufferedAttack() {
    this.attackBufferTimer = 0;
  }
}
