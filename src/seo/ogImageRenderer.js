import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { WORLD_ENVIRONMENTS } from '../game/WorldEnvironments.js';
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  resolveOgSlugMetadata,
} from './pageMetadata.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveFontPaths() {
  const candidates = [
    path.resolve(__dirname, '../assets/fonts'),
    path.resolve(process.cwd(), 'src/assets/fonts'),
    path.resolve(process.cwd(), 'dist/src/assets/fonts'),
  ];
  for (const dir of candidates) {
    const bold = path.join(dir, 'DejaVuSans-Bold.ttf');
    const regular = path.join(dir, 'DejaVuSans.ttf');
    if (fs.existsSync(bold) && fs.existsSync(regular)) {
      return [bold, regular];
    }
  }
  return [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  ].filter((p) => fs.existsSync(p));
}

const FONT_FILES = resolveFontPaths();
const PNG_CACHE = new Map();

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text, maxCharsPerLine, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    const remainingIdx = words.join(' ').indexOf(current);
    lines.push(current);
    void remainingIdx;
  }
  if (lines.length === 0) return ['Gotcha! Hollow'];
  const joined = lines.join(' ');
  const full = words.join(' ');
  if (joined.length < full.length) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] =
      last.length > maxCharsPerLine - 1
        ? `${last.slice(0, maxCharsPerLine - 1)}…`
        : `${last}…`;
  }
  return lines;
}

function renderSkyAndTerrain(theme) {
  const bgParticles = [];
  if (theme.hasStars) {
    const stars = [
      [120, 75, 3],
      [280, 110, 2.5],
      [480, 62, 3.5],
      [690, 95, 2.5],
      [910, 70, 3.2],
      [1080, 125, 2.8],
      [1130, 68, 2.2],
    ];
    for (const [sx, sy, sr] of stars) {
      bgParticles.push(
        `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#ffffff" opacity="0.72" />`
      );
    }
  }
  if (theme.hasEmbers) {
    const embers = [
      [160, 420, 5],
      [390, 360, 4],
      [620, 470, 6],
      [850, 320, 5],
      [1040, 410, 4.5],
    ];
    for (const [ex, ey, er] of embers) {
      bgParticles.push(
        `<circle cx="${ex}" cy="${ey}" r="${er}" fill="#fde047" opacity="0.6" />`
      );
    }
  }
  if (theme.hasGears) {
    bgParticles.push(
      `<circle cx="1060" cy="145" r="70" fill="none" stroke="rgba(251,191,36,0.2)" stroke-width="14" stroke-dasharray="18 12" />`,
      `<circle cx="950" cy="240" r="46" fill="none" stroke="rgba(251,191,36,0.16)" stroke-width="10" stroke-dasharray="14 10" />`
    );
  }
  if (theme.hasChaosGlitch) {
    bgParticles.push(
      `<rect x="820" y="74" width="160" height="8" rx="4" fill="#22d3ee" opacity="0.35" />`,
      `<rect x="920" y="102" width="190" height="8" rx="4" fill="#f472b6" opacity="0.35" />`
    );
  }

  return `
    <defs>
      <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${escXml(theme.skyTop)}" />
        <stop offset="100%" stop-color="${escXml(theme.skyBottom)}" />
      </linearGradient>
      <linearGradient id="cardBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.97" />
        <stop offset="100%" stop-color="#f8fafc" stop-opacity="0.96" />
      </linearGradient>
    </defs>

    <rect width="1200" height="630" fill="url(#skyGrad)" />
    ${bgParticles.join('\n    ')}

    <!-- Layered Cartoon Hills -->
    <path d="M0 440 Q210 310 440 420 T900 400 T1200 430 L1200 630 L0 630 Z" fill="${escXml(theme.hillBack)}" opacity="0.72" />
    <path d="M0 485 Q290 385 590 475 T1200 465 L1200 630 L0 630 Z" fill="${escXml(theme.hillMid)}" opacity="0.88" />
    <path d="M0 535 Q360 465 730 535 T1200 520 L1200 630 L0 630 Z" fill="${escXml(theme.hillFront)}" />

    <!-- Bottom Platform Floor -->
    <rect x="0" y="548" width="1200" height="82" fill="${escXml(theme.dirtColor)}" />
    <rect x="0" y="548" width="1200" height="18" fill="${escXml(theme.grassColor)}" />
    <line x1="0" y1="548" x2="1200" y2="548" stroke="#0f172a" stroke-width="5" />
  `;
}

