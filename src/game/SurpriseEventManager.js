import { SpatialGrid, aabbIntersects } from './Collision.js';

export const SURPRISE_EVENTS = Object.freeze({
  FAKE_SAFETY_ZONE: 'fake_safety_zone',
  DELAYED_TRAP_ACTIVATION: 'delayed_trap_activation',
  REVERSE_TRAP_ATTACK: 'reverse_trap_attack',
  FAKE_VICTORY_EVENT: 'fake_victory_event',
  SUDDEN_PLATFORM_MOVEMENT: 'sudden_platform_movement',
  BAIT_AND_TRAP_EVENT: 'bait_and_trap_event',
  UNEXPECTED_EXIT_DOOR_CHANGE: 'unexpected_exit_door_change',
  REVERSE_CONTROLS: 'reverse_controls',
  SUDDEN_GRAVITY_CHANGE: 'sudden_gravity_change',
  INVISIBLE_OBSTACLES: 'invisible_obstacles',
  SURPRISE_ENEMY_SPAWN: 'surprise_enemy_spawn',
  TELEPORT_TRAP: 'teleport_trap',
  CAMERA_TROLL_EVENT: 'camera_troll_event',
  WORLD_TRANSFORMATION: 'world_transformation',
  BETRAYAL_PLATFORM: 'betrayal_platform',
  FAKE_DEATH_EVENT: 'fake_death_event',
});

const DEFAULT_EVENT_LIST = [
  SURPRISE_EVENTS.FAKE_SAFETY_ZONE,
  SURPRISE_EVENTS.DELAYED_TRAP_ACTIVATION,
  SURPRISE_EVENTS.REVERSE_TRAP_ATTACK,
  SURPRISE_EVENTS.SUDDEN_PLATFORM_MOVEMENT,
  SURPRISE_EVENTS.BAIT_AND_TRAP_EVENT,
  SURPRISE_EVENTS.REVERSE_CONTROLS,
  SURPRISE_EVENTS.SUDDEN_GRAVITY_CHANGE,
];

/**
 * Declarative, designer-configurable EventTrigger zone.
 */
export class EventTrigger {
  constructor(def) {
    this.id = def.id ?? Math.random().toString(36).slice(2);
    this.x = def.x;
    this.y = def.y;
    this.width = def.width ?? 140;
    this.height = def.height ?? 140;

    // 'enter' | 'idle' | 'jump' | 'avoided_trap' | 'near_goal'
    this.triggerOn = def.triggerOn ?? 'enter';
    this.specificEvent = def.specificEvent ?? null;
    this.allowedEvents = def.allowedEvents ?? DEFAULT_EVENT_LIST;
    this.once = def.once ?? true;
    this.cooldown = def.cooldown ?? 7.5;
    this.minComplexity = def.minComplexity ?? 0.15;

    // Optional designer anchors / targets
    this.anchorX = def.anchorX ?? null;
    this.anchorY = def.anchorY ?? null;
    this.targetPlatformIndex = def.targetPlatformIndex ?? null;
    this.moveOffsetX = def.moveOffsetX ?? 80;
    this.moveOffsetY = def.moveOffsetY ?? 0;
    this.goalShiftX = def.goalShiftX ?? 95;
    this.goalMinX = def.goalMinX ?? null;
    this.goalMaxX = def.goalMaxX ?? null;
    this.gravityScale = def.gravityScale ?? 0.45;
    this.enemyType = def.enemyType ?? 'slime';
    this.targetWorld = def.targetWorld ?? 'haunted_forest';
    this.cameraMode = def.cameraMode ?? 'tilt';

    this.triggeredCount = 0;
    this.wasInside = false;
    this._lastQueryId = 0;
  }

  reset() {
    this.triggeredCount = 0;
    this.wasInside = false;
  }

  canFire(complexity) {
    if (this.once && this.triggeredCount > 0) return false;
    if (complexity < this.minComplexity) return false;
    return true;
  }
}

/**
 * Event-driven Intelligent Surprise Event Manager.
 * Coordinates behavior-weighted selection, difficulty adaptation, cooldowns, and pooled active events.
 */
