/**
 * Six distinct World Environments with unique palettes, cached offscreen backdrops,
 * lightweight parallax layers, platform skins, and ambient props.
 */
export const WORLD_ENVIRONMENTS = Object.freeze({
  green_valley: {
    id: 'green_valley',
    name: 'Green Valley',
    subtitle: 'Sunny meadows, secret hills, and sneaky bridges.',
    skyTop: '#38bdf8',
    skyBottom: '#bae6fd',
    hillBack: '#7dd3fc',
    hillMid: '#4ade80',
    hillFront: '#86efac',
    grassColor: '#22c55e',
    dirtColor: '#b45309',
    accentColor: '#fde047',
    propType: 'bush',
    hasStars: false,
    hasEmbers: false,
    hasSnow: false,
    hasGears: false,
  },
  lava_world: {
    id: 'lava_world',
    name: 'Lava World',
    subtitle: 'Volcanic basalt, bubbling magma, and falling boulders.',
    skyTop: '#450a0a',
    skyBottom: '#ea580c',
    hillBack: '#7c2d12',
    hillMid: '#431407',
    hillFront: '#292524',
    grassColor: '#f97316',
    dirtColor: '#44403c',
    accentColor: '#fb923c',
    propType: 'basalt_spire',
    hasStars: false,
    hasEmbers: true,
    hasSnow: false,
    hasGears: false,
  },
  frozen_world: {
    id: 'frozen_world',
    name: 'Frozen World',
    subtitle: 'Slippery ice rinks, falling icicles, and aurora skies.',
    skyTop: '#0f172a',
    skyBottom: '#38bdf8',
    hillBack: '#1e3a8a',
    hillMid: '#7dd3fc',
    hillFront: '#e0f2fe',
    grassColor: '#7dd3fc',
    dirtColor: '#1e40af',
    accentColor: '#a5f3fc',
    propType: 'pine_snow',
    hasStars: true,
    hasEmbers: false,
    hasSnow: true,
    hasGears: false,
  },
  haunted_forest: {
    id: 'haunted_forest',
    name: 'Haunted Forest',
    subtitle: 'Eerie moonlight, hidden ghost paths, and sneaky ambushes.',
    skyTop: '#1e1b4b',
    skyBottom: '#4c1d95',
    hillBack: '#312e81',
    hillMid: '#1e1b4b',
    hillFront: '#0f172a',
    grassColor: '#a855f7',
    dirtColor: '#334155',
    accentColor: '#c084fc',
    propType: 'dead_tree',
    hasStars: true,
    hasEmbers: false,
    hasSnow: false,
    hasGears: false,
  },
  mechanical_factory: {
    id: 'mechanical_factory',
    name: 'Mechanical Factory',
    subtitle: 'Steam vents, spinning gears, and moving steel walls.',
    skyTop: '#1e293b',
    skyBottom: '#475569',
    hillBack: '#334155',
    hillMid: '#1e293b',
    hillFront: '#0f172a',
    grassColor: '#f59e0b',
    dirtColor: '#475569',
    accentColor: '#fbbf24',
    propType: 'pipe_valve',
    hasStars: false,
    hasEmbers: false,
    hasSnow: false,
    hasGears: true,
  },
  sky_world: {
    id: 'sky_world',
    name: 'Sky World',
    subtitle: 'Floating islands, wind gusts, and high-altitude tricks.',
    skyTop: '#0284c7',
    skyBottom: '#fef08a',
    hillBack: '#bae6fd',
    hillMid: '#e0f2fe',
    hillFront: '#ffffff',
    grassColor: '#38bdf8',
    dirtColor: '#d97706',
    accentColor: '#fde047',
    propType: 'cloud_pillar',
    hasStars: false,
    hasEmbers: false,
    hasSnow: false,
    hasGears: false,
    hasChaosGlitch: false,
  },
  chaos_dimension: {
    id: 'chaos_dimension',
    name: 'Chaos Dimension',
    subtitle: 'Reality tears, gravity inversions, and The Game Master.',
    skyTop: '#17092b',
    skyBottom: '#701a75',
    hillBack: '#4c1d95',
    hillMid: '#3b0764',
    hillFront: '#1e1b4b',
    grassColor: '#ec4899',
    dirtColor: '#312e81',
    accentColor: '#22d3ee',
    propType: 'chaos_crystal',
    hasStars: true,
    hasEmbers: false,
    hasSnow: false,
    hasGears: false,
    hasChaosGlitch: true,
  },
});

export class WorldEnvironmentRenderer {
  constructor() {
    this._skyCacheCanvas = null;
    this._skyCacheKey = '';
  }

