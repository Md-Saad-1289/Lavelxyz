import { aabbIntersects } from './Collision.js';

/**
 * Handles world-specific environmental interactions:
 * - Lava pools (bubbling lethal zones)
 * - Wind gust zones (horizontal/vertical aerodynamic forces)
 * - Timed Factory Machinery (steam jets, saw gears, piston crushers)
 */
export class EnvironmentManager {
  constructor(envHazards = [], windZones = []) {
    this.hazards = envHazards.map((h) => new EnvironmentalHazard(h));
    this.windZones = windZones.map((w) => new WindZone(w));
    this.animTime = 0;
  }

  reset() {
    this.animTime = 0;
    for (let i = 0; i < this.hazards.length; i++) {
      this.hazards[i].reset();
    }
    for (let i = 0; i < this.windZones.length; i++) {
      this.windZones[i].reset();
    }
  }

  update(dt, player, callbacks = {}) {
    this.animTime += dt;

    let windX = 0;
    let windY = 0;
    for (let i = 0; i < this.windZones.length; i++) {
      const wz = this.windZones[i];
      wz.update(dt);
      if (!player.dead && aabbIntersects(player, wz)) {
        windX += wz.forceX;
        windY += wz.forceY;
      }
    }
    player.windForceX = windX;
    player.windForceY = windY;

    for (let i = 0; i < this.hazards.length; i++) {
      const hz = this.hazards[i];
      hz.update(dt);
      if (!player.dead && hz.isLethal()) {
        const hb = hz.getHurtbox();
        if (
          player.x + 2 < hb.x + hb.width &&
          player.x + player.width - 2 > hb.x &&
          player.y + 3 < hb.y + hb.height &&
          player.y + player.height - 1 > hb.y
        ) {
          if (callbacks.onEnvHazardHit) {
            callbacks.onEnvHazardHit(hz);
          }
          return;
        }
      }
    }
  }

  render(ctx, camera) {
    for (let i = 0; i < this.windZones.length; i++) {
      const wz = this.windZones[i];
      if (camera.isVisible(wz.x, wz.y, wz.width, wz.height)) {
        wz.render(ctx);
      }
    }
    for (let i = 0; i < this.hazards.length; i++) {
      const hz = this.hazards[i];
      if (camera.isVisible(hz.x - 16, hz.y - 16, hz.width + 32, hz.height + 32)) {
        hz.render(ctx, this.animTime);
      }
    }
  }
}

class WindZone {
  constructor(def) {
    this.x = def.x;
    this.y = def.y;
    this.width = def.width;
    this.height = def.height;
    this.forceX = def.forceX ?? 0;
    this.forceY = def.forceY ?? -1350;
    this.animTime = 0;
  }

  reset() {
    this.animTime = 0;
  }

  update(dt) {
    this.animTime += dt;
  }