export class SurpriseEventManager {
  constructor(behaviorAnalyzer, difficultyController, cooldownManager) {
    this.behavior = behaviorAnalyzer;
    this.difficulty = difficultyController;
    this.cooldowns = cooldownManager;

    this.triggers = [];
    this.triggerGrid = new SpatialGrid(160);

    // Pre-allocated active surprise effect slots (zero GC allocations during play)
    this._slots = Array.from({ length: 12 }, () => ({
      active: false,
      type: null,
      phase: 'warning', // 'warning' | 'active' | 'done'
      timer: 0,
      maxTimer: 0,
      x: 0,
      y: 0,
      width: 48,
      height: 24,
      dir: 1,
      collected: false,
      platformRef: null,
      platformStartX: 0,
      platformStartY: 0,
      platformTargetX: 0,
      platformTargetY: 0,
      goalRef: null,
      goalStartX: 0,
      goalTargetX: 0,
      label: '',
    }));

    // Banner state for Fake Victory / Global Event Alert
    this.fakeVictoryBanner = {
      active: false,
      timer: 0,
      phase: 'celebrate', // 'celebrate' | 'twist'
    };
    this.statusBanner = {
      active: false,
      timer: 0,
      text: '',
      color: '#fde047',
    };

    // Pending event-driven signal flags from PlayerBehaviorAnalyzer
    this._pendingSignal = null;
    this._setupAnalyzerListeners();
  }

  _setupAnalyzerListeners() {
    this.behavior.listeners.onIdleThreshold = () => {
      this._pendingSignal = 'idle';
    };
    this.behavior.listeners.onHighJumpRate = () => {
      this._pendingSignal = 'jump';
    };
    this.behavior.listeners.onTrapAvoided = () => {
      this._pendingSignal = 'avoided_trap';
    };
  }

  loadTriggers(triggerDefs = []) {
    this.triggers = triggerDefs.map((def, idx) => new EventTrigger({ ...def, id: def.id ?? `evt_${idx}` }));
    this.triggerGrid.clear();
    for (let i = 0; i < this.triggers.length; i++) {
      this.triggerGrid.insert(this.triggers[i]);
    }
    this.resetForRespawn();
  }

  resetForRespawn() {
    for (let i = 0; i < this.triggers.length; i++) {
      this.triggers[i].reset();
    }
    for (let i = 0; i < this._slots.length; i++) {
      const s = this._slots[i];
      if (s.active && s.platformRef) {
        s.platformRef.x = s.platformStartX;
        s.platformRef.y = s.platformStartY;
        s.platformRef.dx = 0;
        s.platformRef.dy = 0;
        s.platformRef.active = true;
      }
      if (s.active && s.goalRef) {
        s.goalRef.x = s.goalStartX;
      }
      s.active = false;
      s.platformRef = null;
      s.goalRef = null;
    }
    this.fakeVictoryBanner.active = false;
    this.statusBanner.active = false;
    this._pendingSignal = null;
    this.cooldowns.reset();
  }

  showBanner(text, color = '#fde047', duration = 1.6) {
    this.statusBanner.active = true;
    this.statusBanner.text = text;
    this.statusBanner.color = color;
    this.statusBanner.timer = duration;
  }

  _acquireSlot() {
    for (let i = 0; i < this._slots.length; i++) {
      if (!this._slots[i].active) return this._slots[i];
    }
    return null;
  }

  _countActiveSlots() {
    let count = 0;
    for (let i = 0; i < this._slots.length; i++) {
      if (this._slots[i].active) count++;
    }
    return count;
  }