function renderCharacterSvg(x, y, scale = 1, skin = {}) {
  const body = skin.body || '#38bdf8';
  const hi = skin.highlight || '#7dd3fc';
  const boot = skin.boot || '#ea580c';
  const visor = Boolean(skin.visor);
  const crown = Boolean(skin.crown);
  const leaf = Boolean(skin.leaf);

  return `
    <g transform="translate(${x}, ${y}) scale(${scale})">
      <ellipse cx="14" cy="48" rx="8" ry="4.5" fill="${escXml(boot)}" stroke="#0f172a" stroke-width="3" />
      <ellipse cx="34" cy="48" rx="8" ry="4.5" fill="${escXml(boot)}" stroke="#0f172a" stroke-width="3" />
      <rect x="4" y="8" width="40" height="39" rx="13" fill="${escXml(body)}" stroke="#0f172a" stroke-width="3.4" />
      <rect x="10" y="13" width="16" height="7" rx="3.5" fill="${escXml(hi)}" opacity="0.85" />
      ${
        leaf
          ? `<path d="M24 8 C29 -4, 41 0, 36 10 Z" fill="#4ade80" stroke="#0f172a" stroke-width="2.6" />`
          : ''
      }
      ${
        crown
          ? `<polygon points="10,9 15,-2 24,5 33,-2 38,9" fill="#facc15" stroke="#0f172a" stroke-width="2.6" />`
          : ''
      }
      ${
        visor
          ? `<rect x="13" y="18" width="24" height="10" rx="4" fill="#fde047" stroke="#0f172a" stroke-width="2.6" />`
          : `
            <ellipse cx="18" cy="23" rx="4.2" ry="5.5" fill="#ffffff" stroke="#0f172a" stroke-width="2.4" />
            <ellipse cx="31" cy="23" rx="4.2" ry="5.5" fill="#ffffff" stroke="#0f172a" stroke-width="2.4" />
            <circle cx="19.5" cy="23.5" r="2.2" fill="#0f172a" />
            <circle cx="32.5" cy="23.5" r="2.2" fill="#0f172a" />
          `
      }
      <path d="M17 34 Q24 40 31 34" fill="none" stroke="#0f172a" stroke-width="2.8" stroke-linecap="round" />
    </g>
  `;
}

