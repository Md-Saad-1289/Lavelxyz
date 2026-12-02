import {
  ACHIEVEMENT_DEFS,
  CHALLENGE_DEFS,
  SECRET_REWARD_DEFS,
  SKIN_DEFS,
} from '../game/CampaignConfig.js';
import { CAMPAIGN_LEVELS, WORLD_META } from '../game/CampaignLevels.js';
import { WORLD_ENVIRONMENTS } from '../game/WorldEnvironments.js';

export const SITE_NAME = 'Gotcha! Hollow';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

const BOSS_DISPLAY_NAMES = {
  giant_troll: 'Giant Troll',
  lava_titan: 'Lava Titan',
  frost_beast: 'Frost Beast',
  shadow_king: 'Shadow King',
  iron_crusher: 'Iron Crusher',
  game_master: 'The Game Master',
};

function clampText(text, maxLen) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export function escapeHtmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getWorldMetaByParam(param) {
  if (!param) return null;
  const raw = String(param).trim().toLowerCase();
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= WORLD_META.length) {
    return WORLD_META.find((w) => w.number === num) || null;
  }
  return (
    WORLD_META.find(
      (w) =>
        w.id.toLowerCase() === raw ||
        w.id.replace(/_/g, '-') === raw ||
        w.name.toLowerCase().replace(/\s+/g, '-') === raw
    ) || null
  );
}

function getStageByNumber(numParam) {
  const num = Number(numParam);
  if (!Number.isInteger(num) || num < 1 || num > CAMPAIGN_LEVELS.length) return null;
  return CAMPAIGN_LEVELS[num - 1] || null;
}

export function buildHomeMetadata() {
  return {
    pageKey: 'home',
    canonicalPath: '/',
    ogImageSlug: 'home',
    menuPanel: null,
    showEditor: false,
    worldNumber: 1,
    levelIndex: 0,
    title: 'Gotcha! Hollow — 30-Stage 2D Cartoon Troll Platformer',
    description:
      'Run, jump, dodge sneaky troll traps, and defeat 6 epic bosses across 30 handcrafted stages in Gotcha! Hollow on desktop or mobile.',
    imageAlt: 'Gotcha! Hollow 2D cartoon troll platformer featuring 6 worlds and 30 stages',
    ogType: 'website',
    keywords: 'troll platformer, 2D platformer game, HTML5 canvas game, Gotcha Hollow, indie browser game',
    badge: '6 WORLDS · 30 STAGES · 6 BOSSES',
    cardTitle: 'Gotcha! Hollow',
    cardSubtitle: '30-Stage 2D Cartoon Troll Platformer',
    worldId: 'green_valley',
    theme: WORLD_ENVIRONMENTS.green_valley,
    chips: ['6 Worlds', '30 Stages', '6 Boss Fights', 'Custom Builder'],
    visualKind: 'home',
  };
}