  /**
   * Event-driven update: checks only triggers in the player's current spatial cell
   * plus analyzer signal events, and advances active surprise slots.
   */
  update(dt, player, level, playerJustJumped, callbacks = {}) {
    this.cooldowns.advanceTime(dt);
    this._updateActiveSlots(dt, player, level, callbacks);

    if (this.fakeVictoryBanner.active) {
      this.fakeVictoryBanner.timer -= dt;
      if (this.fakeVictoryBanner.phase === 'celebrate' && this.fakeVictoryBanner.timer <= 0.85) {
        this.fakeVictoryBanner.phase = 'twist';
        if (callbacks.onFakeVictoryTwist) callbacks.onFakeVictoryTwist();
      } else if (this.fakeVictoryBanner.timer <= 0) {
        this.fakeVictoryBanner.active = false;
      }
    }

    if (this.statusBanner.active) {
      this.statusBanner.timer -= dt;
      if (this.statusBanner.timer <= 0) {
        this.statusBanner.active = false;
      }
    }

    if (player.dead) {
      this._pendingSignal = null;
      return;
    }

    const profile = this.behavior.getProfile();
    const zoneFailures = this.behavior.getZoneFailuresAt(player.x);
    const tuning = this.difficulty.evaluate(profile, level.id - 1, zoneFailures);

    // Event-driven spatial query: only check triggers overlapping player's cell
    const nearbyTriggers = this.triggerGrid.query(player.x, player.y, player.width, player.height);
    const signal = this._pendingSignal;
    this._pendingSignal = null;

    for (let i = 0; i < nearbyTriggers.length; i++) {
      const trig = nearbyTriggers[i];
      const inside = aabbIntersects(player, trig);
      const justEntered = inside && !trig.wasInside;
      trig.wasInside = inside;

      if (!inside) continue;
      if (!trig.canFire(tuning.complexity)) continue;
      if (!this.cooldowns.isTriggerReady(trig.id)) continue;
      if (this._countActiveSlots() >= tuning.maxConcurrentEvents) break;

      let shouldFire = false;
      if (trig.triggerOn === 'enter' && justEntered) {
        shouldFire = true;
      } else if (trig.triggerOn === 'jump' && playerJustJumped) {
        shouldFire = true;
      } else if (trig.triggerOn === 'idle' && (signal === 'idle' || profile.idleDuration >= 1.5)) {
        shouldFire = true;
      } else if (trig.triggerOn === 'avoided_trap' && signal === 'avoided_trap') {
        shouldFire = true;
      } else if (trig.triggerOn === 'near_goal' && justEntered) {
        shouldFire = true;
      }

      if (shouldFire) {
        const chosen = this._selectEvent(trig, profile, tuning);
        if (chosen) {
          this._executeEvent(chosen, trig, player, level, tuning, callbacks);
          break; // One new event per step keeps surprises clear and non-spammy
        }
      }
    }
  }

  _selectEvent(trigger, profile, tuning) {
    const candidates = trigger.specificEvent
      ? [trigger.specificEvent]
      : trigger.allowedEvents;

    let bestEvent = null;
    let totalWeight = 0;
    const weights = [];

    for (let i = 0; i < candidates.length; i++) {
      const evt = candidates[i];
      if (!this.cooldowns.isEventReady(evt)) continue;

      // Fairness invariant: suppress potentially lethal surprises when player struggles in a zone
      if (
        tuning.suppressLethalSurprise &&
        (evt === SURPRISE_EVENTS.FAKE_SAFETY_ZONE ||
          evt === SURPRISE_EVENTS.DELAYED_TRAP_ACTIVATION ||
          evt === SURPRISE_EVENTS.REVERSE_TRAP_ATTACK)
      ) {
        continue;
      }

      // Hard anti-repetition check when multiple candidates exist
      if (candidates.length > 1 && evt === this.cooldowns.getLastEvent()) {
        continue;
      }

      let w = 1.0;

      if (evt === SURPRISE_EVENTS.FAKE_SAFETY_ZONE) {
        if (profile.idleDuration > 0.8) w += 1.6;
        if (profile.avgSpeed < 140) w += 0.6;
      } else if (evt === SURPRISE_EVENTS.DELAYED_TRAP_ACTIVATION) {
        if (profile.trapsDodged > 0) w += 1.1;
        if (profile.baitsIgnored > 0) w += 0.9;
      } else if (evt === SURPRISE_EVENTS.REVERSE_TRAP_ATTACK) {
        if (profile.trapsDodged > 1 || profile.backtrackCount > 2) w += 1.5;
        if (profile.avgSpeed > 180) w += 0.5;
      } else if (evt === SURPRISE_EVENTS.SUDDEN_PLATFORM_MOVEMENT) {
        if (profile.jumpFrequency > 0.9) w += 1.4;
      } else if (evt === SURPRISE_EVENTS.BAIT_AND_TRAP_EVENT) {
        if (profile.avgSpeed > 170) w += 1.2;
        if (profile.idleDuration > 1.0) w += 0.8;
      } else if (evt === SURPRISE_EVENTS.FAKE_VICTORY_EVENT) {
        w += 1.5;
      } else if (evt === SURPRISE_EVENTS.UNEXPECTED_EXIT_DOOR_CHANGE) {
        w += 1.3;
      } else {
        w += 1.1;
      }

      if (this.cooldowns.wasRecentlyUsed(evt)) {
        w *= 0.2;
      }

      w *= 0.7 + tuning.complexity * 0.6;
      weights.push({ evt, w });
      totalWeight += w;
    }

    if (weights.length === 0) return null;

    // Controlled weighted random choice
    let roll = Math.random() * totalWeight;
    for (let i = 0; i < weights.length; i++) {
      roll -= weights[i].w;
      if (roll <= 0) {
        bestEvent = weights[i].evt;
        break;
      }
    }
    return bestEvent || weights[0].evt;
  }

