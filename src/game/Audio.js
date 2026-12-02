/**
 * Lightweight Web Audio API cartoon sound synthesizer.
 * Zero external audio files; initializes lazily on first user interaction.
 */
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  _playTone({ type = 'sine', startFreq, endFreq, duration = 0.12, gain = 0.12, delay = 0 }) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  jump() {
    this._playTone({ type: 'sine', startFreq: 260, endFreq: 540, duration: 0.14, gain: 0.12 });
  }

  land() {
    this._playTone({ type: 'triangle', startFreq: 150, endFreq: 75, duration: 0.07, gain: 0.07 });
  }

  bounce() {
    this._playTone({ type: 'sine', startFreq: 240, endFreq: 820, duration: 0.22, gain: 0.14 });
  }

  bonk() {
    this._playTone({ type: 'square', startFreq: 210, endFreq: 95, duration: 0.11, gain: 0.08 });
  }

  crumble() {
    this._playTone({ type: 'sawtooth', startFreq: 140, endFreq: 65, duration: 0.16, gain: 0.07 });
  }

  trollPop() {
    this._playTone({ type: 'triangle', startFreq: 320, endFreq: 680, duration: 0.1, gain: 0.11 });
    this._playTone({ type: 'triangle', startFreq: 680, endFreq: 420, duration: 0.1, gain: 0.09, delay: 0.08 });
  }

  checkpoint() {
    this._playTone({ type: 'sine', startFreq: 523.25, endFreq: 523.25, duration: 0.1, gain: 0.11, delay: 0 });
    this._playTone({ type: 'sine', startFreq: 659.25, endFreq: 659.25, duration: 0.1, gain: 0.11, delay: 0.08 });
    this._playTone({ type: 'sine', startFreq: 783.99, endFreq: 1046.5, duration: 0.2, gain: 0.12, delay: 0.16 });
  }

  death() {
    this._playTone({ type: 'sawtooth', startFreq: 380, endFreq: 110, duration: 0.28, gain: 0.11 });
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._playTone({
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 1.02,
        duration: idx === notes.length - 1 ? 0.34 : 0.12,
        gain: 0.12,
        delay: idx * 0.09,
      });
    });
  }

  attack() {
    this._playTone({ type: 'triangle', startFreq: 420, endFreq: 190, duration: 0.09, gain: 0.11 });
  }

  hurt() {
    this._playTone({ type: 'sawtooth', startFreq: 260, endFreq: 120, duration: 0.16, gain: 0.11 });
  }

  enemyHit() {
    this._playTone({ type: 'square', startFreq: 480, endFreq: 240, duration: 0.1, gain: 0.09 });
  }

  shieldClang() {
    this._playTone({ type: 'square', startFreq: 860, endFreq: 620, duration: 0.08, gain: 0.09 });
  }

  explosion() {
    this._playTone({ type: 'sawtooth', startFreq: 170, endFreq: 42, duration: 0.32, gain: 0.14 });
  }

  bossSlam() {
    this._playTone({ type: 'sawtooth', startFreq: 120, endFreq: 45, duration: 0.25, gain: 0.14 });
  }

  bossDefeat() {
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._playTone({
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 1.04,
        duration: idx === notes.length - 1 ? 0.42 : 0.13,
        gain: 0.13,
        delay: idx * 0.08,
      });
    });
  }
}
