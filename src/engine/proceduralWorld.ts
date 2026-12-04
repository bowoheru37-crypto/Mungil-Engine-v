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
  tileRows: string[];
  tileLegend: { floor: string; wall: string; hazard: string; decor: string; spawn: string; goal: string };
  solidTiles: string[];
}

const BIOMES = ['forest', 'desert', 'coastal', 'volcanic', 'swamp', 'snowfield', 'urban', 'cavern', 'haunted-sunda'] as const;
const LAYOUTS = ['branching-path', 'room-chain', 'arena-rings', 'loop-and-shortcuts', 'open-chunks'] as const;
const TILESETS: Record<string, readonly string[]> = {
  forest: ['moss-stone', 'ancient-wood', 'fern-brick', 'root-weave'],
  desert: ['sun-baked-clay', 'red-dune', 'salt-rock', 'glass-sand'],
  coastal: ['coral-sand', 'tide-pool', 'driftwood', 'pearl-stone'],
  volcanic: ['obsidian-ash', 'basalt-crack', 'magma-glass', 'cinder-rock'],
  swamp: ['reed-mud', 'peat-board', 'bog-stone', 'mangrove-root'],
  snowfield: ['frost-crystal', 'blue-ice', 'snow-packed', 'glacier-rock'],
  urban: ['neon-concrete', 'rusted-steel', 'street-asphalt', 'glass-panel'],
  cavern: ['cave-basalt', 'stalactite-rock', 'glow-moss', 'crystal-vein'],
  'haunted-sunda': ['bamboo-bilik', 'julang-ngapak-roof', 'stone-candi', 'sumur-batu']
};
const TERRAIN = ['stepped', 'rolling', 'terraced', 'broken', 'layered', 'flat-with-obstacles'] as const;
const ROUTES = ['main-route-with-side-loot', 'two-route-choice', 'vertical-ascent', 'circular-loop', 'multi-room-gates'] as const;
const LANDMARKS = [
  'abandoned-watchtower', 'ancient-gate', 'market-square', 'waterfall-shrine',
  'collapsed-bridge', 'windmill', 'crystal-grove', 'signal-beacon',
  'sunken-temple', 'rail-yard', 'stone-arch', 'observatory', 'rumah-adat-sunda'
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

function isNegatedAt(text: string, index: number): boolean {
  const clauseStart = Math.max(
    text.lastIndexOf('.', index), text.lastIndexOf(',', index),
    text.lastIndexOf(';', index), text.lastIndexOf(':', index),
    text.lastIndexOf('!', index), text.lastIndexOf('?', index),
    text.lastIndexOf('\n', index)
  ) + 1;
  let before = text.slice(Math.max(clauseStart, index - 64), index);
  const contrast = /\b(?:but|however|instead|rather|yet|tetapi|melainkan|namun|sebaliknya)\b/gi;
  let match: RegExpExecArray | null;
  let contrastEnd = -1;
  while ((match = contrast.exec(before)) !== null) contrastEnd = match.index + match[0].length;
  if (contrastEnd >= 0) before = before.slice(contrastEnd);
  return /\b(?:no|not|without|avoid|exclude|excluding|disable|disabled|bukan|tidak|tanpa|jangan|hindari)\b(?:\s+[\p{L}\p{N}_-]+){0,2}\s*$/iu.test(before);
}

function firstPositiveValue(q: string, matches: Array<[RegExp, string]>): string | undefined {
  let firstIndex = Number.POSITIVE_INFINITY;
  let value: string | undefined;
  for (const [pattern, candidate] of matches) {
    const match = pattern.exec(q);
    if (match && match.index < firstIndex && !isNegatedAt(q, match.index)) {
      firstIndex = match.index;
      value = candidate;
    }
  }
  return value;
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
    [/\b(cave|cavern|gua|underground)\b/, 'cavern'],
    [/\b(sunda|sundanese|rumah adat|angker|mistis|haunted house)\b/, 'haunted-sunda']
  ];
  return firstPositiveValue(q, matches);
}

function explicitLayout(prompt: string): string | undefined {
  const q = prompt.toLowerCase();
  const matches: Array<[RegExp, string]> = [
    [/\b(open world|open-world|dunia terbuka)\b/, 'open-chunks'],
    [/\b(arena|boss room|ruang boss)\b/, 'arena-rings'],
    [/\b(dungeon|roguelike|ruang berantai)\b/, 'room-chain'],
    [/\b(metroidvania|loop|jalan memutar)\b/, 'loop-and-shortcuts'],
    [/\b(branching|multiple paths|banyak jalur)\b/, 'branching-path']
  ];
  return firstPositiveValue(q, matches);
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
  const tileSet = pick(TILESETS[biome] ?? ['neutral-grid'], random);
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
  const centerY = Math.floor(heightTiles / 2);
  const centerX = Math.floor(widthTiles / 2);
  const tileRows = Array.from({ length: heightTiles }, (_, y) => {
    let row = '';
    for (let x = 0; x < widthTiles; x++) {
      if (x === 0 || y === 0 || x === widthTiles - 1 || y === heightTiles - 1) {
        row += '#';
      } else if (y === centerY) {
        row += '.';
      } else if (layout === 'room-chain' && x % 8 === 0) {
        row += '#';
      } else if (
        layout === 'arena-rings' &&
        Math.abs(x - centerX) + Math.abs(y - centerY) >= 6 &&
        Math.abs(x - centerX) + Math.abs(y - centerY) <= 7
      ) {
        row += '#';
      } else if (
        layout === 'loop-and-shortcuts' &&
        (y === Math.floor(heightTiles / 3) || y === Math.floor((heightTiles * 2) / 3))
      ) {
        row += '.';
      } else {
        const roll = random();
        row += roll < 0.08 ? '#' : roll < 0.11 ? '~' : roll < 0.15 ? '*' : '.';
      }
    }
    if (y === centerY) {
      row = row.slice(0, 1) + 'S' + row.slice(2, -2) + 'G' + row.slice(-1);
    }
    return row;
  });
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
    landmarks,
    tileRows,
    tileLegend: { floor: '.', wall: '#', hazard: '~', decor: '*', spawn: 'S', goal: 'G' },
    solidTiles: ['#']
  };
}

export function promptExcludesRole(prompt: string, role: 'enemy' | 'pickup'): boolean {
  const q = prompt.toLowerCase();
  const terms = role === 'enemy'
    ? '(?:enemies?|mobs?|foes?|monsters?|musuh)'
    : '(?:collectibles?|pickups?|items?|loot|barang|item)';
  const before = new RegExp('(?:\\b(?:no|without|avoid|exclude|disable|remove|eliminate|not)\\s+(?:any\\s+)?' + terms + '\\b|\\b(?:tanpa|tidak ada|jangan|hindari|nonaktifkan|hapus)\\s+' + terms + '\\b)', 'i');
  const after = new RegExp('\\b' + terms + '(?:\\s+[a-z-]+){0,2}\\s+(?:are|is|were|was|not|absent|disabled|excluded|tidak ada|dilarang)\\b', 'i');
  return before.test(q) || after.test(q);
}
