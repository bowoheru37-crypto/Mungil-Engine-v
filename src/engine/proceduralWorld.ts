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

export interface CardinalAutoTileMask {
  mask: number;
  topEdgeHighlight: boolean;
  rightBorder: boolean;
  bottomBorder: boolean;
  leftBorder: boolean;
}

/**
 * 4-bit cardinal auto-tile bitmask (N=1, E=2, S=4, W=8) from LiteMber AutoTileEngine
 * for terrain bevels and low-draw-call tile borders without per-tile object churn.
 */
export function computeCardinalAutoTileMask(
  tileRows: readonly string[],
  x: number,
  y: number,
  solidChar = '#'
): CardinalAutoTileMask {
  const height = tileRows.length;
  const row = y >= 0 && y < height ? tileRows[y] : undefined;
  if (!row || x < 0 || x >= row.length) {
    return { mask: 0, topEdgeHighlight: true, rightBorder: true, bottomBorder: true, leftBorder: true };
  }
  const isSolidAt = (tx: number, ty: number): boolean => {
    if (ty < 0 || ty >= height) return false;
    const r = tileRows[ty];
    return tx >= 0 && tx < r.length && r[tx] === solidChar;
  };
  const north = isSolidAt(x, y - 1);
  const east = isSolidAt(x + 1, y);
  const south = isSolidAt(x, y + 1);
  const west = isSolidAt(x - 1, y);
  const mask = (north ? 1 : 0) | (east ? 2 : 0) | (south ? 4 : 0) | (west ? 8 : 0);
  return {
    mask,
    topEdgeHighlight: !north,
    rightBorder: !east,
    bottomBorder: !south,
    leftBorder: !west
  };
}

export interface WorldVariationIssue {
  code: string;
  message: string;
}

export interface WorldVariationPlayabilityReport {
  valid: boolean;
  reachable: boolean;
  spawnPos: [number, number] | null;
  goalPos: [number, number] | null;
  shortestPathSteps: number;
  hazardsOnShortestPath: number;
  issues: WorldVariationIssue[];
}

export function validateWorldVariationPlayability(
  spec: GeneratedWorldVariationSpec
): WorldVariationPlayabilityReport {
  const issues: WorldVariationIssue[] = [];
  if (!spec || !Array.isArray(spec.tileRows) || spec.tileRows.length === 0) {
    return {
      valid: false,
      reachable: false,
      spawnPos: null,
      goalPos: null,
      shortestPathSteps: -1,
      hazardsOnShortestPath: 0,
      issues: [{ code: 'EMPTY_GRID', message: 'World tileRows cannot be empty.' }]
    };
  }
  const height = spec.tileRows.length;
  const width = spec.tileRows[0].length;
  if (height !== spec.heightTiles || width !== spec.widthTiles || width < 4 || height < 4) {
    issues.push({ code: 'INVALID_DIMENSIONS', message: 'Grid dimensions do not match rectangular spec bounds.' });
  }
  const validChars = new Set(['#', '.', '~', '*', 'S', 'G']);
  const solidSet = new Set(spec.solidTiles?.length ? spec.solidTiles : ['#']);
  let spawnPos: [number, number] | null = null;
  let goalPos: [number, number] | null = null;
  let spawnCount = 0;
  let goalCount = 0;

  for (let y = 0; y < height; y++) {
    const row = spec.tileRows[y];
    if (typeof row !== 'string' || row.length !== width) {
      issues.push({ code: 'NON_RECTANGULAR_ROW', message: `Row ${y} width mismatch.` });
      continue;
    }
    for (let x = 0; x < width; x++) {
      const ch = row[x];
      if (!validChars.has(ch)) {
        issues.push({ code: 'INVALID_TILE_CHAR', message: `Unknown tile character '${ch}' at (${x},${y}).` });
      }
      if (ch === 'S') {
        spawnCount++;
        spawnPos = [x, y];
      } else if (ch === 'G') {
        goalCount++;
        goalPos = [x, y];
      }
    }
  }

  if (spawnCount !== 1 || !spawnPos) {
    issues.push({ code: 'INVALID_SPAWN_COUNT', message: `Expected 1 spawn tile 'S', found ${spawnCount}.` });
  }
  if (goalCount !== 1 || !goalPos) {
    issues.push({ code: 'INVALID_GOAL_COUNT', message: `Expected 1 goal tile 'G', found ${goalCount}.` });
  }

  if (!spawnPos || !goalPos || issues.some((i) => i.code === 'NON_RECTANGULAR_ROW' || i.code === 'INVALID_DIMENSIONS')) {
    return {
      valid: false,
      reachable: false,
      spawnPos,
      goalPos,
      shortestPathSteps: -1,
      hazardsOnShortestPath: 0,
      issues
    };
  }

  // BFS from spawnPos to goalPos over 4 cardinal neighbors avoiding solid walls
  const total = width * height;
  const dist = new Int32Array(total).fill(-1);
  const hazardHits = new Int32Array(total).fill(0);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const startIdx = spawnPos[1] * width + spawnPos[0];
  const goalIdx = goalPos[1] * width + goalPos[0];
  dist[startIdx] = 0;
  queue[tail++] = startIdx;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  while (head < tail) {
    const cur = queue[head++];
    if (cur === goalIdx) break;
    const cx = cur % width;
    const cy = Math.floor(cur / width);
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (dist[nIdx] !== -1) continue;
      const ch = spec.tileRows[ny][nx];
      if (solidSet.has(ch)) continue;
      dist[nIdx] = dist[cur] + 1;
      hazardHits[nIdx] = hazardHits[cur] + (ch === '~' ? 1 : 0);
      queue[tail++] = nIdx;
    }
  }

  const reachable = dist[goalIdx] >= 0;
  if (!reachable) {
    issues.push({ code: 'UNREACHABLE_GOAL', message: 'No walkable corridor connects Spawn (S) to Goal (G).' });
  }

  return {
    valid: issues.length === 0,
    reachable,
    spawnPos,
    goalPos,
    shortestPathSteps: dist[goalIdx],
    hazardsOnShortestPath: reachable ? hazardHits[goalIdx] : 0,
    issues
  };
}