export function buildStageMetadata(stageDef) {
  const worldMeta = WORLD_META.find((w) => w.number === stageDef.worldNumber) || WORLD_META[0];
  const worldEnv = WORLD_ENVIRONMENTS[stageDef.world] || WORLD_ENVIRONMENTS.green_valley;
  const stageNum = stageDef.levelNumber;
  const padded = String(stageNum).padStart(2, '0');
  const stageInWorld = ((stageNum - 1) % 5) + 1;
  const bossType = stageDef.bosses?.[0]?.type || null;
  const bossLabel = bossType ? BOSS_DISPLAY_NAMES[bossType] || 'World Boss' : null;
  const trapCount = (stageDef.traps?.length || 0) + (stageDef.events?.length || 0);
  const enemyCount = stageDef.enemies?.length || 0;
  const coinCount = (stageDef.collectibles || []).filter((c) => c.type === 'coin').length;
  const gemCount = (stageDef.collectibles || []).filter((c) => c.type !== 'coin').length;

  const title = stageDef.isBossLevel
    ? `Stage ${padded}: ${stageDef.name} — ${SITE_NAME}`
    : `Stage ${padded}: ${stageDef.name} (${worldMeta.name}) — ${SITE_NAME}`;

  const rawDesc = stageDef.isBossLevel
    ? `${stageDef.subtitle} Battle ${bossLabel} in World ${worldMeta.number} (${worldMeta.name}) with ${stageDef.starConfig?.parTime ?? 68}s par time.`
    : `${stageDef.subtitle} Conquer Stage ${stageNum} in ${worldMeta.name} featuring ${trapCount} troll traps, ${coinCount} coins, and a ${stageDef.starConfig?.parTime ?? 45}s par target.`;

  const chips = [
    `World ${worldMeta.number}-${stageInWorld}`,
    `Par ${stageDef.starConfig?.parTime ?? 45}s`,
  ];
  if (stageDef.isBossLevel) {
    chips.push('Boss Battle');
  } else if (enemyCount > 0) {
    chips.push(`${enemyCount} Enemies`);
  } else {
    chips.push(`${trapCount} Surprises`);
  }
  if (stageDef.hiddenExit) {
    chips.push('Hidden Exit');
  } else if (gemCount > 0) {
    chips.push(`${gemCount} Secret Gem`);
  }

  return {
    pageKey: `stage_${stageNum}`,
    canonicalPath: `/stage/${stageNum}`,
    ogImageSlug: `stage-${stageNum}`,
    menuPanel: 'map',
    showEditor: false,
    worldNumber: worldMeta.number,
    levelIndex: stageNum - 1,
    title: clampText(title, 70),
    description: clampText(rawDesc, 165),
    imageAlt: `${stageDef.name} — World ${worldMeta.number} Stage ${stageInWorld} preview card in ${SITE_NAME}`,
    ogType: 'website',
    keywords: `${stageDef.name}, ${worldMeta.name}, Gotcha Hollow stage ${stageNum}, troll platformer`,
    badge: stageDef.isBossLevel
      ? `WORLD ${worldMeta.number} · BOSS STAGE ${padded}`
      : `WORLD ${worldMeta.number}: ${worldMeta.name.toUpperCase()} · STAGE ${padded}`,
    cardTitle: stageDef.name,
    cardSubtitle: stageDef.subtitle,
    worldId: stageDef.world,
    theme: worldEnv,
    chips,
    visualKind: stageDef.isBossLevel ? 'boss' : 'stage',
    bossType,
    stageDef,
    worldMeta,
  };
}

export function buildWorldMetadata(worldMeta) {
  const worldEnv = WORLD_ENVIRONMENTS[worldMeta.id] || WORLD_ENVIRONMENTS.green_valley;
  const worldStages = CAMPAIGN_LEVELS.filter((l) => l.worldNumber === worldMeta.number);
  const bossStage = worldStages.find((s) => s.isBossLevel);
  const bossType = bossStage?.bosses?.[0]?.type || null;
  const bossName = bossType ? BOSS_DISPLAY_NAMES[bossType] : 'World Boss';
  const hiddenCount = worldStages.filter((s) => Boolean(s.hiddenExit)).length;

  return {
    pageKey: `world_${worldMeta.number}`,
    canonicalPath: `/world/${worldMeta.number}`,
    ogImageSlug: `world-${worldMeta.number}`,
    menuPanel: 'map',
    showEditor: false,
    worldNumber: worldMeta.number,
    levelIndex: Math.max(0, (worldMeta.number - 1) * 5),
    title: `World ${worldMeta.number}: ${worldMeta.name} — ${SITE_NAME}`,
    description: clampText(
      `${worldMeta.subtitle} Play all 5 stages (${(worldMeta.number - 1) * 5 + 1}–${worldMeta.number * 5}) and defeat ${bossName} in ${SITE_NAME}.`,
      165
    ),
    imageAlt: `World ${worldMeta.number}: ${worldMeta.name} featuring ${bossName} in ${SITE_NAME}`,
    ogType: 'website',
    keywords: `${worldMeta.name}, ${bossName}, Gotcha Hollow world ${worldMeta.number}`,
    badge: `WORLD ${worldMeta.number} OF 6 · 5 STAGES`,
    cardTitle: worldMeta.name,
    cardSubtitle: worldMeta.subtitle,
    worldId: worldMeta.id,
    theme: worldEnv,
    chips: [
      `Stages ${(worldMeta.number - 1) * 5 + 1}–${worldMeta.number * 5}`,
      `Boss: ${bossName}`,
      '15 Stars',
      hiddenCount > 0 ? `${hiddenCount} Hidden Exit` : 'Secret Gems',
    ],
    visualKind: 'world',
    bossType,
    worldMeta,
    worldStages,
  };
}

