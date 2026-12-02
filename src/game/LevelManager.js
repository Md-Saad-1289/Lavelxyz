import { CAMPAIGN_LEVELS } from './CampaignLevels.js';
import { Level } from './Level.js';
import { buildLevelFromGrid } from './LevelData.js';

/**
 * Reusable LevelManager handling campaign stage indexing, custom JSON levels,
 * and clean Level instantiation.
 */
export class LevelManager {
  constructor(levels = CAMPAIGN_LEVELS) {
    this.campaignLevels = levels;
    this.currentIndex = 0;
    this.isCustom = false;
  }

  getCount() {
    return this.campaignLevels.length;
  }

  getDefinition(index) {
    const safeIdx = Math.max(0, Math.min(this.campaignLevels.length - 1, index));
    return this.campaignLevels[safeIdx];
  }

  createCampaignLevel(index) {
    const safeIdx = Math.max(0, Math.min(this.campaignLevels.length - 1, index));
    this.currentIndex = safeIdx;
    this.isCustom = false;
    return new Level(this.campaignLevels[safeIdx]);
  }

  createCustomLevel(levelJson) {
    const normalized = buildLevelFromGrid(levelJson);
    this.isCustom = true;
    return new Level(normalized);
  }
}
