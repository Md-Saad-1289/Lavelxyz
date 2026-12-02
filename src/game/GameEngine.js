import { SoundFX } from './Audio.js';
import { Camera } from './Camera.js';
import { CampaignManager } from './CampaignManager.js';
import { CollisionSystem, aabbIntersects } from './Collision.js';
import { DifficultyController } from './DifficultyController.js';
import { EventCooldownManager } from './EventCooldownManager.js';
import { GameLoop } from './GameLoop.js';
import { InputManager } from './Input.js';
import { LevelManager } from './LevelManager.js';
import { ParticlePool } from './Particles.js';
import { PhysicsSystem } from './Physics.js';
import { Player } from './Player.js';
import { PlayerBehaviorAnalyzer } from './PlayerBehaviorAnalyzer.js';
import { SurpriseEventManager } from './SurpriseEventManager.js';

export const GAME_STATES = Object.freeze({
  TITLE_MENU: 'TITLE_MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_COMPLETE: 'GAME_COMPLETE',
});

export class GameEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.callbacks = callbacks;

    this.dpr = 1;
    this.pixelWidth = 960;
    this.pixelHeight = 540;

    this.sound = new SoundFX();
    this.input = new InputManager();
    this.physics = new PhysicsSystem();
    this.collision = new CollisionSystem();
    this.camera = new Camera(540);
    this.particles = new ParticlePool(180, 14);
    this.player = new Player();

    this.behaviorAnalyzer = new PlayerBehaviorAnalyzer();
    this.difficultyController = new DifficultyController('adaptive');
    this.eventCooldowns = new EventCooldownManager(4);
    this.surpriseManager = new SurpriseEventManager(
      this.behaviorAnalyzer,
      this.difficultyController,
      this.eventCooldowns
    );

    this.levelManager = new LevelManager();
    this.campaign = new CampaignManager(this.levelManager.getCount());
    const savedSettings = this.campaign.getSettings();
    this.difficultyController.setMode(savedSettings.difficulty || 'adaptive');
    this.sound.setMuted(Boolean(savedSettings.muted));
    this.player.setSkin(this.campaign.progress.equippedSkin || 'sky_bean');
    this.player.hasGoldenMallet = this.campaign.progress.unlockedSecretRewards.includes('golden_mallet');

    this.levelIndex = 0;
    this.isCustomLevel = false;
    this.level = this.levelManager.createCampaignLevel(0);

    this.state = GAME_STATES.TITLE_MENU;
    this.deaths = 0;
    this.levelDeaths = 0;
    this.levelElapsedTime = 0;
    this.totalElapsedTime = 0;
    this.checkpointReached = false;
    this.prevJumpHeld = false;
    this.justJumpedThisStep = false;
    this.lastLevelResult = null;

    this._hudSyncTimer = 0;
    this._lastReportedTime = -1;

    this._fixedStep = this._fixedStep.bind(this);
    this._render = this._render.bind(this);
    this.loop = new GameLoop(this._fixedStep, this._render, 1 / 120);

    this.input.onResetRequested = () => {
      if (this.state === GAME_STATES.PLAYING) {
        this.restartCurrentLevel();
      }
    };
    this.input.onPauseRequested = () => {
      if (this.state === GAME_STATES.PLAYING) {
        this.pause();
      } else if (this.state === GAME_STATES.PAUSED) {
        this.resume();
      }
    };

    this._levelCallbacks = {
      onTrollMove: (p) => {
        this.sound.trollPop();
        this.particles.spawnPopup(p.x + p.width * 0.5, p.y - 14, 'WHOOSH!', '#38bdf8');
      },
      onPlatformBreak: (p) => {
        this.sound.crumble();
        this.particles.spawnBurst(p.x + p.width * 0.5, p.y + p.height * 0.5, 10, {
          colors: ['#f59e0b', '#b45309', '#fde68a'],
          speedMin: 40,
          speedMax: 150,
          size: 5,
        });
      },
      onHazardTrigger: (h) => {
        this.sound.trollPop();
        if (h.type === 'popup_spike') {
          this.particles.spawnPopup(h.x + h.width * 0.5, h.y - 12, 'GOTCHA!', '#fda4af');
        }
      },
      onCheckpoint: (cp) => {
        this.checkpointReached = true;
        this.behaviorAnalyzer.recordCheckpointOrClear();
        this.sound.checkpoint();
        this.particles.spawnBurst(cp.x + 16, cp.y + 18, 18, {
          colors: ['#10b981', '#fde047', '#ffffff'],
          speedMin: 70,
          speedMax: 210,
          size: 5,
        });
        this.particles.spawnPopup(cp.x + 18, cp.y - 16, 'CHECKPOINT!', '#6ee7b7');
        this._emitHud();
      },
      onTrapWarning: () => {
        this.sound.bonk();
      },
      onTrapActivate: (trap, label, color) => {
        this.sound.trollPop();
        if (trap?.id) {
          this.behaviorAnalyzer.recordTrapAvoided(trap.id);
        }
        if (label) {
          this.particles.spawnPopup(trap.x + trap.width * 0.5, trap.y - 14, label, color || '#fde047');
        }
      },
      onTrapPoof: (trap, label, color) => {
        this.sound.trollPop();
        this.particles.spawnBurst(trap.x + trap.width * 0.5, trap.y + trap.height * 0.5, 12, {
          colors: ['#ffffff', color || '#fde047', '#86efac'],
          speedMin: 55,
          speedMax: 165,
        });
        if (label) {
          this.particles.spawnPopup(trap.x + trap.width * 0.5, trap.y - 12, label, color || '#fde047');
        }
      },
      onPlatformCollapse: (trap) => {
        this.sound.crumble();
        this.particles.spawnBurst(trap.x + trap.width * 0.5, trap.y + trap.height * 0.5, 10, {
          colors: ['#f59e0b', '#b45309', '#fde68a'],
          speedMin: 40,
          speedMax: 145,
          size: 5,
        });
      },
      onBouncePlayer: (trap, label) => {
        this.sound.bounce();
        this.camera.shake(6, 0.16);
        this.particles.spawnPopup(trap.x + trap.width * 0.5, trap.y - 14, label || 'BOING!', '#fca5a5');
      },
      onFallingSpawn: () => {
        this.sound.trollPop();
      },
      onFallingImpact: (obj) => {
        this.sound.bonk();
        this.camera.shake(4, 0.12);
        if (!this.player.dead) {
          this.behaviorAnalyzer.recordTrapAvoided(`fall_${Math.round(obj.x)}`);
        }
        this.particles.spawnBurst(obj.x + obj.width * 0.5, obj.y + obj.height, 10, {
          colors: ['#94a3b8', '#e2e8f0', '#78716c'],
          angleMin: -Math.PI * 0.95,
          angleMax: -Math.PI * 0.05,
          speedMin: 50,
          speedMax: 150,
          size: 4,
        });
      },
      onPlayerCrushed: () => {
        this._killPlayer('SQUISHED!');
      },
      onPlayerHitTrap: () => {
        this._killPlayer('GOTCHA!');
      },
      onEnvHazardHit: (hz) => {
        const msg = hz.type === 'lava' ? 'SIZZLED!' : hz.type === 'steam_jet' ? 'SCALDED!' : 'OUCH!';
        this._killPlayer(msg);
      },
      onPlayerDamaged: (amount = 1, knockDir = 0, label = 'OUCH!') => {
        this._damagePlayer(amount, knockDir, label);
      },
      onEnemyHit: (enemy) => {
        this.sound.enemyHit();
        this.particles.spawnBurst(enemy.x + enemy.width * 0.5, enemy.y + enemy.height * 0.5, 8, {
          colors: ['#ffffff', '#fde047', '#fb7185'],
          speedMin: 45,
          speedMax: 150,
          size: 4,
        });
      },
      onEnemyDeath: (enemy) => {
        this.sound.trollPop();
        this.particles.spawnBurst(enemy.x + enemy.width * 0.5, enemy.y + enemy.height * 0.5, 14, {
          colors: ['#fde047', '#4ade80', '#ffffff'],
          speedMin: 60,
          speedMax: 200,
          size: 5,
        });
        this.particles.spawnPopup(enemy.x + enemy.width * 0.5, enemy.y - 12, 'POOF!', '#fde047');
      },
      onShieldBlock: (enemy) => {
        this.sound.shieldClang();
        this.particles.spawnBurst(enemy.x + enemy.width * 0.5, enemy.y + enemy.height * 0.5, 6, {
          colors: ['#38bdf8', '#ffffff'],
          speedMin: 50,
          speedMax: 130,
          size: 4,
        });
        this.particles.spawnPopup(enemy.x + enemy.width * 0.5, enemy.y - 14, 'CLANG!', '#bae6fd');
      },
      onPlayerStomp: () => {
        this.sound.bounce();
      },
      onBoomExplode: (enemy) => {
        this.sound.explosion();
        this.camera.shake(9, 0.25);
        this.particles.spawnBurst(enemy.x + enemy.width * 0.5, enemy.y + enemy.height * 0.5, 24, {
          colors: ['#ef4444', '#f97316', '#fde047'],
          speedMin: 80,
          speedMax: 260,
          size: 6,
        });
        this.particles.spawnPopup(enemy.x + enemy.width * 0.5, enemy.y - 14, 'KABOOM!', '#fca5a5');
      },
      onProjectileDeflect: () => {
        this.sound.shieldClang();
      },
      onBossStart: (boss) => {
        this.sound.trollPop();
        this.camera.shake(6, 0.2);
        this.particles.spawnPopup(boss.x + boss.width * 0.5, boss.y - 18, `${boss.name.toUpperCase()}!`, '#fde047');
        this._emitHud();
      },
      onBossTelegraph: (boss, label) => {
        this.sound.bonk();
        if (label) {
          this.particles.spawnPopup(boss.x + boss.width * 0.5, boss.y - 18, label, '#fde047');
        }
      },
      onBossSlam: () => {
        this.sound.bossSlam();
        this.camera.shake(10, 0.28);
      },
      onBossBlocked: (boss) => {
        this.sound.shieldClang();
        this.particles.spawnPopup(boss.x + boss.width * 0.5, boss.y - 14, 'ARMOR!', '#cbd5e1');
      },
      onBossHit: (boss) => {
        this.sound.enemyHit();
        this.camera.shake(4, 0.12);
        this.particles.spawnBurst(boss.x + boss.width * 0.5, boss.y + boss.height * 0.5, 10, {
          colors: ['#fde047', '#ffffff', '#fb923c'],
          speedMin: 60,
          speedMax: 180,
        });
        this._emitHud();
      },
      onBossPhase2: (boss) => {
        this.sound.explosion();
        this.camera.shake(9, 0.3);
        this.particles.spawnPopup(boss.x + boss.width * 0.5, boss.y - 24, 'PHASE 2!', '#fb7185');
        this._emitHud();
      },
      onBossDefeating: () => {
        this.sound.explosion();
        this.camera.shake(12, 0.45);
      },
      onBossDefeated: (boss) => {
        this.sound.bossDefeat();
        this.particles.spawnBurst(boss.x + boss.width * 0.5, boss.y + boss.height * 0.5, 36, {
          colors: ['#fde047', '#4ade80', '#38bdf8', '#fb923c'],
          speedMin: 90,
          speedMax: 300,
          size: 6,
          life: 0.9,
        });
        this.particles.spawnPopup(boss.x + boss.width * 0.5, boss.y - 20, 'BOSS DEFEATED! FULL HP!', '#6ee7b7');
        if (!this.isCustomLevel) {
          const wNum = this.level.definition.worldNumber || Math.floor(this.levelIndex / 5) + 1;
          this._emitAchievements(this.campaign.recordBossDefeated(boss.type, wNum));
        }
        this._emitHud();
      },
      onBossRealityTwist: (boss, twistType) => {
        this.sound.trollPop();
        this.camera.shake(6, 0.2);
        if (twistType === 'reverse_controls') {
          this.player.controlsReversedTimer = 2.0;
          this.surpriseManager.showBanner('HACKED: REVERSED!', '#ec4899', 1.4);
        } else {
          this.player.trollGravityScale = 0.48;
          this.player.trollGravityTimer = 2.0;
          this.surpriseManager.showBanner('HACKED: LOW GRAVITY!', '#22d3ee', 1.4);
        }
      },
      onCollectiblePickup: (item) => {
        if (item.type === 'heart') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
          this.sound.checkpoint();
          this.particles.spawnBurst(item.x + 11, item.y + 11, 10, {
            colors: ['#fb7185', '#ffffff'],
            speedMin: 45,
            speedMax: 140,
            size: 4,
          });
          this.particles.spawnPopup(item.x + 11, item.y - 12, '+1 HP!', '#fb7185');
        } else if (item.type === 'treasure') {
          this.sound.checkpoint();
          this.particles.spawnBurst(item.x + 14, item.y + 12, 18, {
            colors: ['#facc15', '#fb923c', '#ffffff'],
            speedMin: 65,
            speedMax: 210,
            size: 5,
          });
          this.particles.spawnPopup(item.x + 14, item.y - 14, 'TREASURE +5!', '#fde047');
        } else if (item.type === 'secret_gem') {
          this.sound.checkpoint();
          this.particles.spawnBurst(item.x + 12, item.y + 12, 16, {
            colors: ['#a855f7', '#22d3ee', '#ffffff'],
            speedMin: 60,
            speedMax: 190,
            size: 5,
          });
          this.particles.spawnPopup(item.x + 12, item.y - 14, 'SECRET GEM!', '#c084fc');
        } else {
          this.sound.jump();
          this.particles.spawnBurst(item.x + 11, item.y + 11, 8, {
            colors: ['#facc15', '#fef08a', '#ffffff'],
            speedMin: 40,
            speedMax: 130,
            size: 4,
          });
          this.particles.spawnPopup(item.x + 11, item.y - 12, '+1 COIN', '#fde047');
        }
        this._emitHud();
      },
      onCameraTroll: (mode, duration) => {
        this.camera.triggerTrollEffect(mode, duration);
      },
      onWorldTransform: (targetWorld) => {
        this.level.setWorldTransform(targetWorld);
        if (!this.isCustomLevel) {
          this._emitAchievements(this.campaign.recordSurpriseTriggered());
        }
      },
      onSurpriseStart: (x, y, label, color) => {
        this.sound.trollPop();
        if (label) {
          this.particles.spawnPopup(x, y, label, color || '#fde047');
        }
        if (!this.isCustomLevel) {
          this._emitAchievements(this.campaign.recordSurpriseTriggered());
        }
      },
      onSurpriseTrigger: (x, y, label, color) => {
        this.sound.bonk();
        this.camera.shake(4, 0.12);
        if (label) {
          this.particles.spawnPopup(x, y, label, color || '#fb7185');
        }
      },
      onFakeVictoryStart: (x, y) => {
        this.sound.win();
        this.particles.spawnBurst(x, y, 22, {
          colors: ['#fde047', '#4ade80', '#38bdf8', '#f43f5e'],
          speedMin: 80,
          speedMax: 240,
          size: 5,
        });
        if (!this.isCustomLevel) {
          this._emitAchievements(this.campaign.recordSurpriseTriggered());
        }
      },
      onFakeVictoryTwist: () => {
        this.sound.trollPop();
        this.camera.shake(6, 0.16);
      },
    };

    this._collisionCallbacks = {
      onTouchFake: (p) => {
        if (p.onTouchOrOverlap) {
          p.onTouchOrOverlap({
            onTrapWarning: this._levelCallbacks.onTrapWarning,
            onTrapPoof: this._levelCallbacks.onTrapPoof,
          });
        } else if (p.triggerFake && p.triggerFake()) {
          this.sound.trollPop();
          this.particles.spawnBurst(p.x + p.width * 0.5, p.y + p.height * 0.5, 14, {
            colors: ['#ffffff', '#86efac', '#fde047'],
            speedMin: 60,
            speedMax: 180,
          });
          this.particles.spawnPopup(p.x + p.width * 0.5, p.y - 12, 'NOPE!', '#fde047');
        }
      },
      onHeadBonk: (p) => {
        this.sound.bonk();
        this.camera.shake(4, 0.12);
        if (p.type === 'invisible') {
          this.particles.spawnBurst(p.x + p.width * 0.5, p.y + p.height * 0.5, 10, {
            colors: ['#fbbf24', '#ffffff'],
          });
          this.particles.spawnPopup(p.x + p.width * 0.5, p.y - 14, 'BONK!', '#fbbf24');
        }
      },
      onBounce: (p) => {
        p.triggerBounce();
        this.player.performBounce(this.physics.config.bounceVelocity);
        this.sound.bounce();
        this.particles.spawnBurst(p.x + p.width * 0.5, p.y + 4, 10, {
          colors: ['#ef4444', '#ffffff', '#fde047'],
          angleMin: -Math.PI * 0.9,
          angleMax: -Math.PI * 0.1,
          speedMin: 70,
          speedMax: 170,
        });
        this.particles.spawnPopup(p.x + p.width * 0.5, p.y - 14, 'BOING!', '#fca5a5');
      },
      onLand: (impactVy) => {
        this.player.triggerLandSquash(impactVy);
        if (impactVy > 220) {
          this.sound.land();
          this.particles.spawnBurst(
            this.player.x + this.player.width * 0.5,
            this.player.y + this.player.height,
            6,
            {
              colors: ['#ffffff', '#e2e8f0'],
              angleMin: -Math.PI * 0.95,
              angleMax: -Math.PI * 0.05,
              speedMin: 35,
              speedMax: 95,
              size: 4,
              life: 0.28,
              gravity: 220,
            }
          );
        }
      },
      onStepCrumble: (p) => {
        p.triggerCrumble();
      },
    };
  }

  mount() {
    this.input.attach();
    this.loadLevel(0, false);
    this.loop.start();
  }

  destroy() {
    this.loop.stop();
    this.input.detach();
  }

  resize(cssWidth, cssHeight) {
    if (cssWidth <= 0 || cssHeight <= 0) return;
    // Cap DPR at 2 for crisp cartoon edges without excessive mobile GPU fill-rate
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.pixelWidth = Math.floor(cssWidth * this.dpr);
    this.pixelHeight = Math.floor(cssHeight * this.dpr);

    this.canvas.width = this.pixelWidth;
    this.canvas.height = this.pixelHeight;
    this.camera.resize(cssWidth, cssHeight);
    this.camera.snapTo(this.player, this.level);
  }

  startGame(levelIndex = 0) {
    const safeReq = Math.max(0, Math.min(this.levelManager.getCount() - 1, levelIndex));
    const reqDef = this.levelManager.getDefinition(safeReq);
    const reqNum = reqDef?.levelNumber || safeReq + 1;
    const reqWorld = reqDef?.worldNumber || Math.floor(safeReq / 5) + 1;
    const targetIndex = this.campaign.isLevelUnlocked(reqNum, reqWorld)
      ? safeReq
      : Math.max(0, (this.campaign.progress.unlockedLevel || 1) - 1);

    this.deaths = 0;
    this.levelDeaths = 0;
    this.totalElapsedTime = 0;
    this.lastLevelResult = null;
    this.behaviorAnalyzer.resetFull();
    this.loadLevel(targetIndex, true);
    this.campaign.recordRunStarted();
    this.state = GAME_STATES.PLAYING;
    this.loop.setPaused(false);
    this._emitState();
    this._emitHud();
  }

  loadLevel(index, resetTimers = true) {
    const safeIndex = Math.max(0, Math.min(this.levelManager.getCount() - 1, index));
    this.levelIndex = safeIndex;
    this.isCustomLevel = false;
    this.lastLevelResult = null;
    this.level = this.levelManager.createCampaignLevel(safeIndex);
    this.level.resetFull();
    this.surpriseManager.loadTriggers(this.level.events);
    this.player.setSkin(this.campaign.progress.equippedSkin || 'sky_bean');
    this.player.hasGoldenMallet = this.campaign.progress.unlockedSecretRewards.includes('golden_mallet');
    this.player.reset(this.level.activeSpawn.x, this.level.activeSpawn.y);
    this.particles.clear();
    this.camera.resetEffects();
    this.checkpointReached = false;
    this.levelDeaths = 0;
    if (resetTimers) {
      this.levelElapsedTime = 0;
    }
    this.camera.snapTo(this.player, this.level);
    this._emitHud();
  }

  loadCustomLevel(levelJson, playImmediately = true) {
    this.isCustomLevel = true;
    this.lastLevelResult = null;
    this.level = this.levelManager.createCustomLevel(levelJson);
    this.level.resetFull();
    this.surpriseManager.loadTriggers(this.level.events);
    this.player.setSkin(this.campaign.progress.equippedSkin || 'sky_bean');
    this.player.hasGoldenMallet = this.campaign.progress.unlockedSecretRewards.includes('golden_mallet');
    this.player.reset(this.level.activeSpawn.x, this.level.activeSpawn.y);
    this.particles.clear();
    this.camera.resetEffects();
    this.checkpointReached = false;
    this.levelDeaths = 0;
    this.levelElapsedTime = 0;
    if (playImmediately) {
      this.deaths = 0;
      this.totalElapsedTime = 0;
      this.behaviorAnalyzer.resetFull();
      this.state = GAME_STATES.PLAYING;
      this.loop.setPaused(false);
    }
    this.camera.snapTo(this.player, this.level);
    this._emitState();
    this._emitHud();
  }

  restartCurrentLevel() {
    this.lastLevelResult = null;
    this.level.resetFull();
    this.surpriseManager.resetForRespawn();
    this.behaviorAnalyzer.resetOnRespawn();
    this.player.setSkin(this.campaign.progress.equippedSkin || 'sky_bean');
    this.player.hasGoldenMallet = this.campaign.progress.unlockedSecretRewards.includes('golden_mallet');
    this.player.reset(this.level.activeSpawn.x, this.level.activeSpawn.y);
    this.particles.clear();
    this.camera.resetEffects();
    this.checkpointReached = false;
    this.levelDeaths = 0;
    this.levelElapsedTime = 0;
    if (!this.isCustomLevel) {
      this.campaign.recordRunStarted();
    }
    this.state = GAME_STATES.PLAYING;
    this.loop.setPaused(false);
    this.camera.snapTo(this.player, this.level);
    this._emitState();
    this._emitHud();
  }

  nextLevel() {
    if (!this.isCustomLevel && this.levelIndex + 1 < this.levelManager.getCount()) {
      this.loadLevel(this.levelIndex + 1, true);
      this.campaign.recordRunStarted();
      this.state = GAME_STATES.PLAYING;
      this.loop.setPaused(false);
      this._emitState();
      this._emitHud();
    } else {
      this.startGame(0);
    }
  }

  pause() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.state = GAME_STATES.PAUSED;
    this.input.clearAll();
    this.loop.setPaused(true);
    this._emitState();
  }

  resume() {
    if (this.state !== GAME_STATES.PAUSED) return;
    this.state = GAME_STATES.PLAYING;
    this.loop.setPaused(false);
    this._emitState();
  }

  returnToMenu() {
    this.state = GAME_STATES.TITLE_MENU;
    this.input.clearAll();
    this.loop.setPaused(false);
    this.loadLevel(this.levelIndex, true);
    this._emitState();
  }

  setTouchAction(action, pressed) {
    this.input.setTouchAction(action, pressed);
  }

  setMuted(muted) {
    this.sound.setMuted(muted);
    this.campaign.updateSettings({ muted: Boolean(muted) });
    this._emitHud();
  }

  setDifficulty(mode) {
    this.difficultyController.setMode(mode);
    this.campaign.updateSettings({ difficulty: mode });
    this._emitHud();
  }

  updateSettings(partial) {
    this.campaign.updateSettings(partial);
    if (typeof partial.muted === 'boolean') {
      this.sound.setMuted(partial.muted);
    }
    if (partial.difficulty) {
      this.difficultyController.setMode(partial.difficulty);
    }
    this._emitHud();
  }

  equipSkin(skinId) {
    const ok = this.campaign.equipSkin(skinId);
    if (ok) {
      this.player.setSkin(skinId);
      this._emitHud();
    }
    return ok;
  }

  unlockSkin(skinId) {
    const res = this.campaign.unlockSkin(skinId);
    if (res.success) {
      this.player.setSkin(this.campaign.progress.equippedSkin);
      this._emitHud();
    }
    return res;
  }

  setProgressionLocked(locked) {
    this.campaign.setAllUnlocked(!locked);
    this._emitHud();
  }

  getCampaignSummary() {
    return this.campaign.getSummary();
  }

  getLevelStats(levelId) {
    return this.campaign.getLevelStats(levelId);
  }

  isLevelUnlocked(levelNumber, worldNumber) {
    return this.campaign.isLevelUnlocked(levelNumber, worldNumber);
  }

  unlockAllLevels() {
    this.campaign.unlockAll();
    this._emitHud();
  }

  resetCampaignProgress() {
    this.campaign.resetProgress();
    this.player.setSkin(this.campaign.progress.equippedSkin || 'sky_bean');
    this.player.hasGoldenMallet = false;
    this._emitHud();
  }

  _emitAchievements(newlyUnlocked) {
    if (!newlyUnlocked || newlyUnlocked.length === 0) return;
    if (this.callbacks.onAchievementUnlocked) {
      for (let i = 0; i < newlyUnlocked.length; i++) {
        this.callbacks.onAchievementUnlocked(newlyUnlocked[i]);
      }
    }
  }

  _triggerFakeDeathSave() {
    this.player.fakeDeathArmed = false;
    this.player.healFull();
    this.player.invulnTimer = 1.6;
    this.player.vy = -460;
    this.sound.bounce();
    this.surpriseManager.showBanner('JUST KIDDING! ALIVE!', '#a855f7', 1.4);
    this.particles.spawnBurst(
      this.player.x + this.player.width * 0.5,
      this.player.y + this.player.height * 0.5,
      18,
      { colors: ['#a855f7', '#fde047', '#ffffff'], speedMin: 70, speedMax: 210, size: 5 }
    );
    this._emitHud();
  }

  _damagePlayer(amount = 1, knockDir = 0, reasonText = 'OUCH!') {
    if (this.player.dead || this.player.invulnTimer > 0) return;
    if (this.player.hp - amount <= 0 && this.player.fakeDeathArmed && this.player.y <= this.level.height) {
      this._triggerFakeDeathSave();
      return;
    }
    const hit = this.player.takeDamage(amount, knockDir);
    if (!hit) return;

    if (this.player.dead) {
      this.behaviorAnalyzer.recordDeath(this.player.x);
      this.deaths++;
      this.levelDeaths++;
      if (!this.isCustomLevel) {
        this.campaign.recordDeath(1);
      }
      this.sound.death();
      this.camera.shake(9, 0.25);
      this.particles.spawnBurst(
        this.player.x + this.player.width * 0.5,
        this.player.y + this.player.height * 0.5,
        16,
        {
          colors: ['#fb7185', '#fde047', '#ffffff'],
          speedMin: 80,
          speedMax: 240,
          size: 6,
        }
      );
      this.particles.spawnPopup(
        this.player.x + this.player.width * 0.5,
        this.player.y - 10,
        reasonText,
        '#fda4af'
      );
    } else {
      this.sound.hurt();
      this.camera.shake(5, 0.16);
      this.particles.spawnBurst(
        this.player.x + this.player.width * 0.5,
        this.player.y + this.player.height * 0.5,
        8,
        {
          colors: ['#fb7185', '#ffffff'],
          speedMin: 55,
          speedMax: 165,
          size: 4,
        }
      );
      this.particles.spawnPopup(
        this.player.x + this.player.width * 0.5,
        this.player.y - 10,
        reasonText,
        '#fda4af'
      );
    }
    this._emitHud();
  }

  _killPlayer(reasonText = 'OOPS!') {
    if (this.player.dead) return;
    if (this.player.fakeDeathArmed && this.player.y <= this.level.height) {
      this._triggerFakeDeathSave();
      return;
    }
    this.behaviorAnalyzer.recordDeath(this.player.x);
    this.player.triggerDeath();
    this.deaths++;
    this.levelDeaths++;
    if (!this.isCustomLevel) {
      this.campaign.recordDeath(1);
    }
    this.sound.death();
    this.camera.shake(9, 0.25);

    this.particles.spawnBurst(
      this.player.x + this.player.width * 0.5,
      this.player.y + this.player.height * 0.5,
      16,
      {
        colors: ['#fb7185', '#fde047', '#ffffff'],
        speedMin: 80,
        speedMax: 240,
        size: 6,
      }
    );
    this.particles.spawnPopup(
      this.player.x + this.player.width * 0.5,
      this.player.y - 10,
      reasonText,
      '#fda4af'
    );
    this._emitHud();
  }

  _respawnPlayer() {
    this.level.resetTrapsForRespawn();
    this.surpriseManager.resetForRespawn();
    this.behaviorAnalyzer.resetOnRespawn();
    this.camera.resetEffects();
    this.player.reset(this.level.activeSpawn.x, this.level.activeSpawn.y);
    this.particles.spawnBurst(
      this.player.x + this.player.width * 0.5,
      this.player.y + this.player.height * 0.5,
      10,
      {
        colors: ['#38bdf8', '#ffffff', '#fde047'],
        speedMin: 50,
        speedMax: 140,
        size: 4,
      }
    );
    this._emitHud();
  }

  _fixedStep(dt) {
    this.particles.update(dt);

    // Gentle idle animation on title screen
    if (this.state !== GAME_STATES.PLAYING) {
      this.level.goal.update(dt);
      if (this.level.hiddenExit) this.level.hiddenExit.update(dt);
      this.player.updateAnimation(dt, 0);
      return;
    }

    this.levelElapsedTime += dt;
    this.totalElapsedTime += dt;
    this.input.update(dt);

    const rawAxis = this.input.horizontalAxis;
    const axis = this.player.controlsReversedTimer > 0 ? -rawAxis : rawAxis;

    // Player Melee Attack Trigger
    if (this.input.hasBufferedAttack() && this.player.canAttack()) {
      if (this.player.performAttack()) {
        this.input.consumeBufferedAttack();
        this.sound.attack();
      }
    }

    // Update behavior analyzer & Intelligent Surprise Event Manager
    this.behaviorAnalyzer.update(dt, this.player, axis);
    const jumpedFlag = this.justJumpedThisStep;
    this.justJumpedThisStep = false;
    this.level.update(dt, this.player, this._levelCallbacks, jumpedFlag, this.camera);
    this.surpriseManager.update(dt, this.player, this.level, jumpedFlag, this._levelCallbacks);

    if (this.player.trollGravityTimer > 0) {
      this.player.gravityScale = this.player.trollGravityScale;
    }

    if (this.player.dead) {
      this.physics.applyGravity(this.player, dt);
      this.player.x += this.player.vx * dt;
      this.player.y += this.player.vy * dt;
      this.player.updateAnimation(dt, 0);
      this.player.deathTimer -= dt;
      if (this.player.deathTimer <= 0) {
        this._respawnPlayer();
      }
      this.camera.update(this.player, this.level, dt);
      return;
    }

    const prevX = this.player.x;
    const prevY = this.player.y;

    // Carry player with moving / floating platform before axis-separated collision
    if (this.player.onGround && this.player.standingPlatform) {
      this.player.x += this.player.standingPlatform.dx;
      this.player.y += this.player.standingPlatform.dy;
    }

    // Apply ice / normal surface friction from standing platform
    this.player.surfaceFriction =
      this.player.onGround && this.player.standingPlatform?.surface === 'ice' ? 0.22 : 1.0;

    // 1. Horizontal movement + X-axis collision
    this.physics.applyHorizontalMovement(this.player, axis, dt);
    this.player.x += this.player.vx * dt;
    // Clamp to level horizontal boundaries
    if (this.player.x < 0) {
      this.player.x = 0;
      this.player.vx = 0;
    } else if (this.player.x + this.player.width > this.level.width) {
      this.player.x = this.level.width - this.player.width;
      this.player.vx = 0;
    }

    const nearbyX = this.level.queryNearbyPlatforms(
      this.player.x,
      this.player.y,
      this.player.width,
      this.player.height
    );
    this.collision.resolveHorizontal(
      this.player,
      nearbyX,
      prevX,
      this._collisionCallbacks.onTouchFake
    );

    // 2. Vertical movement + Y-axis collision
    this.physics.applyGravity(this.player, dt);
    this.player.y += this.player.vy * dt;

    const nearbyY = this.level.queryNearbyPlatforms(
      this.player.x,
      this.player.y,
      this.player.width,
      this.player.height
    );
    this.collision.resolveVertical(this.player, nearbyY, prevY, this._collisionCallbacks);

    // 3. Strict Ground-Only Jumping (zero double jump)
    if (this.input.hasBufferedJump() && this.player.canJump()) {
      const jumped = this.player.performJump(this.physics.config.jumpVelocity);
      if (jumped) {
        this.justJumpedThisStep = true;
        this.behaviorAnalyzer.recordJump();
        this.input.consumeBufferedJump();
        this.sound.jump();
        this.particles.spawnBurst(
          this.player.x + this.player.width * 0.5,
          this.player.y + this.player.height,
          5,
          {
            colors: ['#ffffff', '#bae6fd'],
            angleMin: -Math.PI * 0.9,
            angleMax: -Math.PI * 0.1,
            speedMin: 30,
            speedMax: 85,
            size: 4,
            life: 0.25,
            gravity: 160,
          }
        );
      }
    }

    // Variable jump height when button released early
    const jumpHeld = this.input.jumpHeld;
    if (this.prevJumpHeld && !jumpHeld) {
      this.player.applyJumpCut(this.physics.config.jumpCutMultiplier);
    }
    this.prevJumpHeld = jumpHeld;

    this.player.updateAnimation(dt, axis);

    // 4. Hazard & Pit Death Checks
    for (let i = 0; i < this.level.hazards.length; i++) {
      if (this.collision.checkHazardOverlap(this.player, this.level.hazards[i])) {
        this._killPlayer('OUCH!');
        break;
      }
    }

    if (!this.player.dead && this.player.y > this.level.height + 64) {
      this._killPlayer('WHOOPS!');
    }

    // 5. Goal & Hidden Exit Check (regular goal locked while Boss is active)
    const hitRegularGoal =
      !this.player.dead &&
      aabbIntersects(this.player, this.level.goal) &&
      !this.level.isGoalLocked();
    const hitHiddenExit =
      !this.player.dead &&
      Boolean(this.level.hiddenExit) &&
      aabbIntersects(this.player, this.level.hiddenExit);

    if (hitRegularGoal || hitHiddenExit) {
      const usedHiddenExit = Boolean(hitHiddenExit);
      const burstX = usedHiddenExit ? this.level.hiddenExit.x + 22 : this.level.goal.x + 24;
      const burstY = usedHiddenExit ? this.level.hiddenExit.y + 24 : this.level.goal.y + 20;
      this.sound.win();
      this.particles.spawnBurst(
        burstX,
        burstY,
        34,
        {
          colors: usedHiddenExit
            ? ['#c084fc', '#facc15', '#22d3ee', '#ffffff']
            : ['#fde047', '#22c55e', '#38bdf8', '#f43f5e'],
          speedMin: 90,
          speedMax: 290,
          size: 6,
          life: 0.85,
        }
      );

      if (!this.isCustomLevel) {
        const result = this.campaign.recordLevelCleared({
          levelDef: this.level.definition,
          levelId: this.level.id,
          levelNumber: this.level.definition.levelNumber || this.levelIndex + 1,
          worldNumber: this.level.definition.worldNumber || Math.floor(this.levelIndex / 5) + 1,
          time: this.levelElapsedTime,
          deaths: this.levelDeaths,
          coins: this.level.collectibles.collectedCoins,
          totalCoins: this.level.collectibles.totalCoins,
          gems: this.level.collectibles.collectedGems,
          totalGems: this.level.collectibles.totalGems,
          usedHiddenExit,
        });
        this.player.hasGoldenMallet = this.campaign.progress.unlockedSecretRewards.includes('golden_mallet');
        this.lastLevelResult = {
          ...result,
          levelTime: this.levelElapsedTime,
          deaths: this.levelDeaths,
          coins: this.level.collectibles.collectedCoins,
          totalCoins: this.level.collectibles.totalCoins,
          gems: this.level.collectibles.collectedGems,
          totalGems: this.level.collectibles.totalGems,
          usedHiddenExit,
        };
        this._emitAchievements(result.newlyUnlocked);
      } else {
        this.lastLevelResult = {
          rating: null,
          earnedWalletCoins: 0,
          newlyClaimedChallenges: [],
          newlyUnlockedRewards: [],
          newlyUnlocked: [],
          levelTime: this.levelElapsedTime,
          deaths: this.levelDeaths,
          coins: this.level.collectibles.collectedCoins,
          totalCoins: this.level.collectibles.totalCoins,
          gems: this.level.collectibles.collectedGems,
          totalGems: this.level.collectibles.totalGems,
          usedHiddenExit,
        };
      }

      if (!this.isCustomLevel && this.levelIndex + 1 < this.levelManager.getCount()) {
        this.state = GAME_STATES.LEVEL_COMPLETE;
      } else {
        this.state = GAME_STATES.GAME_COMPLETE;
      }
      this.input.clearAll();
      this._emitState();
      this._emitHud();
    }

    // 6. Smooth Camera Tracking
    this.camera.update(this.player, this.level, dt);

    // Periodic HUD timer update (10Hz max to avoid unnecessary React re-renders)
    this._hudSyncTimer += dt;
    if (this._hudSyncTimer >= 0.1) {
      this._hudSyncTimer = 0;
      this._emitHud();
    }
  }

  _render() {
    const ctx = this.ctx;
    ctx.save();

    // Scale to logical virtual height (540px) across DPR
    const worldScale = this.camera.scale * this.dpr;
    ctx.setTransform(worldScale, 0, 0, worldScale, 0, 0);

    const hasCamTroll =
      Math.abs(this.camera.trollTilt) > 0.001 ||
      Math.abs(this.camera.trollZoom - 1) > 0.001 ||
      this.camera.trollFlipX !== 1;

    ctx.save();
    if (hasCamTroll) {
      const cx = this.camera.viewWidth * 0.5;
      const cy = this.camera.viewHeight * 0.5;
      ctx.translate(cx, cy);
      ctx.rotate(this.camera.trollTilt);
      ctx.scale(this.camera.trollZoom * this.camera.trollFlipX, this.camera.trollZoom);
      ctx.translate(-cx, -cy);
    }

    // 1. Parallax Sky & Hills (in virtual screen space)
    this.level.renderBackground(ctx, this.camera);

    // 2. World Space Entities
    ctx.save();
    ctx.translate(-(this.camera.x + this.camera.shakeOffsetX), -(this.camera.y + this.camera.shakeOffsetY));

    this.level.renderWorld(ctx, this.camera);
    this.surpriseManager.renderWorld(ctx, this.camera);
    this.player.render(ctx);
    this.particles.render(ctx, this.camera);

    ctx.restore();
    ctx.restore();

    // 3. Virtual Screen Space Overlays (Fake Victory / Troll Alert Banners)
    this.surpriseManager.renderScreenOverlay(ctx, this.camera.viewWidth);

    ctx.restore();
  }

  _emitState() {
    if (this.callbacks.onStateChange) {
      this.callbacks.onStateChange(this.state);
    }
  }

  _emitHud() {
    if (!this.callbacks.onHudUpdate) return;
    const roundedTime = Math.floor(this.levelElapsedTime * 10) / 10;
    this._lastReportedTime = roundedTime;
    const activeBoss = this.level.bossManager.getActiveBoss();
    this.callbacks.onHudUpdate({
      levelIndex: this.levelIndex,
      levelCount: this.levelManager.getCount(),
      levelNumber: this.level.definition.levelNumber || this.levelIndex + 1,
      worldNumber: this.level.definition.worldNumber || Math.floor(this.levelIndex / 5) + 1,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      worldId: this.level.worldId,
      isCustomLevel: this.isCustomLevel,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      boss: activeBoss
        ? {
            name: activeBoss.name,
            hp: activeBoss.hp,
            maxHp: activeBoss.maxHp,
            phase: activeBoss.phase,
            vulnerable: activeBoss.vulnerable,
          }
        : null,
      deaths: this.deaths,
      levelDeaths: this.levelDeaths,
      levelTime: this.levelElapsedTime,
      totalTime: this.totalElapsedTime,
      checkpointReached: this.checkpointReached,
      coinsCollected: this.level.collectibles.collectedCoins,
      totalCoins: this.level.collectibles.totalCoins,
      gemsCollected: this.level.collectibles.collectedGems,
      totalGems: this.level.collectibles.totalGems,
      controlsReversed: this.player.controlsReversedTimer > 0,
      difficulty: this.difficultyController.mode,
      hasHiddenExit: Boolean(this.level.hiddenExit),
      starConfig: this.level.definition.starConfig || null,
      lastLevelResult: this.lastLevelResult,
      campaignSummary: this.campaign.getSummary(),
    });
  }
}
