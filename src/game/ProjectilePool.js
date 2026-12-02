import { aabbIntersects } from './Collision.js';

/**
 * Fixed-size Object Pool for enemy and boss projectiles.
 * Supports aerial bolts, arcing magma orbs, spinning gears, and ground shockwaves.
 */
export class ProjectilePool {
  constructor(capacity = 48) {
    this.items = Array.from({ length: capacity }, () => ({
      active: false,
      id: 0,
      kind: 'bat_bolt', // 'bat_bolt' | 'magma_orb' | 'lava_wave' | 'gear_shot' | 'shockwave'
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      vx: 0,
      vy: 0,
      gravity: 0,
      damage: 1,
      life: 0,
      maxLife: 3.5,
      rotation: 0,
      vRot: 0,
      fromPlayer: false,
      deflectable: true,
      groundSkim: false,
      _lastHitId: 0,
    }));
    this._nextId = 1;
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
  }

  spawn(cfg) {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) {
        p.active = true;
        p.id = this._nextId++;
        p.kind = cfg.kind || 'bat_bolt';
        p.x = cfg.x;
        p.y = cfg.y;
        p.width = cfg.width ?? 16;
        p.height = cfg.height ?? 16;
        p.vx = cfg.vx ?? 0;
        p.vy = cfg.vy ?? 0;
        p.gravity = cfg.gravity ?? 0;
        p.damage = cfg.damage ?? 1;
        p.life = 0;
        p.maxLife = cfg.maxLife ?? 3.5;
        p.rotation = 0;
        p.vRot = cfg.vRot ?? 8;
        p.fromPlayer = Boolean(cfg.fromPlayer);
        p.deflectable = cfg.deflectable !== false;
        p.groundSkim = Boolean(cfg.groundSkim);
        p._lastHitId = 0;
        return p;
      }
    }
    return null;
  }

  update(dt, level, onExpire) {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) continue;

      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }

      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;

      if (p.x < -80 || p.x > level.width + 80 || p.y > level.height + 80 || p.y < -220) {
        p.active = false;
        continue;
      }

      if (!p.groundSkim) {
        const nearby = level.staticGrid.query(p.x, p.y, p.width, p.height);
        let hitWall = false;
        for (let j = 0; j < nearby.length; j++) {
          const plat = nearby[j];
          if (!plat.active || !plat.isSolidNow()) continue;
          if (plat.type === 'invisible' && !plat.revealed) continue;
          if (aabbIntersects(p, plat)) {
            hitWall = true;
            break;
          }
        }
        if (hitWall) {
          p.active = false;
          if (onExpire) onExpire(p);
        }
      }
    }
  }

  checkPlayerHit(player) {
    if (player.dead || player.invulnTimer > 0) return null;
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active || p.fromPlayer) continue;
      if (
        player.x + 3 < p.x + p.width - 2 &&
        player.x + player.width - 3 > p.x + 2 &&
        player.y + 4 < p.y + p.height - 2 &&
        player.y + player.height - 2 > p.y + 2
      ) {
        p.active = false;
        return p;
      }
    }
    return null;
  }

  deflectWithAttack(attackBox, facing) {
    if (!attackBox) return 0;
    let deflected = 0;
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active || p.fromPlayer || !p.deflectable) continue;
      if (aabbIntersects(attackBox, p)) {
        p.fromPlayer = true;
        p.vx = facing * Math.max(260, Math.abs(p.vx) * 1.35);
        p.vy = -60;
        p.life = 0;
        p.maxLife = 1.6;
        deflected++;
      }
    }
    return deflected;
  }

  render(ctx, camera) {
    const ink = '#1e293b';
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      if (!camera.isVisible(p.x - 8, p.y - 8, p.width + 16, p.height + 16)) continue;

      const cx = p.x + p.width * 0.5;
      const cy = p.y + p.height * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      if (p.kind === 'bat_bolt') {
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.fromPlayer ? '#38bdf8' : '#c084fc';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.width * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-2, -2, p.width * 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'magma_orb') {
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.fromPlayer ? '#38bdf8' : '#f97316';
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, p.width * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, p.width * 0.24, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'lava_wave' || p.kind === 'shockwave' || p.kind === 'glitch_wave') {
        ctx.fillStyle =
          p.kind === 'lava_wave' ? '#fb923c' : p.kind === 'glitch_wave' ? '#ec4899' : '#38bdf8';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-p.width * 0.5, p.height * 0.5);
        ctx.quadraticCurveTo(0, -p.height * 0.9, p.width * 0.5, p.height * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'gear_shot') {
        ctx.rotate(p.rotation);
        const r = p.width * 0.46;
        ctx.beginPath();
        for (let t = 0; t < 12; t++) {
          const rad = t % 2 === 0 ? r + 2 : r - 3;
          const a = (t * Math.PI) / 6;
          if (t === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fillStyle = p.fromPlayer ? '#38bdf8' : '#e2e8f0';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (p.kind === 'rock_boulder') {
        ctx.rotate(p.rotation);
        const r = p.width * 0.48;
        ctx.fillStyle = p.fromPlayer ? '#38bdf8' : '#78716c';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a8a29e';
        ctx.beginPath();
        ctx.arc(-r * 0.28, -r * 0.25, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ice_shard') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.rotate(ang);
        ctx.fillStyle = p.fromPlayer ? '#fde047' : '#bae6fd';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(p.width * 0.55, 0);
        ctx.lineTo(-p.width * 0.45, -p.height * 0.4);
        ctx.lineTo(-p.width * 0.3, 0);
        ctx.lineTo(-p.width * 0.45, p.height * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'shadow_orb') {
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.fromPlayer ? '#38bdf8' : '#7e22ce';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, p.width * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(0, 0, p.width * 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'chaos_bolt') {
        ctx.rotate(p.rotation);
        const hw = p.width * 0.48;
        const hh = p.height * 0.48;
        ctx.fillStyle = p.fromPlayer ? '#4ade80' : '#22d3ee';
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -hh);
        ctx.lineTo(hw, 0);
        ctx.lineTo(0, hh);
        ctx.lineTo(-hw, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }
}
