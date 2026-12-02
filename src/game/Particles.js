/**
 * Fixed-size pooled particle and floating cartoon text popup system.
 * Avoids per-frame object allocations and GC pauses.
 */
export class ParticlePool {
  constructor(maxParticles = 180, maxPopups = 14) {
    this.particles = Array.from({ length: maxParticles }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      color: '#ffffff',
      alpha: 1,
      life: 0,
      maxLife: 0.5,
      gravity: 400,
      shape: 'circle',
      rotation: 0,
      vRot: 0,
    }));
    this.cursor = 0;

    this.popups = Array.from({ length: maxPopups }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -55,
      text: '',
      color: '#ffffff',
      stroke: '#1e293b',
      life: 0,
      maxLife: 0.9,
    }));
    this.popupCursor = 0;
  }

  clear() {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < this.popups.length; i++) {
      this.popups[i].active = false;
    }
  }

  spawn(x, y, vx, vy, options = {}) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;

    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = options.size ?? 5;
    p.color = options.color ?? '#ffffff';
    p.alpha = 1;
    p.life = 0;
    p.maxLife = options.life ?? 0.45;
    p.gravity = options.gravity ?? 420;
    p.shape = options.shape ?? 'circle';
    p.rotation = options.rotation ?? 0;
    p.vRot = options.vRot ?? 0;
  }

  spawnBurst(x, y, count, options = {}) {
    const colors = options.colors || ['#ffffff', '#fde047', '#38bdf8'];
    const speedMin = options.speedMin ?? 50;
    const speedMax = options.speedMax ?? 180;
    const angleMin = options.angleMin ?? 0;
    const angleMax = options.angleMax ?? Math.PI * 2;

    for (let i = 0; i < count; i++) {
      const angle = angleMin + Math.random() * (angleMax - angleMin);
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const color = colors[i % colors.length];
      this.spawn(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, {
        size: (options.size ?? 5) * (0.7 + Math.random() * 0.6),
        color,
        life: (options.life ?? 0.5) * (0.75 + Math.random() * 0.5),
        gravity: options.gravity ?? 520,
        shape: options.shape ?? (i % 2 === 0 ? 'circle' : 'square'),
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  spawnPopup(x, y, text, color = '#fef08a') {
    const pop = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % this.popups.length;

    pop.active = true;
    pop.x = x;
    pop.y = y;
    pop.vy = -52;
    pop.text = text;
    pop.color = color;
    pop.stroke = '#0f172a';
    pop.life = 0;
    pop.maxLife = 0.85;
  }

  update(dt) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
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
      p.alpha = 1 - p.life / p.maxLife;
    }

    for (let i = 0; i < this.popups.length; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.25, dt);
    }
  }

  render(ctx, camera) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      if (!camera.isVisible(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2, 24)) continue;

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      if (p.shape === 'square') {
        ctx.rotate(p.rotation);
        const half = p.size * 0.8;
        ctx.fillRect(-half, -half, half * 2, half * 2);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.font = '700 17px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    for (let i = 0; i < this.popups.length; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      const progress = pop.life / pop.maxLife;
      const alpha = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
      const scale = progress < 0.15 ? 0.7 + (progress / 0.15) * 0.4 : 1.0;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pop.x, pop.y);
      ctx.scale(scale, scale);
      ctx.lineWidth = 4;
      ctx.strokeStyle = pop.stroke;
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}
