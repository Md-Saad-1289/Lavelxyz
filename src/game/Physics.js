/**
 * Delta-time physics constants and smooth kinematic integration helpers.
 */
export const PHYSICS_CONFIG = Object.freeze({
  gravity: 1850,
  fallGravityMultiplier: 1.35,
  maxFallSpeed: 920,
  jumpVelocity: 660,
  bounceVelocity: 880,
  jumpCutMultiplier: 0.52,
  maxMoveSpeed: 295,
  groundAccel: 2450,
  groundDecel: 2600,
  airAccel: 1750,
  airDecel: 680,
});

export class PhysicsSystem {
  constructor(config = PHYSICS_CONFIG) {
    this.config = { ...config };
  }

  /**
   * Applies smooth horizontal acceleration or deceleration toward target velocity,
   * accounting for surface friction (e.g. ice) and horizontal wind forces.
   */
  applyHorizontalMovement(body, inputAxis, dt) {
    const cfg = this.config;
    const friction = body.onGround ? (body.surfaceFriction ?? 1) : 1;
    const targetVx = inputAxis * cfg.maxMoveSpeed;

    if (inputAxis !== 0) {
      const baseAccel = body.onGround ? cfg.groundAccel * friction : cfg.airAccel;
      // Extra turning responsiveness when reversing direction
      const reversing = body.vx !== 0 && Math.sign(body.vx) !== Math.sign(inputAxis);
      const rate = reversing ? baseAccel * 1.45 : baseAccel;
      body.vx = moveToward(body.vx, targetVx, rate * dt);
    } else {
      const decel = body.onGround ? cfg.groundDecel * friction : cfg.airDecel;
      body.vx = moveToward(body.vx, 0, decel * dt);
    }

    const windX = body.windForceX ?? 0;
    if (windX !== 0) {
      const maxWindSpeed = cfg.maxMoveSpeed * 1.55;
      body.vx = Math.max(-maxWindSpeed, Math.min(maxWindSpeed, body.vx + windX * dt));
    }
  }

  /**
   * Applies consistent gravity with snappier downward fall feel, terminal velocity cap,
   * optional gravity-zone scaling, and vertical wind updrafts.
   */
  applyGravity(body, dt) {
    const cfg = this.config;
    const scale = body.gravityScale ?? 1;
    const windY = body.windForceY ?? 0;

    if (scale < 0) {
      const g = cfg.gravity * scale + windY;
      body.vy = Math.max(-cfg.maxFallSpeed * 0.65, body.vy + g * dt);
      return;
    }

    const baseG = body.vy > 0 ? cfg.gravity * cfg.fallGravityMultiplier : cfg.gravity;
    const netAccelY = baseG * scale + windY;
    const maxFall = cfg.maxFallSpeed * Math.max(0.6, scale);
    const minRise = -cfg.maxFallSpeed * 0.72;
    body.vy = Math.max(minRise, Math.min(maxFall, body.vy + netAccelY * dt));
  }
}

export function moveToward(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) {
    return target;
  }
  return current + Math.sign(target - current) * maxDelta;
}
