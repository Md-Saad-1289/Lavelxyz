/**
 * Smooth delta-time camera with virtual logical height scaling, look-ahead, vertical deadzone, and screen shake.
 */
export class Camera {
  constructor(virtualHeight = 540) {
    this.virtualHeight = virtualHeight;
    this.viewWidth = 960;
    this.viewHeight = virtualHeight;
    this.scale = 1;

    this.x = 0;
    this.y = 0;
    this.lookAheadX = 0;

    this.smoothSpeedX = 7.5;
    this.smoothSpeedY = 6.0;

    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeIntensity = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;

    // Troll camera event modifiers
    this.trollTimer = 0;
    this.trollMode = null; // 'tilt' | 'zoom' | 'flip' | null
    this.trollTilt = 0;
    this.trollZoom = 1;
    this.trollFlipX = 1;
  }

  resetEffects() {
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    this.trollTimer = 0;
    this.trollMode = null;
    this.trollTilt = 0;
    this.trollZoom = 1;
    this.trollFlipX = 1;
  }

  triggerTrollEffect(mode = 'tilt', duration = 1.6) {
    this.trollMode = mode;
    this.trollTimer = duration;
  }

  resize(pixelWidth, pixelHeight) {
    if (pixelWidth <= 0 || pixelHeight <= 0) return;
    this.scale = pixelHeight / this.virtualHeight;
    this.viewHeight = this.virtualHeight;
    this.viewWidth = pixelWidth / this.scale;
  }

  snapTo(target, level) {
    const centerX = target.x + target.width * 0.5;
    const centerY = target.y + target.height * 0.5;

    this.lookAheadX = target.facing * 55;
    this.x = centerX + this.lookAheadX - this.viewWidth * 0.42;
    this.y = centerY - this.viewHeight * 0.56;
    this._clampToLevel(level);
  }

  shake(intensity = 8, duration = 0.22) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeDuration = duration;
    this.shakeTime = duration;
  }

  update(target, level, dt) {
    const desiredLookAhead = target.facing * 68 + target.vx * 0.14;
    const lookLerp = 1 - Math.exp(-4.5 * dt);
    this.lookAheadX += (desiredLookAhead - this.lookAheadX) * lookLerp;

    const targetCenterX = target.x + target.width * 0.5;
    const targetCenterY = target.y + target.height * 0.5;

    const desiredX = targetCenterX + this.lookAheadX - this.viewWidth * 0.42;
    const lerpX = 1 - Math.exp(-this.smoothSpeedX * dt);
    this.x += (desiredX - this.x) * lerpX;

    // Vertical deadzone so small jumps don't jerk the horizon
    const screenPlayerY = targetCenterY - this.y;
    const topBand = this.viewHeight * 0.36;
    const bottomBand = this.viewHeight * 0.64;

    let desiredY = this.y;
    if (screenPlayerY < topBand) {
      desiredY = targetCenterY - topBand;
    } else if (screenPlayerY > bottomBand) {
      desiredY = targetCenterY - bottomBand;
    } else if (target.onGround) {
      // Gently settle toward comfortable resting height when grounded
      desiredY = targetCenterY - this.viewHeight * 0.58;
    }

    const lerpY = 1 - Math.exp(-this.smoothSpeedY * dt);
    this.y += (desiredY - this.y) * lerpY;

    this._clampToLevel(level);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;
      const mag = this.shakeIntensity * decay;
      this.shakeOffsetX = (Math.random() * 2 - 1) * mag;
      this.shakeOffsetY = (Math.random() * 2 - 1) * mag;
      if (this.shakeTime === 0) {
        this.shakeIntensity = 0;
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;
      }
    }

    if (this.trollTimer > 0) {
      this.trollTimer = Math.max(0, this.trollTimer - dt);
      const targetTilt = this.trollMode === 'tilt' ? 0.085 : 0;
      const targetZoom = this.trollMode === 'zoom' ? 1.18 : 1;
      const targetFlip = this.trollMode === 'flip' ? -1 : 1;
      const ease = 1 - Math.exp(-9 * dt);
      this.trollTilt += (targetTilt - this.trollTilt) * ease;
      this.trollZoom += (targetZoom - this.trollZoom) * ease;
      this.trollFlipX = targetFlip;
      if (this.trollTimer === 0) {
        this.trollMode = null;
      }
    } else {
      const ease = 1 - Math.exp(-8 * dt);
      this.trollTilt += (0 - this.trollTilt) * ease;
      this.trollZoom += (1 - this.trollZoom) * ease;
      this.trollFlipX = 1;
    }
  }

  _clampToLevel(level) {
    const maxX = Math.max(0, level.width - this.viewWidth);
    const maxY = Math.max(0, level.height - this.viewHeight);
    this.x = Math.max(0, Math.min(maxX, this.x));
    this.y = Math.max(0, Math.min(maxY, this.y));
  }

  isVisible(x, y, width, height, margin = 64) {
    return (
      x + width >= this.x - margin &&
      x <= this.x + this.viewWidth + margin &&
      y + height >= this.y - margin &&
      y <= this.y + this.viewHeight + margin
    );
  }

  applyTransform(ctx) {
    ctx.scale(this.scale, this.scale);
    ctx.translate(-(this.x + this.shakeOffsetX), -(this.y + this.shakeOffsetY));
  }
}