function renderRightArtwork(meta) {
  const kind = meta.visualKind;

  if (kind === 'boss') {
    const bossColors = {
      giant_troll: { body: '#65a30d', accent: '#bef264', eye: '#fef08a', horns: true },
      lava_titan: { body: '#7c2d12', accent: '#f97316', eye: '#fde047', horns: true },
      frost_beast: { body: '#0284c7', accent: '#bae6fd', eye: '#ffffff', horns: true },
      shadow_king: { body: '#312e81', accent: '#c084fc', eye: '#22d3ee', crown: true },
      iron_crusher: { body: '#475569', accent: '#f59e0b', eye: '#ef4444', visor: true },
      game_master: { body: '#831843', accent: '#f472b6', eye: '#22d3ee', crown: true },
    };
    const bc = bossColors[meta.bossType] || bossColors.giant_troll;
    return `
      <g transform="translate(805, 118)">
        <!-- Arena Halo -->
        <circle cx="165" cy="185" r="158" fill="#0f172a" opacity="0.28" />
        <circle cx="165" cy="185" r="142" fill="${escXml(bc.accent)}" opacity="0.22" stroke="${escXml(bc.accent)}" stroke-width="4" stroke-dasharray="14 10" />

        <!-- Boss Silhouette Card -->
        <rect x="78" y="88" width="174" height="174" rx="34" fill="${escXml(bc.body)}" stroke="#0f172a" stroke-width="6" />
        <rect x="96" y="104" width="60" height="18" rx="9" fill="${escXml(bc.accent)}" opacity="0.6" />
        ${
          bc.horns
            ? `<polygon points="94,94 68,42 122,82" fill="#fde047" stroke="#0f172a" stroke-width="5" />
               <polygon points="236,94 262,42 208,82" fill="#fde047" stroke="#0f172a" stroke-width="5" />`
            : ''
        }
        ${
          bc.crown
            ? `<polygon points="104,92 120,42 165,74 210,42 226,92" fill="#facc15" stroke="#0f172a" stroke-width="5" />`
            : ''
        }
        ${
          bc.visor
            ? `<rect x="108" y="148" width="114" height="32" rx="10" fill="#0f172a" />
               <rect x="118" y="158" width="94" height="12" rx="6" fill="#ef4444" />`
            : `<ellipse cx="132" cy="162" rx="18" ry="20" fill="${escXml(bc.eye)}" stroke="#0f172a" stroke-width="4" />
               <ellipse cx="198" cy="162" rx="18" ry="20" fill="${escXml(bc.eye)}" stroke="#0f172a" stroke-width="4" />
               <circle cx="134" cy="164" r="7" fill="#0f172a" />
               <circle cx="196" cy="164" r="7" fill="#0f172a" />
               <line x1="108" y1="136" x2="150" y2="148" stroke="#0f172a" stroke-width="6" stroke-linecap="round" />
               <line x1="222" y1="136" x2="180" y2="148" stroke="#0f172a" stroke-width="6" stroke-linecap="round" />`
        }
        <path d="M126 216 L146 204 L165 218 L184 204 L204 216" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />

        <!-- Boss Badge -->
        <rect x="78" y="294" width="174" height="42" rx="12" fill="#ef4444" stroke="#0f172a" stroke-width="4" />
        <text x="165" y="321" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="20" fill="#ffffff">BOSS ENCOUNTER</text>
      </g>
    `;
  }

  if (kind === 'skins') {
    return `
      <g transform="translate(790, 145)">
        <rect x="10" y="30" width="330" height="260" rx="28" fill="#0f172a" opacity="0.3" />
        <rect x="0" y="20" width="330" height="260" rx="28" fill="#ffffff" stroke="#0f172a" stroke-width="5" />
        ${renderCharacterSvg(28, 84, 1.9, { body: '#22c55e', highlight: '#86efac', boot: '#92400e', leaf: true })}
        ${renderCharacterSvg(118, 60, 2.2, { body: '#db2777', highlight: '#f472b6', boot: '#facc15', crown: true })}
        ${renderCharacterSvg(218, 84, 1.9, { body: '#dc2626', highlight: '#fb923c', boot: '#451a03', visor: true })}
        <text x="165" y="246" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="20" fill="#0f172a">6 UNLOCKABLE SKINS</text>
      </g>
    `;
  }

  if (kind === 'trophies' || kind === 'challenges') {
    const isTrophy = kind === 'trophies';
    return `
      <g transform="translate(825, 130)">
        <circle cx="150" cy="170" r="145" fill="#0f172a" opacity="0.25" />
        <circle cx="150" cy="170" r="126" fill="#fde047" opacity="0.25" stroke="#fde047" stroke-width="4" stroke-dasharray="12 10" />
        ${
          isTrophy
            ? `
              <path d="M90 92 H210 V165 C210 212 180 232 150 236 C120 232 90 212 90 165 Z" fill="#facc15" stroke="#0f172a" stroke-width="6" />
              <path d="M90 112 H58 C46 112 46 164 78 170 L90 170" fill="none" stroke="#facc15" stroke-width="10" />
              <path d="M210 112 H242 C254 112 254 164 222 170 L210 170" fill="none" stroke="#facc15" stroke-width="10" />
              <rect x="136" y="234" width="28" height="36" fill="#eab308" stroke="#0f172a" stroke-width="5" />
              <rect x="102" y="270" width="96" height="24" rx="8" fill="#0f172a" />
              <polygon points="150,122 159,144 182,146 164,161 170,184 150,171 130,184 136,161 118,146 141,144" fill="#ffffff" stroke="#0f172a" stroke-width="3" />
            `
            : `
              <polygon points="150,46 186,120 266,130 206,186 222,268 150,228 78,268 94,186 34,130 114,120" fill="#fb923c" stroke="#0f172a" stroke-width="6" />
              <polygon points="150,86 172,134 224,141 185,178 195,230 150,204 105,230 115,178 76,141 128,134" fill="#fde047" stroke="#0f172a" stroke-width="4" />
            `
        }
      </g>
    `;
  }

  if (kind === 'builder') {
    return `
      <g transform="translate(805, 130)">
        <rect x="10" y="10" width="320" height="300" rx="22" fill="#0f172a" opacity="0.3" />
        <rect x="0" y="0" width="320" height="300" rx="22" fill="#1e293b" stroke="#0f172a" stroke-width="5" />
        <!-- Grid lines -->
        <line x1="80" y1="24" x2="80" y2="276" stroke="#334155" stroke-width="2" />
        <line x1="160" y1="24" x2="160" y2="276" stroke="#334155" stroke-width="2" />
        <line x1="240" y1="24" x2="240" y2="276" stroke="#334155" stroke-width="2" />
        <line x1="24" y1="88" x2="296" y2="88" stroke="#334155" stroke-width="2" />
        <line x1="24" y1="152" x2="296" y2="152" stroke="#334155" stroke-width="2" />
        <line x1="24" y1="216" x2="296" y2="216" stroke="#334155" stroke-width="2" />
        <!-- Placed Tiles -->
        <rect x="34" y="216" width="116" height="32" rx="8" fill="#22c55e" stroke="#0f172a" stroke-width="3" />
        <rect x="172" y="152" width="114" height="32" rx="8" fill="#a855f7" stroke="#0f172a" stroke-width="3" />
        <polygon points="104,216 122,184 140,216" fill="#f43f5e" stroke="#0f172a" stroke-width="3" />
        <rect x="236" y="96" width="10" height="56" rx="4" fill="#fde047" stroke="#0f172a" stroke-width="3" />
        <circle cx="241" cy="96" r="15" fill="#facc15" stroke="#0f172a" stroke-width="3" />
        ${renderCharacterSvg(42, 160, 1.15, { body: '#38bdf8', highlight: '#7dd3fc', boot: '#ea580c' })}
      </g>
    `;
  }

  if (kind === 'map' || kind === 'world') {
    const worldColors = ['#22c55e', '#f97316', '#38bdf8', '#a855f7', '#f59e0b', '#ec4899'];
    const activeNum = meta.worldMeta?.number || 0;
    const nodes = worldColors.map((col, idx) => {
      const row = Math.floor(idx / 3);
      const colIdx = idx % 3;
      const nx = 34 + colIdx * 105;
      const ny = 48 + row * 125;
      const highlight = activeNum === idx + 1;
      return `
        <g transform="translate(${nx}, ${ny})">
          <rect x="0" y="0" width="84" height="84" rx="18" fill="${col}" stroke="#0f172a" stroke-width="${highlight ? 6 : 4}" />
          ${highlight ? `<rect x="-6" y="-6" width="96" height="96" rx="22" fill="none" stroke="#fde047" stroke-width="4" />` : ''}
          <text x="42" y="42" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="24" fill="#0f172a">W${idx + 1}</text>
          <text x="42" y="66" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="13" fill="#0f172a">5 STAGES</text>
        </g>
      `;
    });

    return `
      <g transform="translate(795, 130)">
        <rect x="8" y="8" width="352" height="296" rx="28" fill="#0f172a" opacity="0.28" />
        <rect x="0" y="0" width="352" height="296" rx="28" fill="#ffffff" stroke="#0f172a" stroke-width="5" />
        <line x1="76" y1="90" x2="286" y2="90" stroke="#cbd5e1" stroke-width="6" stroke-dasharray="8 8" />
        <line x1="76" y1="215" x2="286" y2="215" stroke="#cbd5e1" stroke-width="6" stroke-dasharray="8 8" />
        ${nodes.join('\n')}
      </g>
    `;
  }

  // Default / Home / Stage / Stats hero action scene
  return `
    <g transform="translate(800, 145)">
      <!-- Floating Cartoon Platform -->
      <rect x="16" y="218" width="150" height="32" rx="10" fill="${escXml(meta.theme.dirtColor)}" stroke="#0f172a" stroke-width="4" />
      <rect x="16" y="218" width="150" height="12" rx="6" fill="${escXml(meta.theme.grassColor)}" stroke="#0f172a" stroke-width="3" />

      <!-- Goal Platform & Golden Crown Flag -->
      <rect x="206" y="168" width="136" height="32" rx="10" fill="${escXml(meta.theme.dirtColor)}" stroke="#0f172a" stroke-width="4" />
      <rect x="206" y="168" width="136" height="12" rx="6" fill="${escXml(meta.theme.grassColor)}" stroke="#0f172a" stroke-width="3" />

      <!-- Spikes -->
      <polygon points="104,218 118,190 132,218" fill="#f43f5e" stroke="#0f172a" stroke-width="3" />
      <polygon points="132,218 146,190 160,218" fill="#f43f5e" stroke="#0f172a" stroke-width="3" />

      <!-- Coin -->
      <circle cx="182" cy="116" r="18" fill="#facc15" stroke="#0f172a" stroke-width="4" />
      <circle cx="182" cy="116" r="9" fill="#fef08a" />

      <!-- Goal Flag -->
      <rect x="266" y="88" width="10" height="80" rx="4" fill="#fde047" stroke="#0f172a" stroke-width="3.5" />
      <polygon points="271,52 281,74 305,76 286,91 292,114 271,101 250,114 256,91 237,76 261,74" fill="#facc15" stroke="#0f172a" stroke-width="3.5" />

      <!-- Hero Jumping -->
      ${renderCharacterSvg(32, 114, 1.9, { body: '#38bdf8', highlight: '#7dd3fc', boot: '#ea580c' })}
    </g>
  `;
}

