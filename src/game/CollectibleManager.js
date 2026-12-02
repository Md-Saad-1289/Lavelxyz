import { aabbIntersects } from './Collision.js';

/**
 * Collectible & Secret Item Manager.
 * Supports Golden Coins ('coin'), Hidden Secret Gems ('secret_gem'), and Bonus Hearts ('heart').
 * Zero per-frame allocations; camera-culled rendering.
 */
export class CollectibleManager {
  constructor(defs = []) {
    this.items = defs.map((d, idx) => {
      const type = d.type || 'coin'; // 'coin' | 'secret_gem' | 'treasure' | 'heart'
      const isTreasure = type === 'secret_gem' || type === 'treasure';
      return {
        id: d.id ?? `col_${idx}`,
        type,
        x: d.x,
        y: d.y,
        width: type === 'treasure' ? 28 : isTreasure ? 24 : 22,
        height: type === 'treasure' ? 24 : isTreasure ? 24 : 22,
        secret: d.secret ?? isTreasure,
        coinValue: d.coinValue ?? (type === 'treasure' ? 5 : type === 'coin' ? 1 : 0),
        collected: false,
        bobPhase: (d.x * 0.025 + idx * 0.7) % (Math.PI * 2),
      };
    });

    this.totalCoins = 0;
    this.totalGems = 0;
    this.collectedCoins = 0;
    this.collectedGems = 0;
    this._recount();
  }

  _recount() {
    let tc = 0;
    let tg = 0;
    let cc = 0;
    let cg = 0;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.type === 'coin') {
        tc++;
        if (it.collected) cc++;
      } else if (it.type === 'secret_gem' || it.type === 'treasure') {
        tg++;
        if (it.collected) cg++;
      }
    }
    this.totalCoins = tc;
    this.totalGems = tg;
    this.collectedCoins = cc;
    this.collectedGems = cg;
  }

  resetFull() {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].collected = false;
    }
    this._recount();
  }

  update(dt, player, callbacks = {}) {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.collected) continue;
      it.bobPhase += dt * 4.2;

      if (!player.dead && aabbIntersects(player, it)) {
        it.collected = true;
        this._recount();
        if (callbacks.onCollectiblePickup) {
          callbacks.onCollectiblePickup(it);
        }
      }
    }
  }

  render(ctx, camera) {
    const ink = '#1e293b';
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.collected) continue;
      if (!camera.isVisible(it.x - 10, it.y - 10, it.width + 20, it.height + 20)) continue;

      const cx = it.x + it.width * 0.5;
      const cy = it.y + it.height * 0.5 + Math.sin(it.bobPhase) * 4;

      ctx.save();
      ctx.translate(cx, cy);

      if (it.type === 'treasure') {
        // Cartoon Hidden Treasure Chest
        ctx.fillStyle = '#b45309';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, -3, 12, Math.PI, 0);
        ctx.lineTo(12, 10);
        ctx.lineTo(-12, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Lid gold trim
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-12, -3, 24, 4);
        ctx.strokeRect(-12, -3, 24, 4);

        // Lock clasp
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-3.5, -4, 7, 7);
        ctx.strokeRect(-3.5, -4, 7, 7);
      } else if (it.type === 'secret_gem') {
        // Faceted glowing secret gem
        ctx.fillStyle = '#a855f7';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(11, -2);
        ctx.lineTo(0, 12);
        ctx.lineTo(-11, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(6, -1);
        ctx.lineTo(0, 6);
        ctx.lineTo(-6, -1);
        ctx.closePath();
        ctx.fill();
      } else if (it.type === 'heart') {
        ctx.fillStyle = '#fb7185';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(-4.5, -3, 5.2, Math.PI, 0);
        ctx.arc(4.5, -3, 5.2, Math.PI, 0);
        ctx.lineTo(0, 9.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Golden Cartoon Coin
        const spinWidth = 0.65 + Math.abs(Math.cos(it.bobPhase * 0.6)) * 0.35;
        ctx.scale(spinWidth, 1);
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-2, -5, 4, 10);
      }

      ctx.restore();
    }
  }
}