  _executeEvent(eventType, trigger, player, level, tuning, callbacks) {
    const instantEvents = new Set([
      SURPRISE_EVENTS.FAKE_VICTORY_EVENT,
      SURPRISE_EVENTS.REVERSE_CONTROLS,
      SURPRISE_EVENTS.SUDDEN_GRAVITY_CHANGE,
      SURPRISE_EVENTS.INVISIBLE_OBSTACLES,
      SURPRISE_EVENTS.SURPRISE_ENEMY_SPAWN,
      SURPRISE_EVENTS.TELEPORT_TRAP,
      SURPRISE_EVENTS.CAMERA_TROLL_EVENT,
      SURPRISE_EVENTS.WORLD_TRANSFORMATION,
      SURPRISE_EVENTS.FAKE_DEATH_EVENT,
    ]);
    const slot = instantEvents.has(eventType) ? null : this._acquireSlot();
    if (!slot && !instantEvents.has(eventType)) return;

    trigger.triggeredCount++;
    const cdMult = tuning.cooldownMultiplier;
    const delayMult = tuning.warningDelayMultiplier;

    this.cooldowns.recordExecution(
      eventType,
      trigger.id,
      5.5 * cdMult,
      1.8 * cdMult,
      trigger.cooldown * cdMult
    );

    if (eventType === SURPRISE_EVENTS.FAKE_SAFETY_ZONE) {
      slot.active = true;
      slot.type = eventType;
      slot.phase = 'warning';
      slot.maxTimer = 0.65 * delayMult;
      slot.timer = slot.maxTimer;
      slot.x = trigger.anchorX ?? Math.max(20, Math.min(level.width - 120, player.x - 28));
      slot.y = trigger.anchorY ?? player.y + player.height - 8;
      slot.width = 96;
      slot.height = 18;
      slot.label = 'SAFE ZONE';
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(slot.x + 48, slot.y - 16, 'SAFE ZONE!', '#4ade80');
      }
    } else if (eventType === SURPRISE_EVENTS.DELAYED_TRAP_ACTIVATION) {
      slot.active = true;
      slot.type = eventType;
      slot.phase = 'warning';
      slot.maxTimer = 0.72 * delayMult;
      slot.timer = slot.maxTimer;
      // Place slightly ahead of player's direction so it's always avoidable
      const ahead = (player.facing || 1) * 58;
      slot.x = Math.max(24, Math.min(level.width - 58, (trigger.anchorX ?? player.x + ahead)));
      slot.y = trigger.anchorY ?? Math.max(20, player.y - 190);
      slot.width = 34;
      slot.height = 34;
      slot.label = 'WAIT FOR IT...';
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(slot.x + 17, player.y - 36, 'WAIT FOR IT...', '#fbbf24');
      }
    } else if (eventType === SURPRISE_EVENTS.REVERSE_TRAP_ATTACK) {
      slot.active = true;
      slot.type = eventType;
      slot.phase = 'warning';
      slot.maxTimer = 0.55 * delayMult;
      slot.timer = slot.maxTimer;
      // Attack from behind the player's dominant movement direction
      const attackFromDir = -(this.behavior.dominantDirection || 1);
      slot.dir = -attackFromDir; // moves toward player
      slot.x = Math.max(20, Math.min(level.width - 54, player.x + attackFromDir * 190));
      slot.y = trigger.anchorY ?? player.y + player.height - 34;
      slot.width = 32;
      slot.height = 32;
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(player.x + 16, player.y - 24, 'BEHIND YOU!', '#fb7185');
      }
    } else if (eventType === SURPRISE_EVENTS.FAKE_VICTORY_EVENT) {
      this.fakeVictoryBanner.active = true;
      this.fakeVictoryBanner.phase = 'celebrate';
      this.fakeVictoryBanner.timer = 1.65;
      if (callbacks.onFakeVictoryStart) {
        callbacks.onFakeVictoryStart(player.x + 16, player.y - 24);
      }
    } else if (eventType === SURPRISE_EVENTS.SUDDEN_PLATFORM_MOVEMENT) {
      const targetPlat =
        trigger.targetPlatformIndex !== null
          ? level.platforms[trigger.targetPlatformIndex]
          : null;
      if (!targetPlat) {
        slot.active = false;
        return;
      }
      slot.active = true;
      slot.type = eventType;
      slot.phase = 'warning';
      slot.maxTimer = 0.28 * delayMult;
      slot.timer = slot.maxTimer;
      slot.platformRef = targetPlat;
      slot.platformStartX = targetPlat.baseX;
      slot.platformStartY = targetPlat.baseY;
      slot.platformTargetX = targetPlat.baseX + trigger.moveOffsetX;
      slot.platformTargetY = targetPlat.baseY + trigger.moveOffsetY;
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(
          targetPlat.x + targetPlat.width * 0.5,
          targetPlat.y - 16,
          'WHOA!',
          '#38bdf8'
        );
      }
    } else if (eventType === SURPRISE_EVENTS.BAIT_AND_TRAP_EVENT) {
      slot.active = true;
      slot.type = eventType;
      slot.phase = 'active';
      slot.collected = false;
      slot.timer = 7.0;
      slot.x = trigger.anchorX ?? Math.max(30, Math.min(level.width - 60, player.x + (player.facing || 1) * 110));
      slot.y = trigger.anchorY ?? Math.max(40, player.y - 22);
      slot.width = 26;
      slot.height = 26;
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(slot.x + 13, slot.y - 12, 'SHINY!', '#fde047');
      }
    } else if (eventType === SURPRISE_EVENTS.UNEXPECTED_EXIT_DOOR_CHANGE) {
      slot.active = true;
      slot.type = eventType;
      slot.phase = 'active';
      slot.timer = 1.2;
      slot.goalRef = level.goal;
      slot.goalStartX = level.goal.x;
      const minX = trigger.goalMinX ?? level.goal.x - 140;
      const maxX = trigger.goalMaxX ?? level.goal.x + 140;
      slot.goalTargetX = Math.max(minX, Math.min(maxX, level.goal.x + trigger.goalShiftX));
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(level.goal.x + 24, level.goal.y - 18, 'MOVED IT!', '#fde047');
      }
    } else if (eventType === SURPRISE_EVENTS.REVERSE_CONTROLS) {
      player.controlsReversedTimer = 2.6;
      this.showBanner('CONTROLS REVERSED!', '#fb7185', 1.8);
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(player.x + 16, player.y - 18, 'FLIPPED!', '#fb7185');
      }
    } else if (eventType === SURPRISE_EVENTS.SUDDEN_GRAVITY_CHANGE) {
      player.trollGravityScale = trigger.gravityScale ?? 0.45;
      player.trollGravityTimer = 2.6;
      const lbl = player.trollGravityScale < 1 ? 'MOON GRAVITY!' : 'HEAVY GRAVITY!';
      this.showBanner(lbl, '#38bdf8', 1.7);
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(player.x + 16, player.y - 18, lbl, '#38bdf8');
      }
    } else if (eventType === SURPRISE_EVENTS.INVISIBLE_OBSTACLES) {
      const bx = trigger.anchorX ?? Math.max(40, Math.min(level.width - 80, player.x + (player.facing || 1) * 58));
      const by = trigger.anchorY ?? Math.max(60, player.y - 54);
      if (level.spawnSurprisePlatform) {
        level.spawnSurprisePlatform({
          x: bx,
          y: by,
          width: 44,
          height: 32,
          type: 'invisible',
        });
      }
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(bx + 22, by - 12, 'WATCH YOUR HEAD!', '#fbbf24');
      }
    } else if (eventType === SURPRISE_EVENTS.SURPRISE_ENEMY_SPAWN) {
      const ex = trigger.anchorX ?? Math.max(40, Math.min(level.width - 80, player.x + (player.facing || 1) * 145));
      const ey = trigger.anchorY ?? Math.max(40, player.y - 12);
      if (level.enemyManager?.spawnDynamicEnemy) {
        level.enemyManager.spawnDynamicEnemy({
          type: trigger.enemyType || 'slime',
          x: ex,
          y: ey,
          patrolRange: 75,
        });
      }
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(ex + 16, ey - 16, 'AMBUSH!', '#f43f5e');
      }
    } else if (eventType === SURPRISE_EVENTS.TELEPORT_TRAP) {
      const destX = trigger.anchorX ?? Math.max(40, player.x - 160);
      const destY = trigger.anchorY ?? Math.max(40, player.y - 60);
      player.x = destX;
      player.y = destY;
      player.vx = 0;
      player.vy = -120;
      player.invulnTimer = Math.max(player.invulnTimer, 0.45);
      this.showBanner('WARPED!', '#c084fc', 1.2);
      if (callbacks.onSurpriseTrigger) {
        callbacks.onSurpriseTrigger(destX + 16, destY - 14, 'WARPED!', '#c084fc');
      }
    } else if (eventType === SURPRISE_EVENTS.CAMERA_TROLL_EVENT) {
      this.showBanner('DIZZY CAM!', '#22d3ee', 1.4);
      if (callbacks.onCameraTroll) {
        callbacks.onCameraTroll(trigger.cameraMode || 'tilt', 1.85);
      }
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(player.x + 16, player.y - 18, 'WHOA!', '#22d3ee');
      }
    } else if (eventType === SURPRISE_EVENTS.WORLD_TRANSFORMATION) {
      this.showBanner('REALITY SHIFT!', '#ec4899', 1.7);
      if (callbacks.onWorldTransform) {
        callbacks.onWorldTransform(trigger.targetWorld || 'haunted_forest');
      }
      if (callbacks.onSurpriseTrigger) {
        callbacks.onSurpriseTrigger(player.x + 16, player.y - 20, 'REALITY SHIFT!', '#ec4899');
      }
    } else if (eventType === SURPRISE_EVENTS.BETRAYAL_PLATFORM) {
      const plat =
        trigger.targetPlatformIndex !== null
          ? level.platforms[trigger.targetPlatformIndex]
          : player.standingPlatform;
      if (!plat) {
        slot.active = false;
        return;
      }
      slot.active = true;
      slot.type = eventType;
      slot.phase = 'warning';
      slot.timer = 0.55 * delayMult;
      slot.platformRef = plat;
      slot.platformStartX = plat.x;
      slot.platformStartY = plat.y;
      slot.x = plat.x;
      slot.y = plat.y;
      slot.width = plat.width;
      slot.height = plat.height;
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(plat.x + plat.width * 0.5, plat.y - 14, 'BETRAYAL!', '#fb7185');
      }
    } else if (eventType === SURPRISE_EVENTS.FAKE_DEATH_EVENT) {
      player.fakeDeathArmed = true;
      this.showBanner('SECOND CHANCE?', '#a855f7', 1.3);
      if (callbacks.onSurpriseStart) {
        callbacks.onSurpriseStart(player.x + 16, player.y - 18, 'WAIT...', '#a855f7');
      }
    }
  }

  _updateActiveSlots(dt, player, level, callbacks) {
    for (let i = 0; i < this._slots.length; i++) {
      const s = this._slots[i];
      if (!s.active) continue;

      if (s.type === SURPRISE_EVENTS.FAKE_SAFETY_ZONE) {
        s.timer -= dt;
        if (s.phase === 'warning' && s.timer <= 0) {
          s.phase = 'active';
          s.timer = 0.7;
          s.label = 'JK! RUN!';
          // Drop a telegraphed boulder above the fake safe zone
          level.trapManager.pool.acquire({
            x: s.x + s.width * 0.5 - 17,
            y: Math.max(12, s.y - 240),
            width: 34,
            height: 34,
            variant: 'boulder',
            vy: 60,
          });
          if (callbacks.onSurpriseTrigger) {
            callbacks.onSurpriseTrigger(s.x + s.width * 0.5, s.y - 18, 'JK! RUN!', '#fb7185');
          }
        } else if (s.phase === 'active' && s.timer <= 0) {
          s.active = false;
        }
      } else if (s.type === SURPRISE_EVENTS.DELAYED_TRAP_ACTIVATION) {
        s.timer -= dt;
        if (s.phase === 'warning' && s.timer <= 0) {
          s.phase = 'done';
          level.trapManager.pool.acquire({
            x: s.x,
            y: s.y,
            width: 34,
            height: 32,
            variant: 'anvil',
            vy: 90,
          });
          if (callbacks.onSurpriseTrigger) {
            callbacks.onSurpriseTrigger(s.x + 17, s.y + 30, 'SURPRISE!', '#fbbf24');
          }
          s.active = false;
        }
      } else if (s.type === SURPRISE_EVENTS.REVERSE_TRAP_ATTACK) {
        s.timer -= dt;
        if (s.phase === 'warning' && s.timer <= 0) {
          level.trapManager.pool.acquire({
            x: s.x,
            y: s.y,
            width: 32,
            height: 32,
            variant: 'spiked_ball',
            vx: s.dir * 215,
            vy: -240,
            gravity: 950,
          });
          if (callbacks.onSurpriseTrigger) {
            callbacks.onSurpriseTrigger(s.x + 16, s.y - 12, 'INCOMING!', '#fb7185');
          }
          s.active = false;
        }
      } else if (s.type === SURPRISE_EVENTS.SUDDEN_PLATFORM_MOVEMENT) {
        const plat = s.platformRef;
        if (!plat) {
          s.active = false;
          continue;
        }
        if (s.phase === 'warning') {
          s.timer -= dt;
          if (s.timer <= 0) {
            s.phase = 'active';
          }
        } else if (s.phase === 'active') {
          const prevX = plat.x;
          const prevY = plat.y;
          const speed = 280;
          plat.x = approach(plat.x, s.platformTargetX, speed * dt);
          plat.y = approach(plat.y, s.platformTargetY, speed * dt);
          plat.dx = plat.x - prevX;
          plat.dy = plat.y - prevY;

          if (!player.dead && player.onGround && player.standingPlatform === plat) {
            player.x += plat.dx;
            player.y += plat.dy;
          }

          if (plat.x === s.platformTargetX && plat.y === s.platformTargetY) {
            plat.dx = 0;
            plat.dy = 0;
            s.platformRef = null;
            s.active = false;
          }
        }
      } else if (s.type === SURPRISE_EVENTS.BAIT_AND_TRAP_EVENT) {
        if (!s.collected && !player.dead && aabbIntersects(player, s)) {
          s.collected = true;
          s.phase = 'warning';
          s.timer = 0.42;
          if (callbacks.onSurpriseTrigger) {
            callbacks.onSurpriseTrigger(s.x + 13, s.y - 16, 'BAITED!', '#fde047');
          }
        } else if (s.collected) {
          s.timer -= dt;
          if (s.timer <= 0) {
            level.trapManager.pool.acquire({
              x: s.x - 4,
              y: Math.max(15, s.y - 210),
              width: 34,
              height: 32,
              variant: 'anvil',
              vy: 80,
            });
            s.active = false;
          }
        } else {
          s.timer -= dt;
          // If player walked well past the bait without taking it, record avoidance
          if (Math.abs(player.x - s.x) > 260 && s.timer < 6.0) {
            this.behavior.recordBaitIgnored();
            s.active = false;
          } else if (s.timer <= 0) {
            s.active = false;
          }
        }
      } else if (s.type === SURPRISE_EVENTS.UNEXPECTED_EXIT_DOOR_CHANGE) {
        const goal = s.goalRef;
        if (!goal) {
          s.active = false;
          continue;
        }
        goal.x = approach(goal.x, s.goalTargetX, 340 * dt);
        if (goal.x === s.goalTargetX) {
          s.goalRef = null;
          s.active = false;
        }
      } else if (s.type === SURPRISE_EVENTS.BETRAYAL_PLATFORM) {
        const plat = s.platformRef;
        if (!plat) {
          s.active = false;
          continue;
        }
        s.timer -= dt;
        if (s.phase === 'warning') {
          plat.x = s.platformStartX + (Math.random() - 0.5) * 6;
          if (s.timer <= 0) {
            plat.x = s.platformStartX;
            plat.active = false;
            s.phase = 'active';
            s.timer = 1.6;
            if (callbacks.onPlatformBreak) callbacks.onPlatformBreak(plat);
          }
        } else if (s.phase === 'active' && s.timer <= 0) {
          plat.active = true;
          s.platformRef = null;
          s.active = false;
        }
      }
    }
  }

  renderWorld(ctx, camera) {
    for (let i = 0; i < this._slots.length; i++) {
      const s = this._slots[i];
      if (!s.active) continue;
      if (!camera.isVisible(s.x - 40, s.y - 40, s.width + 80, s.height + 80)) continue;

      if (s.type === SURPRISE_EVENTS.FAKE_SAFETY_ZONE) {
        const isTwist = s.phase === 'active';
        ctx.save();
        ctx.fillStyle = isTwist ? 'rgba(244, 63, 94, 0.28)' : 'rgba(34, 197, 94, 0.25)';
        ctx.strokeStyle = isTwist ? '#e11d48' : '#16a34a';
        ctx.lineWidth = 2.5;
        ctx.fillRect(s.x, s.y - 26, s.width, 32);
        ctx.strokeRect(s.x, s.y - 26, s.width, 32);
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 11px Fredoka, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(s.label, s.x + s.width * 0.5, s.y - 10);
        ctx.restore();
      } else if (s.type === SURPRISE_EVENTS.DELAYED_TRAP_ACTIVATION && s.phase === 'warning') {
        const pulse = 0.7 + Math.sin(performance.now() * 0.028) * 0.3;
        ctx.save();
        ctx.strokeStyle = `rgba(245, 158, 11, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(s.x, s.y, s.width, s.height);
        ctx.restore();
      } else if (s.type === SURPRISE_EVENTS.REVERSE_TRAP_ATTACK && s.phase === 'warning') {
        const pulse = 0.65 + Math.sin(performance.now() * 0.03) * 0.35;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(s.x + 16, s.y + 16, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 16px Fredoka, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', s.x + 16, s.y + 17);
        ctx.restore();
      } else if (s.type === SURPRISE_EVENTS.BAIT_AND_TRAP_EVENT) {
        if (!s.collected) {
          const bob = Math.sin(performance.now() * 0.008) * 4;
          const cx = s.x + s.width * 0.5;
          const cy = s.y + s.height * 0.5 + bob;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, 12, 0, Math.PI * 2);
          ctx.fillStyle = '#facc15';
          ctx.fill();
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.fillStyle = '#fef9c3';
          ctx.beginPath();
          ctx.arc(cx - 3, cy - 3, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          // Warning reticle overhead before anvil drops
          ctx.save();
          ctx.fillStyle = 'rgba(244, 63, 94, 0.4)';
          ctx.beginPath();
          ctx.ellipse(s.x + 13, s.y + 20, 16, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  renderScreenOverlay(ctx, viewWidth) {
    if (this.statusBanner.active) {
      ctx.save();
      const w = 248;
      const h = 38;
      const x = viewWidth * 0.5 - w * 0.5;
      const y = 74;
      ctx.fillStyle = this.statusBanner.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 17px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.statusBanner.text, viewWidth * 0.5, y + h * 0.5 + 1);
      ctx.restore();
    }

    if (!this.fakeVictoryBanner.active) return;

    const isTwist = this.fakeVictoryBanner.phase === 'twist';
    const text = isTwist ? 'WAIT... NOT YET!' : 'STAGE CLEAR!';
    const bg = isTwist ? '#fb7185' : '#4ade80';

    ctx.save();
    const w = 260;
    const h = 48;
    const x = viewWidth * 0.5 - w * 0.5;
    const y = isTwist ? 118 + Math.sin(performance.now() * 0.05) * 3 : 114;

    ctx.fillStyle = bg;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 22px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, viewWidth * 0.5, y + h * 0.5 + 1);
    ctx.restore();
  }
}

function approach(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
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
