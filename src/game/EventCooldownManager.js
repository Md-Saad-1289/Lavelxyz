/**
 * Timestamp-based EventCooldownManager with anti-repetition history buffer.
 * Uses O(1) timestamp checks instead of per-frame countdown loops.
 */
export class EventCooldownManager {
  constructor(historySize = 4) {
    this.now = 0;
    this.globalReadyAt = 0;
    this.eventReadyAt = new Map();
    this.triggerReadyAt = new Map();

    // Fixed-size ring buffer to avoid repetitive surprise patterns
    this._history = new Array(historySize).fill(null);
    this._historyCursor = 0;
  }

  reset() {
    this.now = 0;
    this.globalReadyAt = 0;
    this.eventReadyAt.clear();
    this.triggerReadyAt.clear();
    this._history.fill(null);
    this._historyCursor = 0;
  }

  advanceTime(dt) {
    this.now += dt;
  }

  isGlobalReady() {
    return this.now >= this.globalReadyAt;
  }

  isEventReady(eventType) {
    if (!this.isGlobalReady()) return false;
    const readyAt = this.eventReadyAt.get(eventType) ?? 0;
    return this.now >= readyAt;
  }

  isTriggerReady(triggerId) {
    const readyAt = this.triggerReadyAt.get(triggerId) ?? 0;
    return this.now >= readyAt;
  }

  wasRecentlyUsed(eventType) {
    for (let i = 0; i < this._history.length; i++) {
      if (this._history[i] === eventType) return true;
    }
    return false;
  }

  getLastEvent() {
    const prevIdx = (this._historyCursor - 1 + this._history.length) % this._history.length;
    return this._history[prevIdx];
  }

  recordExecution(eventType, triggerId, eventCooldown, globalCooldown = 1.6, triggerCooldown = 6.0) {
    this.globalReadyAt = this.now + globalCooldown;
    this.eventReadyAt.set(eventType, this.now + eventCooldown);
    if (triggerId) {
      this.triggerReadyAt.set(triggerId, this.now + triggerCooldown);
    }
    this._history[this._historyCursor] = eventType;
    this._historyCursor = (this._historyCursor + 1) % this._history.length;
  }
}