export function buildPanelMetadata(panelKey) {
  switch (panelKey) {
    case 'map':
    case 'stages':
      return {
        pageKey: 'stages',
        canonicalPath: '/stages',
        ogImageSlug: 'stages',
        menuPanel: 'map',
        showEditor: false,
        worldNumber: 1,
        levelIndex: 0,
        title: `Campaign World Map (30 Stages) — ${SITE_NAME}`,
        description:
          'Browse all 6 worlds and 30 stages in Gotcha! Hollow, from Green Valley to Chaos Dimension. Track stars, par times, and world bosses.',
        imageAlt: 'Gotcha! Hollow 6-World Campaign Map preview showing all 30 stages',
        ogType: 'website',
        keywords: 'campaign map, 30 stages, 6 worlds, Gotcha Hollow stages',
        badge: 'CAMPAIGN MAP · 6 WORLDS',
        cardTitle: '6 Worlds, 30 Stages',
        cardSubtitle: 'Beat each World Boss to unlock the next realm & earn up to 90 Stars.',
        worldId: 'sky_world',
        theme: WORLD_ENVIRONMENTS.sky_world,
        chips: ['6 Worlds', '30 Stages', '90 Max Stars', '6 Hidden Exits'],
        visualKind: 'map',
      };

    case 'rewards':
    case 'skins':
      return {
        pageKey: 'skins',
        canonicalPath: '/skins',
        ogImageSlug: 'skins',
        menuPanel: 'rewards',
        showEditor: false,
        worldNumber: 1,
        levelIndex: 0,
        title: `Character Skins & Secret Relics — ${SITE_NAME}`,
        description: `Unlock ${SKIN_DEFS.length} playable character skins and ${SECRET_REWARD_DEFS.length} secret milestone relics using coins and boss victories in Gotcha! Hollow.`,
        imageAlt: 'Unlockable character skins and secret relics in Gotcha! Hollow',
        ogType: 'website',
        keywords: 'character skins, secret rewards, Sky Hopper, Chaos Champion, Gotcha Hollow',
        badge: `WARDROBE & RELICS · ${SKIN_DEFS.length} SKINS`,
        cardTitle: 'Skins & Secret Relics',
        cardSubtitle: 'Unlock Valley Ranger, Magma Knight, Frost Yeti, Shadow Ninja & Chaos Champion.',
        worldId: 'chaos_dimension',
        theme: WORLD_ENVIRONMENTS.chaos_dimension,
        chips: [`${SKIN_DEFS.length} Skins`, `${SECRET_REWARD_DEFS.length} Relics`, 'Golden Mallet'],
        visualKind: 'skins',
      };

    case 'challenges':
      return {
        pageKey: 'challenges',
        canonicalPath: '/challenges',
        ogImageSlug: 'challenges',
        menuPanel: 'challenges',
        showEditor: false,
        worldNumber: 1,
        levelIndex: 0,
        title: `Campaign Challenges & Speedruns — ${SITE_NAME}`,
        description: `Conquer ${CHALLENGE_DEFS.length} high-stakes challenges in Gotcha! Hollow: No Death runs, Speedrun par times, Boss Master, and Hidden Exits.`,
        imageAlt: 'Gotcha! Hollow Campaign Challenges including Speedrun and No Death modes',
        ogType: 'website',
        keywords: 'speedrun challenge, no death challenge, boss master, Gotcha Hollow',
        badge: `${CHALLENGE_DEFS.length} MASTERY CHALLENGES`,
        cardTitle: 'Campaign Challenges',
        cardSubtitle: 'Clear deathless stages, shatter speedrun par times, and claim bonus coins.',
        worldId: 'lava_world',
        theme: WORLD_ENVIRONMENTS.lava_world,
        chips: ['No Death', 'Speedrun', 'Boss Master', 'Hidden Exits'],
        visualKind: 'challenges',
      };

    case 'achievements':
    case 'trophies':
      return {
        pageKey: 'trophies',
        canonicalPath: '/trophies',
        ogImageSlug: 'trophies',
        menuPanel: 'achievements',
        showEditor: false,
        worldNumber: 1,
        levelIndex: 0,
        title: `${ACHIEVEMENT_DEFS.length} Trophies & Achievements — ${SITE_NAME}`,
        description: `Collect all ${ACHIEVEMENT_DEFS.length} trophies across Worlds, Bosses, Mastery, Secrets, and Rewards in Gotcha! Hollow.`,
        imageAlt: '24 Achievement Trophies showcase in Gotcha! Hollow',
        ogType: 'website',
        keywords: 'achievements, trophies, Gotcha Hollow awards, boss trophies',
        badge: `TROPHY CABINET · ${ACHIEVEMENT_DEFS.length} TROPHIES`,
        cardTitle: 'Trophies & Achievements',
        cardSubtitle: 'Earn badges for world clears, boss takedowns, deathless runs, and hidden portals.',
        worldId: 'mechanical_factory',
        theme: WORLD_ENVIRONMENTS.mechanical_factory,
        chips: [`${ACHIEVEMENT_DEFS.length} Trophies`, '6 Boss Badges', 'Secret Hunter'],
        visualKind: 'trophies',
      };

    case 'stats':
    case 'settings':
      return {
        pageKey: 'stats',
        canonicalPath: '/stats',
        ogImageSlug: 'stats',
        menuPanel: 'stats',
        showEditor: false,
        worldNumber: 1,
        levelIndex: 0,
        title: `Player Stats & Settings — ${SITE_NAME}`,
        description:
          'Review career play time, deaths, adaptive troll difficulty, sound controls, and mobile auto-landscape settings in Gotcha! Hollow.',
        imageAlt: 'Player statistics, adaptive difficulty, and settings in Gotcha! Hollow',
        ogType: 'website',
        keywords: 'player stats, game settings, adaptive difficulty, Gotcha Hollow',
        badge: 'CAREER TELEMETRY & SETTINGS',
        cardTitle: 'Stats & Settings',
        cardSubtitle: 'Adaptive troll difficulty, career runs, audio mix, and touch controls.',
        worldId: 'frozen_world',
        theme: WORLD_ENVIRONMENTS.frozen_world,
        chips: ['Adaptive AI', 'Career Stats', 'Touch Controls', 'Auto Landscape'],
        visualKind: 'stats',
      };

    case 'builder':
    case 'editor':
      return {
        pageKey: 'builder',
        canonicalPath: '/builder',
        ogImageSlug: 'builder',
        menuPanel: null,
        showEditor: true,
        worldNumber: 1,
        levelIndex: 0,
        title: `Custom Level Builder & Sandbox — ${SITE_NAME}`,
        description:
          'Paint custom 2D troll platformer levels with ice, ghost blocks, bounce pads, lava, steam vents, and enemy AI—then play instantly.',
        imageAlt: 'Custom Level Builder grid editor in Gotcha! Hollow',
        ogType: 'website',
        keywords: 'level editor, custom level builder, platformer maker, Gotcha Hollow',
        badge: 'SANDBOX · CUSTOM LEVEL BUILDER',
        cardTitle: 'Custom Level Builder',
        cardSubtitle: 'Paint platforms, traps, wind zones, and 4 enemy types, then play immediately.',
        worldId: 'haunted_forest',
        theme: WORLD_ENVIRONMENTS.haunted_forest,
        chips: ['17 Tile Brushes', '6 World Themes', '4 Enemy Types', 'Instant Play'],
        visualKind: 'builder',
      };

    default:
      return buildHomeMetadata();
  }
}

