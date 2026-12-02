/**
 * Fixed-timestep delta-time game loop with requestAnimationFrame and tab-visibility pause protection.
 */
export class GameLoop {
  constructor(fixedStepFn, renderFn, fixedDt = 1 / 120) {
    this.fixedStepFn = fixedStepFn;
    this.renderFn = renderFn;
    this.fixedDt = fixedDt;

    this.running = false;
    this.paused = false;
    this.rafId = 0;
    this.lastTimestamp = 0;
    this.accumulator = 0;

    this._tick = this._tick.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.accumulator = 0;
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (!this.paused) {
      this.lastTimestamp = performance.now();
      this.accumulator = 0;
    }
  }

  _onVisibilityChange() {
    if (!document.hidden) {
      this.lastTimestamp = performance.now();
      this.accumulator = 0;
    }
  }

  _tick(now) {
    if (!this.running) return;

    // Clamp delta time to 50ms to prevent tunneling after tab switches or frame hiccups
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const frameDt = Math.min(Math.max(rawDt, 0), 0.05);

    if (!this.paused && !document.hidden) {
      this.accumulator += frameDt;
      let substeps = 0;
      const maxSubsteps = 6;

      while (this.accumulator >= this.fixedDt && substeps < maxSubsteps) {
        this.fixedStepFn(this.fixedDt);
        this.accumulator -= this.fixedDt;
        substeps++;
      }

      if (substeps === maxSubsteps) {
        this.accumulator = 0;
      }
    }

    this.renderFn(frameDt);
    this.rafId = requestAnimationFrame(this._tick);
  }
}