function renderOgCardSvg(meta) {
  const theme = meta.theme || WORLD_ENVIRONMENTS.green_valley;
  const titleLines = wrapLines(meta.cardTitle, 20, 2);
  const subtitleLines = wrapLines(meta.cardSubtitle, 42, 2);

  const titleStartY = titleLines.length === 1 ? 255 : 226;
  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="92" y="${titleStartY + idx * 62}" font-family="DejaVu Sans" font-weight="bold" font-size="52" fill="#0f172a">${escXml(line)}</text>`
    )
    .join('\n    ');

  const subStartY = titleLines.length === 1 ? 314 : 332;
  const subSvg = subtitleLines
    .map(
      (line, idx) =>
        `<text x="92" y="${subStartY + idx * 32}" font-family="DejaVu Sans" font-size="24" fill="#334155">${escXml(line)}</text>`
    )
    .join('\n    ');

  let chipX = 92;
  const chipSvg = (meta.chips || [])
    .slice(0, 4)
    .map((chip) => {
      const text = String(chip);
      const width = Math.max(96, text.length * 11.5 + 32);
      const out = `
        <rect x="${chipX}" y="420" width="${width}" height="40" rx="10" fill="#f1f5f9" stroke="#0f172a" stroke-width="3" />
        <text x="${chipX + width / 2}" y="446" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="18" fill="#0f172a">${escXml(text)}</text>
      `;
      chipX += width + 12;
      return out;
    })
    .join('\n    ');

  const badgeText = meta.badge || 'GOTCHA! HOLLOW';
  const badgeWidth = Math.min(620, Math.max(240, badgeText.length * 11.5 + 36));

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}">
      ${renderSkyAndTerrain(theme)}

      <!-- Left Editorial Cartoon Card -->
      <rect x="64" y="72" width="698" height="438" rx="28" fill="#0f172a" />
      <rect x="56" y="64" width="698" height="438" rx="28" fill="url(#cardBg)" stroke="#0f172a" stroke-width="5" />

      <!-- Brand Row -->
      <rect x="92" y="96" width="212" height="40" rx="11" fill="#38bdf8" stroke="#0f172a" stroke-width="3.2" />
      <text x="198" y="122" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="20" fill="#0f172a">GOTCHA! HOLLOW</text>

      <!-- Page / World / Stage Badge -->
      <rect x="92" y="152" width="${badgeWidth}" height="34" rx="9" fill="${escXml(theme.accentColor || '#fde047')}" stroke="#0f172a" stroke-width="2.8" />
      <text x="${92 + badgeWidth / 2}" y="175" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="16" fill="#0f172a">${escXml(badgeText)}</text>

      <!-- Main Title & Subtitle -->
      ${titleSvg}
      ${subSvg}

      <!-- Metadata Chips -->
      ${chipSvg}

      <!-- Right Visual Scene -->
      ${renderRightArtwork(meta)}
    </svg>
  `;
}

export function renderOgPngBuffer(slug) {
  const normalizedSlug = String(slug || 'home')
    .replace(/\.png$/i, '')
    .trim()
    .toLowerCase();

  if (PNG_CACHE.has(normalizedSlug)) {
    return PNG_CACHE.get(normalizedSlug);
  }

  const meta = resolveOgSlugMetadata(normalizedSlug);
  const svg = renderOgCardSvg(meta);

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: OG_IMAGE_WIDTH },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: FONT_FILES.length === 0,
      defaultFontFamily: 'DejaVu Sans',
    },
  });

  const pngData = resvg.render();
  const buffer = Buffer.from(pngData.asPng());
  PNG_CACHE.set(normalizedSlug, buffer);
  return buffer;
}