/**
 * Resolves any URL pathname + query string into normalized page metadata.
 */
export function resolvePageMetadata(urlOrPath = '/') {
  let pathname = '/';
  let searchParams = new URLSearchParams();

  try {
    const parsed = new URL(urlOrPath, 'https://gotchahollow.local');
    pathname = parsed.pathname || '/';
    searchParams = parsed.searchParams;
  } catch {
    pathname = '/';
  }

  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const segments = cleanPath.split('/').filter(Boolean);

  // Query param shortcuts (?stage=10, ?level=10, ?world=2, ?panel=skins)
  const stageQuery = searchParams.get('stage') || searchParams.get('level');
  if (stageQuery) {
    const stage = getStageByNumber(stageQuery);
    if (stage) return buildStageMetadata(stage);
  }
  const worldQuery = searchParams.get('world');
  if (worldQuery) {
    const world = getWorldMetaByParam(worldQuery);
    if (world) return buildWorldMetadata(world);
  }
  const panelQuery = searchParams.get('panel');
  if (panelQuery) {
    return buildPanelMetadata(panelQuery.toLowerCase());
  }

  if (cleanPath === '/' || cleanPath === '/home' || cleanPath === '/index.html') {
    return buildHomeMetadata();
  }

  if (segments.length >= 2 && (segments[0] === 'stage' || segments[0] === 'level')) {
    const stage = getStageByNumber(segments[1]);
    if (stage) return buildStageMetadata(stage);
    return buildPanelMetadata('stages');
  }

  if (segments.length >= 2 && segments[0] === 'world') {
    const world = getWorldMetaByParam(segments[1]);
    if (world) return buildWorldMetadata(world);
    return buildPanelMetadata('stages');
  }

  if (segments.length === 1) {
    const seg = segments[0].toLowerCase();
    if (
      seg === 'stages' ||
      seg === 'map' ||
      seg === 'rewards' ||
      seg === 'skins' ||
      seg === 'challenges' ||
      seg === 'trophies' ||
      seg === 'achievements' ||
      seg === 'stats' ||
      seg === 'settings' ||
      seg === 'builder' ||
      seg === 'editor'
    ) {
      return buildPanelMetadata(seg);
    }
  }

  return buildHomeMetadata();
}