  _ensureSkyCache(env, vw, vh) {
    const key = `${env.id}_${Math.ceil(vw)}_${Math.ceil(vh)}`;
    if (this._skyCacheCanvas && this._skyCacheKey === key) {
      return this._skyCacheCanvas;
    }

    if (typeof document === 'undefined') return null;

    if (!this._skyCacheCanvas) {
      this._skyCacheCanvas = document.createElement('canvas');
    }
    this._skyCacheCanvas.width = Math.max(1, Math.ceil(vw));
    this._skyCacheCanvas.height = Math.max(1, Math.ceil(vh));
    this._skyCacheKey = key;

    const bctx = this._skyCacheCanvas.getContext('2d');
    const grad = bctx.createLinearGradient(0, 0, 0, vh);
    grad.addColorStop(0, env.skyTop);
    grad.addColorStop(1, env.skyBottom);
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, vw, vh);

    // Stars / Moon / Sun / Aurora cached once per resize & world change
    if (env.hasStars) {
      bctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 197 + 43) % 1000) * 0.001 * vw;
        const sy = ((i * 131 + 19) % 1000) * 0.00052 * vh;
        const r = (i % 3) + 1;
        bctx.beginPath();
        bctx.arc(sx, sy, r, 0, Math.PI * 2);
        bctx.fill();
      }
      if (env.id === 'haunted_forest') {
        bctx.fillStyle = '#fef08a';
        bctx.beginPath();
        bctx.arc(vw * 0.82, vh * 0.18, 34, 0, Math.PI * 2);
        bctx.fill();
      } else if (env.id === 'frozen_world') {
        const aurora = bctx.createLinearGradient(0, vh * 0.08, vw, vh * 0.34);
        aurora.addColorStop(0, 'rgba(34, 211, 238, 0)');
        aurora.addColorStop(0.5, 'rgba(52, 211, 153, 0.25)');
        aurora.addColorStop(1, 'rgba(167, 139, 250, 0)');
        bctx.fillStyle = aurora;
        bctx.fillRect(0, vh * 0.08, vw, vh * 0.28);
      } else if (env.id === 'chaos_dimension') {
        // Dimensional vortex ring & subtle neon rift grid
        const rift = bctx.createRadialGradient(vw * 0.78, vh * 0.24, 12, vw * 0.78, vh * 0.24, 110);
        rift.addColorStop(0, 'rgba(34, 211, 238, 0.55)');
        rift.addColorStop(0.5, 'rgba(236, 72, 153, 0.28)');
        rift.addColorStop(1, 'rgba(23, 9, 43, 0)');
        bctx.fillStyle = rift;
        bctx.beginPath();
        bctx.arc(vw * 0.78, vh * 0.24, 110, 0, Math.PI * 2);
        bctx.fill();
      }
    } else if (env.id === 'sky_world' || env.id === 'green_valley') {
      bctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
      bctx.beginPath();
      bctx.arc(vw * 0.84, vh * 0.17, env.id === 'sky_world' ? 38 : 28, 0, Math.PI * 2);
      bctx.fill();
    }

    return this._skyCacheCanvas;
  }

  renderBackground(ctx, camera, env) {
    const vw = camera.viewWidth;
    const vh = camera.viewHeight;

    const cachedSky = this._ensureSkyCache(env, vw, vh);
    if (cachedSky) {
      ctx.drawImage(cachedSky, 0, 0, vw, vh);
    } else {
      ctx.fillStyle = env.skyTop;
      ctx.fillRect(0, 0, vw, vh);
    }

    // Parallax Layer 1: Clouds or Industrial Gears / Moonlit Mist
    const now = performance.now() * 0.001;
    if (env.hasGears) {
      const gearOffset = -(camera.x * 0.16) % 340;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      for (let gx = gearOffset - 340; gx < vw + 340; gx += 340) {
        this._drawGear(ctx, gx + 90, 110, 44, now * 0.6);
        this._drawGear(ctx, gx + 225, 165, 32, -now * 0.9);
      }
      ctx.restore();
    } else {
      const cloudOffset = -(camera.x * 0.18) % 360;
      ctx.fillStyle =
        env.id === 'lava_world'
          ? 'rgba(251, 146, 60, 0.18)'
          : env.id === 'haunted_forest'
          ? 'rgba(192, 132, 252, 0.14)'
          : 'rgba(255, 255, 255, 0.72)';
      for (let cx = cloudOffset - 360; cx < vw + 360; cx += 360) {
        this._drawCloud(ctx, cx + 60, 80, 1);
        this._drawCloud(ctx, cx + 230, 132, 0.78);
      }
    }

    // Parallax Layer 2: Distant Mountains / Spires / Factory Silhouettes
    const hillOffset = -(camera.x * 0.32) % 480;
    ctx.fillStyle = env.hillBack;
    ctx.beginPath();
    ctx.moveTo(0, vh);
    if (env.id === 'lava_world' || env.id === 'frozen_world') {
      for (let hx = hillOffset - 480; hx <= vw + 480; hx += 240) {
        ctx.lineTo(hx + 120, vh - 190);
        ctx.lineTo(hx + 240, vh - 65);
      }
    } else if (env.id === 'mechanical_factory') {
      for (let hx = hillOffset - 480; hx <= vw + 480; hx += 240) {
        ctx.lineTo(hx + 40, vh - 165);
        ctx.lineTo(hx + 110, vh - 165);
        ctx.lineTo(hx + 110, vh - 105);
        ctx.lineTo(hx + 185, vh - 195);
        ctx.lineTo(hx + 215, vh - 195);
        ctx.lineTo(hx + 240, vh - 75);
      }
    } else {
      for (let hx = hillOffset - 480; hx <= vw + 480; hx += 240) {
        ctx.quadraticCurveTo(hx + 120, vh - 175, hx + 240, vh - 62);
      }
    }
    ctx.lineTo(vw, vh);
    ctx.closePath();
    ctx.fill();

    // Parallax Layer 3: Foreground Hills / Cloud Sea
    const fgOffset = -(camera.x * 0.54) % 520;
    ctx.fillStyle = env.hillFront;
    ctx.beginPath();
    ctx.moveTo(0, vh);
    for (let hx = fgOffset - 520; hx <= vw + 520; hx += 260) {
      ctx.quadraticCurveTo(hx + 130, vh - 102, hx + 260, vh - 22);
    }
    ctx.lineTo(vw, vh);
    ctx.closePath();
    ctx.fill();

    // Lightweight deterministic atmospheric specks (embers, snowflakes, or chaos glitch motes)
    if (env.hasEmbers || env.hasSnow || env.hasChaosGlitch) {
      ctx.fillStyle = env.hasEmbers
        ? 'rgba(251, 146, 60, 0.7)'
        : env.hasChaosGlitch
        ? 'rgba(34, 211, 238, 0.55)'
        : 'rgba(255, 255, 255, 0.78)';
      const dir = env.hasEmbers ? -1 : 1;
      for (let i = 0; i < 20; i++) {
        const px = ((i * 97 + now * (24 + (i % 5) * 6)) % vw + vw) % vw;
        const py = ((i * 73 + now * dir * (35 + (i % 4) * 10)) % vh + vh) % vh;
        if (env.hasChaosGlitch) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.5)' : 'rgba(236, 72, 153, 0.45)';
          ctx.fillRect(px, py, 8, 3);
        } else {
          ctx.beginPath();
          ctx.arc(px, py, env.hasEmbers ? 2.2 : 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  renderProp(ctx, prop, env) {
    const ink = '#1e293b';
    const x = prop.x;
    const y = prop.y;
    ctx.save();

    if (env.propType === 'bush') {
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x - 10, y - 9, 10, 0, Math.PI * 2);
      ctx.arc(x, y - 14, 13, 0, Math.PI * 2);
      ctx.arc(x + 11, y - 9, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (env.propType === 'basalt_spire') {
      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.lineTo(x - 4, y - 34);
      ctx.lineTo(x + 6, y - 22);
      ctx.lineTo(x + 12, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (env.propType === 'pine_snow') {
      ctx.fillStyle = '#0f766e';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - 15, y);
      ctx.lineTo(x, y - 42);
      ctx.lineTo(x + 15, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 25);
      ctx.lineTo(x, y - 42);
      ctx.lineTo(x + 6, y - 25);
      ctx.closePath();
      ctx.fill();
    } else if (env.propType === 'dead_tree') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 36);
      ctx.moveTo(x, y - 22);
      ctx.lineTo(x - 14, y - 34);
      ctx.moveTo(x, y - 26);
      ctx.lineTo(x + 13, y - 38);
      ctx.stroke();
    } else if (env.propType === 'pipe_valve') {
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.fillRect(x - 5, y - 28, 10, 28);
      ctx.strokeRect(x - 5, y - 28, 10, 28);
      ctx.beginPath();
      ctx.arc(x, y - 28, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.stroke();
    } else if (env.propType === 'cloud_pillar') {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x - 9, y - 10, 9, 0, Math.PI * 2);
      ctx.arc(x + 2, y - 14, 11, 0, Math.PI * 2);
      ctx.arc(x + 12, y - 9, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (env.propType === 'chaos_crystal') {
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y - 38);
      ctx.lineTo(x + 11, y - 16);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x - 6, y);
      ctx.lineTo(x - 11, y - 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawCloud(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.arc(22, -6, 25, 0, Math.PI * 2);
    ctx.arc(46, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawGear(ctx, cx, cy, r, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    const teeth = 8;
    for (let i = 0; i < teeth * 2; i++) {
      const rad = i % 2 === 0 ? r + 8 : r - 3;
      const a = (i * Math.PI) / teeth;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