export interface WorldRuntimeLayoutResult {
  platforms: Array<{ x: number; y: number; w: number; h: number }>;
  hazards: Array<{ x: number; y: number; w: number; h: number }>;
  spawnX: number;
  spawnY: number;
  gateX: number;
  gateY: number;
  shards: [number, number][];
  coins: [number, number][];
}

/**
 * Materializes tileRows from GeneratedWorldVariationSpec into playable platform shelves,
 * hazards, spawn/gate positions, and collectibles while preserving open play corridors.
 */
export function buildRuntimeWorldLayoutFromVariation(
  spec: GeneratedWorldVariationSpec,
  worldWidth: number,
  groundY: number,
  opts?: { excludeEnemies?: boolean; excludePickups?: boolean }
): WorldRuntimeLayoutResult {
  const wTiles = Math.max(4, spec.widthTiles);
  const hTiles = Math.max(4, spec.heightTiles);
  const usableLeft = 48;
  const usableWidth = Math.max(320, worldWidth - 96);
  const cellW = usableWidth / wTiles;
  const usableTop = 96;
  const usableHeight = Math.max(140, groundY - usableTop - 28);
  const cellH = usableHeight / Math.max(1, hTiles - 2);

  const platforms: Array<{ x: number; y: number; w: number; h: number }> = [];
  const hazards: Array<{ x: number; y: number; w: number; h: number }> = [];
  const shards: [number, number][] = [];
  const coins: [number, number][] = [];
  let spawnX = 64;
  const spawnY = groundY - 38;
  let gateX = Math.max(240, worldWidth - 96);
  const gateY = groundY - 56;

  // Step 1: Collect merged horizontal solid shelves from interior rows (stepped for platforming)
  for (let y = 2; y < hTiles - 2 && platforms.length < 18; y += 2) {
    const row = spec.tileRows[y] ?? '';
    let x = 1;
    while (x < wTiles - 1) {
      if (row[x] === '#') {
        const startX = x;
        while (x < wTiles - 1 && row[x] === '#') x++;
        const len = x - startX;
        if (len >= 2 || (y % 4 === 0 && startX > 2 && x < wTiles - 2)) {
          const px = Math.round(usableLeft + startX * cellW);
          const py = Math.round(Math.min(groundY - 46, usableTop + (y - 1) * cellH));
          const pw = Math.max(54, Math.min(180, Math.round(len * cellW)));
          platforms.push({ x: px, y: py, w: pw, h: 14 });
        }
      } else {
        x++;
      }
    }
  }

  // Ensure minimum 3 traversal shelves when random layout is sparse
  if (platforms.length < 3) {
    for (let k = 0; k < 3; k++) {
      const px = Math.round(160 + k * Math.max(180, usableWidth * 0.25));
      const py = Math.round(groundY - 68 - (k % 2) * 44);
      platforms.push({ x: px, y: py, w: 112, h: 14 });
    }
  }

  // Step 2: Locate spawn/goal, hazards (~), and collectible anchors (*)
  for (let y = 1; y < hTiles - 1; y++) {
    const row = spec.tileRows[y] ?? '';
    for (let x = 1; x < wTiles - 1; x++) {
      const ch = row[x];
      const wx = Math.round(usableLeft + x * cellW);
      if (ch === 'S') {
        spawnX = Math.max(36, Math.min(worldWidth * 0.25, wx));
      } else if (ch === 'G') {
        gateX = Math.max(worldWidth * 0.65, Math.min(worldWidth - 76, wx));
      } else if (ch === '~' && hazards.length < 8 && Math.abs(wx - spawnX) > 90 && Math.abs(wx - gateX) > 90) {
        hazards.push({
          x: wx,
          y: groundY - 10,
          w: Math.max(24, Math.round(cellW * 1.4)),
          h: 10
        });
      } else if (ch === '*' && !opts?.excludePickups) {
        if (shards.length < 3 && (shards.length === 0 || Math.abs(wx - shards[shards.length - 1][0]) > 140)) {
          shards.push([wx, Math.round(groundY - 72 - (shards.length % 2) * 38)]);
        } else if (coins.length < 6 && (coins.length === 0 || Math.abs(wx - coins[coins.length - 1][0]) > 85)) {
          coins.push([wx, Math.round(groundY - 38)]);
        }
      }
    }
  }

  if (!opts?.excludePickups) {
    while (shards.length < 3) {
      const idx = shards.length;
      shards.push([
        Math.round(spawnX + 180 + idx * Math.max(160, (gateX - spawnX) * 0.25)),
        Math.round(groundY - 68 - (idx % 2) * 36)
      ]);
    }
    while (coins.length < 4) {
      const idx = coins.length;
      coins.push([
        Math.round(spawnX + 110 + idx * 140),
        groundY - 34
      ]);
    }
  }

  return {
    platforms,
    hazards,
    spawnX,
    spawnY,
    gateX,
    gateY,
    shards,
    coins
  };
}