export function resolveOgSlugMetadata(slugParam = 'home') {
  const clean = String(slugParam || 'home')
    .replace(/\.png$/i, '')
    .trim()
    .toLowerCase();

  if (clean.startsWith('stage-')) {
    const stage = getStageByNumber(clean.slice(6));
    if (stage) return buildStageMetadata(stage);
  }
  if (clean.startsWith('world-')) {
    const world = getWorldMetaByParam(clean.slice(6));
    if (world) return buildWorldMetadata(world);
  }
  if (
    clean === 'stages' ||
    clean === 'skins' ||
    clean === 'challenges' ||
    clean === 'trophies' ||
    clean === 'stats' ||
    clean === 'builder'
  ) {
    return buildPanelMetadata(clean);
  }
  return buildHomeMetadata();
}

export function getAllCanonicalPaths() {
  const paths = ['/', '/stages', '/skins', '/challenges', '/trophies', '/stats', '/builder'];
  for (const w of WORLD_META) {
    paths.push(`/world/${w.number}`);
  }
  for (const lvl of CAMPAIGN_LEVELS) {
    paths.push(`/stage/${lvl.levelNumber}`);
  }
  return paths;
}

export function buildSocialMetaPayload(routeMeta, origin) {
  const cleanOrigin = String(origin || '').replace(/\/+$/, '');
  const canonicalUrl = `${cleanOrigin}${routeMeta.canonicalPath}`;
  const imageUrl = `${cleanOrigin}/og-image/${routeMeta.ogImageSlug}.png`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: routeMeta.pageKey === 'home' ? SITE_NAME : routeMeta.title,
    url: canonicalUrl,
    image: imageUrl,
    description: routeMeta.description,
    genre: ['Platformer', 'Action', 'Indie Game'],
    gamePlatform: ['Web Browser', 'Desktop', 'Mobile'],
    applicationCategory: 'Game',
    operatingSystem: 'All',
    numberOfPlayers: {
      '@type': 'QuantitativeValue',
      minValue: 1,
      maxValue: 1,
    },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  return {
    title: routeMeta.title,
    description: routeMeta.description,
    canonicalUrl,
    imageUrl,
    imageAlt: routeMeta.imageAlt,
    ogType: routeMeta.ogType || 'website',
    siteName: SITE_NAME,
    keywords: routeMeta.keywords,
    jsonLd,
  };
}

