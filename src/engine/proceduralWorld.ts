import type { RenderMode } from './types';

export interface GeneratedWorldVariationSpec {
  seed: number;
  variationKey: string;
  renderMode: RenderMode;
  biome: string;
  mapLayout: string;
  tileSet: string;
  terrainPattern: string;
  routePattern: string;
  widthTiles: number;
  heightTiles: number;
  tileSize: number;
  landmarks: string[];
}

const BIOMES = ['forest', 'desert', 'coastal', 'volcanic', 'swamp', 'snowfield', 'urban', 'cavern'] as const;
const LAYOUTS = ['branching-path', 'room-chain', 'arena-rings', 'loop-and-shortcuts', 'open-chunks'] as const;
const TILESETS = ['moss-stone', 'sun-baked-clay', 'coral-sand', 'obsidian-ash', 'reed-mud', 'frost-crystal', 'neon-concrete', 'cave-basalt'] as const;
const TERRAIN = ['stepped', 'rolling', 'terraced', 'broken', 'layered', 'flat-with-obstacles'] as const;
const ROUTES = ['main-route-with-side-loot', 'two-route-choice', 'vertical-ascent', 'circular-loop', 'multi-room-gates'] as const;
const LANDMARKS = [
  'abandoned-watchtower', 'ancient-gate', 'market-square', 'waterfall-shrine',
  'collapsed-bridge', 'windmill', 'crystal-grove', 'signal-beacon',
  'sunken-temple', 'rail-yard', 'stone-arch', 'observatory'
] as const;

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)] ?? items[0];
}

function explicitBiome(prompt: string): string | undefined {
  const q = prompt.toLowerCase();
  const matches: Array<[RegExp, string]> = [
    [/\b(forest|hutan|jungle|rimba)\b/, 'forest'],
    [/\b(desert|gurun|padang pasir)\b/, 'desert'],
    [/\b(coast|coastal|pantai|island|pulau|ocean)\b/, 'coastal'],
    [/\b(volcano|volcanic|gunung api|lava)\b/, 'volcanic'],
    [/\b(swamp|rawa|marsh)\b/, 'swamp'],
    [/\b(snow|snowfield|salju|winter|ice world)\b/, 'snowfield'],
    [/\b(city|urban|kota|metropolis)\b/, 'urban'],
    [/\b(cave|cavern|gua|underground)\b/, 'cavern']
  ];
  return matches.find(([pattern]) => pattern.test(q))?.[1];
}

function explicitLayout(prompt: string): string | undefined {
  const q = prompt.toLowerCase();
  if (/\b(open world|open-world|dunia terbuka)\b/.test(q)) return 'open-chunks';
  if (/\b(arena|boss room|ruang boss)\b/.test(q)) return 'arena-rings';
  if (/\b(dungeon|roguelike|ruang berantai)\b/.test(q)) return 'room-chain';
  if (/\b(metroidvania|loop|jalan memutar)\b/.test(q)) return 'loop-and-shortcuts';
  if (/\b(branching|multiple paths|banyak jalur)\b/.test(q)) return 'branching-path';
  return undefined;
}

/**
 * Builds a compact, deterministic world recipe. Prompt constraints choose explicit
 * biome/layout first; the seed only fills unspecified creative dimensions.
 */
export function generateWorldVariation(
  seed: number,
  prompt: string,
  renderMode: RenderMode
): GeneratedWorldVariationSpec {
  const safeSeed = Number.isSafeInteger(seed) ? ((seed >>> 0) || 1) : 1;
  const random = createRng(safeSeed);
  const biome = explicitBiome(prompt) ?? pick(BIOMES, random);
  const biomeIndex = BIOMES.indexOf(biome as (typeof BIOMES)[number]);
  const tileSet = TILESETS[Math.max(0, biomeIndex)] ?? pick(TILESETS, random);
  const layout = explicitLayout(prompt) ?? pick(LAYOUTS, random);
  const terrainPattern = pick(TERRAIN, random);
  const routePattern = pick(ROUTES, random);
  const landmarkPool = [...LANDMARKS];
  const landmarks: string[] = [];
  for (let i = 0; i < 3; i++) {
    const index = Math.floor(random() * landmarkPool.length);
    landmarks.push(landmarkPool.splice(index, 1)[0]);
  }
  const widthTiles = 32 + Math.floor(random() * 17);
  const heightTiles = 20 + Math.floor(random() * 13);
  const tileSize = renderMode === '3D-Stack' ? 1 : 16;
  return {
    seed: safeSeed,
    variationKey: safeSeed.toString(16).padStart(8, '0'),
    renderMode,
    biome,
    mapLayout: layout,
    tileSet,
    terrainPattern,
    routePattern,
    widthTiles,
    heightTiles,
    tileSize,
    landmarks
  };
}

export function promptExcludesRole(prompt: string, role: 'enemy' | 'pickup'): boolean {
  const q = prompt.toLowerCase();
  const terms = role === 'enemy'
    ? '(?:enemies?|mobs?|foes?|monsters?|musuh)'
    : '(?:collectibles?|pickups?|items?|loot|barang|item)';
  const before = new RegExp('(?:\\b(?:no|without|avoid|exclude|disable|not)\\s+(?:any\\s+)?' + terms + '\\b|\\b(?:tanpa|tidak ada|jangan|hindari|nonaktifkan|hapus)\\s+' + terms + '\\b)', 'i');
  const after = new RegExp('\\b' + terms + '(?:\\s+[a-z-]+){0,2}\\s+(?:are|is|were|was|not|absent|disabled|excluded|tidak ada|dilarang)\\b', 'i');
  return before.test(q) || after.test(q);
}
