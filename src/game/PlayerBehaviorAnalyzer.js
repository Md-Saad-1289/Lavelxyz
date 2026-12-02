/**
 * Tracks player behavior patterns (jump frequency, direction, speed, idle time,
 * repeated zone failures, and trap avoidance) with fixed-memory buffers and event callbacks.
 */
export class PlayerBehaviorAnalyzer {
  constructor() {
    // Fixed-size ring buffer of jump timestamps (zero allocations)
    this._jumpTimes = new Float64Array(24);
    this._jumpHead = 0;
    this._jumpCount = 0;

    this.elapsedTime = 0;
    this.totalJumps = 0;
    this.jumpFrequency = 0; // jumps per second in rolling 5s window

    this.movementDirection = 0; // -1 left, 0 neutral, 1 right
    this.dominantDirection = 1;
    this._dirAccumulator = 0;
    this.backtrackCount = 0;
    this._lastMoveSign = 0;

    this.currentSpeed = 0;
    this.avgSpeed = 0;

    this.idleDuration = 0;
    this._idleAlertSent = false;

    this.totalDeaths = 0;
    this.consecutiveDeaths = 0;
    this.zoneFailures = new Map(); // bucketX -> failure count

    this.trapsDodged = 0;
    this.baitsIgnored = 0;
    this._avoidedTrapIds = new Set();

    // Event-driven listeners
    this.listeners = {
      onIdleThreshold: null,
      onHighJumpRate: null,
      onRepeatFailure: null,
      onTrapAvoided: null,
    };
  }

  resetFull() {
    this._jumpTimes.fill(0);
    this._jumpHead = 0;
    this._jumpCount = 0;
    this.elapsedTime = 0;
    this.totalJumps = 0;
    this.jumpFrequency = 0;
    this.movementDirection = 0;
    this.dominantDirection = 1;
    this._dirAccumulator = 0;
    this.backtrackCount = 0;
    this._lastMoveSign = 0;
    this.currentSpeed = 0;
    this.avgSpeed = 0;
    this.idleDuration = 0;
    this._idleAlertSent = false;
    this.totalDeaths = 0;
    this.consecutiveDeaths = 0;
    this.zoneFailures.clear();
    this.trapsDodged = 0;
    this.baitsIgnored = 0;
    this._avoidedTrapIds.clear();
  }

  resetOnRespawn() {
    this.idleDuration = 0;
    this._idleAlertSent = false;
    this.currentSpeed = 0;
  }

  recordJump() {
    this.totalJumps++;
    this._jumpTimes[this._jumpHead] = this.elapsedTime;
    this._jumpHead = (this._jumpHead + 1) % this._jumpTimes.length;
    if (this._jumpCount < this._jumpTimes.length) {
      this._jumpCount++;
    }
    this._recomputeJumpFrequency();

    if (this.jumpFrequency >= 1.25 && this.listeners.onHighJumpRate) {
      this.listeners.onHighJumpRate(this.getProfile());
    }
  }

  recordDeath(x) {
    this.totalDeaths++;
    this.consecutiveDeaths++;
    const bucket = Math.floor(x / 160);
    const nextCount = (this.zoneFailures.get(bucket) || 0) + 1;
    this.zoneFailures.set(bucket, nextCount);

    if (nextCount >= 2 && this.listeners.onRepeatFailure) {
      this.listeners.onRepeatFailure(bucket, nextCount, this.getProfile());
    }
  }

  recordCheckpointOrClear() {
    this.consecutiveDeaths = 0;
  }

  recordTrapAvoided(trapId) {
    if (trapId && this._avoidedTrapIds.has(trapId)) return;
    if (trapId) this._avoidedTrapIds.add(trapId);
    this.trapsDodged++;
    if (this.listeners.onTrapAvoided) {
      this.listeners.onTrapAvoided(this.getProfile());
    }
  }

  recordBaitIgnored() {
    this.baitsIgnored++;
  }

  getZoneFailuresAt(x) {
    return this.zoneFailures.get(Math.floor(x / 160)) || 0;
  }

  _recomputeJumpFrequency() {
    const windowSec = 5.0;
    const cutoff = this.elapsedTime - windowSec;
    let recent = 0;
    for (let i = 0; i < this._jumpCount; i++) {
      if (this._jumpTimes[i] >= cutoff) {
        recent++;
      }
    }
    this.jumpFrequency = recent / windowSec;
  }

  update(dt, player, inputAxis) {
    this.elapsedTime += dt;

    // Speed & direction tracking
    const speed = Math.abs(player.vx);
    this.currentSpeed = speed;
    const speedLerp = 1 - Math.exp(-1.5 * dt);
    this.avgSpeed += (speed - this.avgSpeed) * speedLerp;

    const moveSign = inputAxis !== 0 ? Math.sign(inputAxis) : speed > 15 ? Math.sign(player.vx) : 0;
    this.movementDirection = moveSign;

    if (moveSign !== 0) {
      if (this._lastMoveSign !== 0 && moveSign !== this._lastMoveSign) {
        this.backtrackCount++;
      }
      this._lastMoveSign = moveSign;
      this._dirAccumulator = Math.max(-2, Math.min(2, this._dirAccumulator + moveSign * dt * 2.5));
      if (Math.abs(this._dirAccumulator) > 0.35) {
        this.dominantDirection = this._dirAccumulator > 0 ? 1 : -1;
      }
    }

    // Idle tracking
    if (player.onGround && speed < 14 && inputAxis === 0 && !player.dead) {
      this.idleDuration += dt;
      if (!this._idleAlertSent && this.idleDuration >= 1.6) {
        this._idleAlertSent = true;
        if (this.listeners.onIdleThreshold) {
          this.listeners.onIdleThreshold(this.getProfile());
        }
      }
    } else {
      this.idleDuration = 0;
      this._idleAlertSent = false;
    }

    // Periodically decay jump frequency when not jumping
    this._recomputeJumpFrequency();
  }

  getProfile() {
    return {
      jumpFrequency: this.jumpFrequency,
      movementDirection: this.movementDirection,
      dominantDirection: this.dominantDirection,
      backtrackCount: this.backtrackCount,
      currentSpeed: this.currentSpeed,
      avgSpeed: this.avgSpeed,
      idleDuration: this.idleDuration,
      totalDeaths: this.totalDeaths,
      consecutiveDeaths: this.consecutiveDeaths,
      trapsDodged: this.trapsDodged,
      baitsIgnored: this.baitsIgnored,
    };
  }
}