/**
 * Generates clean HTML head meta tags block for server-side injection.
 */
export function renderHeadMetaTagsHtml(routeMeta, origin) {
  const meta = buildSocialMetaTagsHtmlParts(routeMeta, origin);
  return meta.html;
}

export function buildSocialMetaTagsHtmlParts(routeMeta, origin) {
  const data = buildSocialMetaPayload(routeMeta, origin);
  const t = escapeHtmlAttr(data.title);
  const d = escapeHtmlAttr(data.description);
  const u = escapeHtmlAttr(data.canonicalUrl);
  const img = escapeHtmlAttr(data.imageUrl);
  const imgAlt = escapeHtmlAttr(data.imageAlt);
  const site = escapeHtmlAttr(data.siteName);
  const kw = escapeHtmlAttr(data.keywords);
  const jsonLdStr = JSON.stringify(data.jsonLd).replace(/</g, '\\u003c');

  const html = [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<meta name="keywords" content="${kw}" />`,
    `<link rel="canonical" href="${u}" />`,
    `<meta property="og:type" content="${escapeHtmlAttr(data.ogType)}" />`,
    `<meta property="og:site_name" content="${site}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:url" content="${u}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:secure_url" content="${img}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />`,
    `<meta property="og:image:alt" content="${imgAlt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    `<meta name="twitter:image" content="${img}" />`,
    `<meta name="twitter:image:alt" content="${imgAlt}" />`,
    `<script id="json-ld-schema" type="application/ld+json">${jsonLdStr}</script>`,
  ].join('\n    ');

  return { data, html };
}

/**
 * Keeps browser document.head tags synchronized during SPA navigation.
 */
export function syncClientHeadMetadata(routeMeta, origin) {
  if (typeof document === 'undefined') return null;
  const effectiveOrigin =
    origin || (typeof window !== 'undefined' ? window.location.origin : '');
  const data = buildSocialMetaPayload(routeMeta, effectiveOrigin);

  document.title = data.title;

  const setMeta = (attrName, attrVal, content) => {
    let el = document.head.querySelector(`meta[${attrName}="${attrVal}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('name', 'description', data.description);
  setMeta('name', 'keywords', data.keywords);
  setMeta('property', 'og:type', data.ogType);
  setMeta('property', 'og:site_name', data.siteName);
  setMeta('property', 'og:title', data.title);
  setMeta('property', 'og:description', data.description);
  setMeta('property', 'og:url', data.canonicalUrl);
  setMeta('property', 'og:image', data.imageUrl);
  setMeta('property', 'og:image:secure_url', data.imageUrl);
  setMeta('property', 'og:image:type', 'image/png');
  setMeta('property', 'og:image:width', String(OG_IMAGE_WIDTH));
  setMeta('property', 'og:image:height', String(OG_IMAGE_HEIGHT));
  setMeta('property', 'og:image:alt', data.imageAlt);
  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'twitter:title', data.title);
  setMeta('name', 'twitter:description', data.description);
  setMeta('name', 'twitter:image', data.imageUrl);
  setMeta('name', 'twitter:image:alt', data.imageAlt);

  let canonicalLink = document.head.querySelector('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', data.canonicalUrl);

  let jsonLdScript = document.getElementById('json-ld-schema');
  if (!jsonLdScript) {
    jsonLdScript = document.createElement('script');
    jsonLdScript.id = 'json-ld-schema';
    jsonLdScript.setAttribute('type', 'application/ld+json');
    document.head.appendChild(jsonLdScript);
  }
  jsonLdScript.textContent = JSON.stringify(data.jsonLd);

  return data;
}
