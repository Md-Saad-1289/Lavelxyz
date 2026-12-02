/**
 * Configurable Difficulty Controller that adapts event complexity and fairness
 * based on player progress, failure zones, and selected difficulty preset.
 */
export const DIFFICULTY_PRESETS = Object.freeze({
  chill: {
    id: 'chill',
    label: 'Chill',
    baseComplexity: 0.35,
    cooldownMultiplier: 1.45,
    warningDelayMultiplier: 1.35,
    maxConcurrentEvents: 1,
  },
  adaptive: {
    id: 'adaptive',
    label: 'Adaptive',
    baseComplexity: 0.62,
    cooldownMultiplier: 1.0,
    warningDelayMultiplier: 1.0,
    maxConcurrentEvents: 2,
  },
  chaotic: {
    id: 'chaotic',
    label: 'Chaotic',
    baseComplexity: 0.9,
    cooldownMultiplier: 0.72,
    warningDelayMultiplier: 0.85,
    maxConcurrentEvents: 3,
  },
});

export class DifficultyController {
  constructor(mode = 'adaptive') {
    this.mode = DIFFICULTY_PRESETS[mode] ? mode : 'adaptive';
  }

  setMode(mode) {
    if (DIFFICULTY_PRESETS[mode]) {
      this.mode = mode;
    }
  }

  getPreset() {
    return DIFFICULTY_PRESETS[this.mode];
  }

  /**
   * Computes current adaptive tuning parameters without punishing struggling players.
   */
  evaluate(behaviorProfile, levelIndex = 0, zoneFailures = 0) {
    const preset = this.getPreset();
    let complexity = preset.baseComplexity + levelIndex * 0.08;

    if (this.mode === 'adaptive') {
      // Reward skilled dodging/speed with smarter tricks
      const skillBoost = Math.min(0.22, behaviorProfile.trapsDodged * 0.045);
      const paceBoost = behaviorProfile.avgSpeed > 205 ? 0.08 : 0;
      complexity += skillBoost + paceBoost;

      // Protect new or struggling players from unfair punishment
      const strugglePenalty =
        Math.min(0.32, behaviorProfile.consecutiveDeaths * 0.09) +
        Math.min(0.24, Math.max(0, zoneFailures - 1) * 0.12);
      complexity -= strugglePenalty;
    } else if (this.mode === 'chill') {
      complexity -= Math.min(0.2, behaviorProfile.consecutiveDeaths * 0.07);
    }

    complexity = Math.max(0.2, Math.min(1.0, complexity));

    // Struggling players get longer warning telegraphs & longer cooldowns
    const mercyFactor =
      behaviorProfile.consecutiveDeaths >= 3 || zoneFailures >= 3 ? 1.35 : 1.0;

    return {
      mode: this.mode,
      complexity,
      cooldownMultiplier: preset.cooldownMultiplier * mercyFactor,
      warningDelayMultiplier: preset.warningDelayMultiplier * mercyFactor,
      maxConcurrentEvents:
        zoneFailures >= 3 ? 1 : preset.maxConcurrentEvents,
      suppressLethalSurprise: zoneFailures >= 4 || behaviorProfile.consecutiveDeaths >= 5,
    };
  }
}