  render(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.fillRect(this.x, this.y, this.width, this.height);
    ctx.strokeRect(this.x, this.y, this.width, this.height);
    ctx.setLineDash([]);

    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';

    const horizontal = Math.abs(this.forceX) > Math.abs(this.forceY);
    if (horizontal) {
      const dir = this.forceX >= 0 ? 1 : -1;
      const offset = ((this.animTime * 110) % 48) * dir;
      for (let py = this.y + 18; py < this.y + this.height - 10; py += 26) {
        for (let px = this.x - 48; px < this.x + this.width + 48; px += 48) {
          const sx = px + offset;
          ctx.beginPath();
          ctx.moveTo(sx, py);
          ctx.lineTo(sx + 20 * dir, py);
          ctx.stroke();
        }
      }
    } else {
      const dir = this.forceY >= 0 ? 1 : -1;
      const offset = ((this.animTime * 95) % 42) * dir;
      for (let px = this.x + 18; px < this.x + this.width - 10; px += 28) {
        for (let py = this.y - 42; py < this.y + this.height + 42; py += 42) {
          const sy = py + offset;
          ctx.beginPath();
          ctx.moveTo(px, sy);
          ctx.lineTo(px, sy + 18 * dir);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }
}

class EnvironmentalHazard {
  constructor(def) {
    this.baseX = def.x;
    this.baseY = def.y;
    this.x = def.x;
    this.y = def.y;
    this.width = def.width;
    this.height = def.height;
    this.type = def.type; // 'lava' | 'steam_jet' | 'saw_gear'

    // Timed cycle for factory steam_jet
    this.idleDuration = def.idleDuration ?? 1.6;
    this.warningDuration = def.warningDuration ?? 0.55;
    this.activeDuration = def.activeDuration ?? 1.1;
    this.phaseOffset = def.phaseOffset ?? 0;
    this.cycleTime = this.phaseOffset;
    this.jetState = 'idle'; // 'idle' | 'warning' | 'active'

    // Patrol parameters for saw_gear
    this.moveX = def.moveX ?? 0;
    this.moveY = def.moveY ?? 0;
    this.speed = def.speed ?? 2.0;
    this.phase = def.phaseOffset ?? 0;
  }

  reset() {
    this.x = this.baseX;
    this.y = this.baseY;
    this.cycleTime = this.phaseOffset;
    this.jetState = 'idle';
    this.phase = this.phaseOffset;
  }

  update(dt) {
    if (this.type === 'steam_jet') {
      this.cycleTime += dt;
      const total = this.idleDuration + this.warningDuration + this.activeDuration;
      const t = ((this.cycleTime % total) + total) % total;
      if (t < this.idleDuration) {
        this.jetState = 'idle';
      } else if (t < this.idleDuration + this.warningDuration) {
        this.jetState = 'warning';
      } else {
        this.jetState = 'active';
      }
    } else if (this.type === 'saw_gear') {
      this.phase += dt * this.speed;
      const t = (1 - Math.cos(this.phase)) * 0.5;
      this.x = this.baseX + this.moveX * t;
      this.y = this.baseY + this.moveY * t;
    }
  }

  isLethal() {
    if (this.type === 'steam_jet') return this.jetState === 'active';
    return true;
  }

  getHurtbox() {
    if (this.type === 'lava') {
      return {
        x: this.x + 2,
        y: this.y + 6,
        width: Math.max(4, this.width - 4),
        height: Math.max(4, this.height - 6),
      };
    }
    return {
      x: this.x + 5,
      y: this.y + 5,
      width: Math.max(4, this.width - 10),
      height: Math.max(4, this.height - 10),
    };
  }

  render(ctx, animTime) {
    const ink = '#1e293b';

    if (this.type === 'lava') {
      ctx.save();
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(this.x, this.y, this.width, this.height);

      // Glowing molten top crust
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y + 8);
      for (let lx = 0; lx <= this.width; lx += 16) {
        const wave = Math.sin(animTime * 4 + lx * 0.12) * 3.5;
        ctx.lineTo(this.x + lx, this.y + 3 + wave);
      }
      ctx.lineTo(this.x + this.width, this.y + 12);
      ctx.lineTo(this.x, this.y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (this.type === 'steam_jet') {
      ctx.save();
      // Nozzle base at bottom
      const baseY = this.y + this.height - 10;
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.fillRect(this.x + 2, baseY, this.width - 4, 10);
      ctx.strokeRect(this.x + 2, baseY, this.width - 4, 10);

      if (this.jetState === 'warning') {
        const pulse = 0.5 + Math.sin(animTime * 28) * 0.5;
        ctx.fillStyle = `rgba(251, 146, 60, ${(0.45 + pulse * 0.4).toFixed(2)})`;
        ctx.fillRect(this.x + 6, baseY - 12, this.width - 12, 12);
      } else if (this.jetState === 'active') {
        const grad = ctx.createLinearGradient(0, baseY, 0, this.y);
        grad.addColorStop(0, '#f97316');
        grad.addColorStop(0.5, '#fbbf24');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
        ctx.fillStyle = grad;
        ctx.fillRect(this.x + 4, this.y, this.width - 8, this.height - 10);
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.8)';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x + 4, this.y, this.width - 8, this.height - 10);
      }
      ctx.restore();
      return;
    }

    if (this.type === 'saw_gear') {
      const cx = this.x + this.width * 0.5;
      const cy = this.y + this.height * 0.5;
      const r = Math.min(this.width, this.height) * 0.46;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(animTime * 8);

      ctx.beginPath();
      const teeth = 10;
      for (let i = 0; i < teeth * 2; i++) {
        const rad = i % 2 === 0 ? r + 4 : r - 4;
        const a = (i * Math.PI) / teeth;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
