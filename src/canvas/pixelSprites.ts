export const PIXEL_PALETTE: Record<string, string> = {
  o: '#16110e',
  s: '#e7b48c',
  S: '#c48b62',
  h: '#1c140f',
  r: '#ff6b2c',
  j: '#243056',
  J: '#3d4e7a',
  e: '#e85d04',
  p: '#2e2926',
  b: '#100e0c',
  m: '#e7c36a',
  M: '#a97832',
  f: '#fff4d2',
  F: '#ff9a1f',
  c: '#6b4634',
  C: '#8d5b42',
  B: '#e4c2a4',
  L: '#2a211c',
  w: '#8b93ab',
  W: '#343a4e',
  n: '#f3ecdf',
  d: '#6a4634',
  D: '#3a2418'
};

export const HERO_IDLE_FRAMES: readonly string[][] = [
  [
    '................',
    '................',
    '.....oooo.......',
    '....osssso......',
    '....ohhsso......',
    '....osssso.r....',
    '.....osso.......',
    '....ojjjjo......',
    '...ojjJjjjo.....',
    '...ojjjjjeo.....',
    '....ojjo.mm.....',
    '....opo.mFfo....',
    '...opppo.mMo....',
    '...oppppo.mm....',
    '...op..po.......',
    '...op..po.......',
    '....b..b........',
    '................',
    '................',
    '................'
  ],
  [
    '................',
    '................',
    '.....oooo.......',
    '....osSsso......',
    '....ohhsso......',
    '....osssso.r....',
    '.....osso.......',
    '....ojjjjo......',
    '...ojjJjjjo.....',
    '...ojjjjjeo.....',
    '....ojjo.mm.....',
    '....opo.mffo....',
    '...opppo.mMo....',
    '...oppppo.mm....',
    '...op..po.......',
    '...op..po.......',
    '....b..b........',
    '................',
    '................',
    '................'
  ]
];

export const HERO_RUN_FRAMES: readonly string[][] = [
  [
    '................',
    '................',
    '.....oooo.......',
    '....osssso......',
    '....ohhsso......',
    '....osssso.r....',
    '.....osso.......',
    '....ojjjjo......',
    '...ojjJjjjo.....',
    '...ojjjjjeo.....',
    '....ojjo.mm.....',
    '....opo.mFfo....',
    '...opppo.mMo....',
    '...op..po.mm....',
    '..op....po......',
    '..b......b......',
    '................',
    '................',
    '................',
    '................'
  ],
  [
    '................',
    '.....oooo.......',
    '....osSsso......',
    '....ohhsso......',
    '....osssso.r....',
    '.....osso.......',
    '....ojjjjo......',
    '...ojjJjjjo.....',
    '...ojjjjjeo.....',
    '....ojjo.mm.....',
    '....opo.mfFo....',
    '...opppo.mMo....',
    '...opp..po......',
    '....oppo..mm....',
    '....bbbb........',
    '................',
    '................',
    '................',
    '................',
    '................'
  ]
];

export const HERO_JUMP_FRAMES: readonly string[][] = [
  [
    '................',
    '.....oooo.......',
    '....osssso......',
    '....ohhsso......',
    '....osssso.r....',
    '.....osso.......',
    '....ojjjjo......',
    '...ojjJjjjo.....',
    '...ojjjjjeo.....',
    '....ojjo.mm.....',
    '....opo.mFfo....',
    '...opppo.mMo....',
    '...oppppo.mm....',
    '....oppo........',
    '....o..o........',
    '................',
    '................',
    '................',
    '................',
    '................'
  ],
  [
    '................',
    '................',
    '.....oooo.......',
    '....osssso......',
    '....ohhsso......',
    '....osssso.r....',
    '.....osso.......',
    '....ojjjjo......',
    '...ojjJjjjo.....',
    '...ojjjjjeo.....',
    '....ojjo.mm.....',
    '....opo.mFfo....',
    '...opppo.mMo....',
    '...o.pp.o.mm....',
    '..b......b......',
    '................',
    '................',
    '................',
    '................',
    '................'
  ]
];

export const MOTH_FRAMES: readonly string[][] = [
  [
    '................',
    '.oWWW......WWWo.',
    'owwwwwo..owwwwo.',
    'oWwoooowwwooowWo',
    '.oW....oWWo...Wo',
    '..oo...oo...oo..',
    '....or....ro....',
    '.....oooooo.....',
    '................',
    '................'
  ],
  [
    '................',
    '................',
    '.oWWWW....WWWWo.',
    'owwwwwwwwwwwwwwo',
    'oWwoooowwwooowWo',
    '.oo....oWWo...o.',
    '....or....ro....',
    '.....oooooo.....',
    '................',
    '................'
  ]
];

export const HOPPER_FRAMES: readonly string[][] = [
  [
    '................',
    '................',
    '................',
    '.....oooo.......',
    '....oCCCCo......',
    '...oCBr.BCo.....',
    '...oCBBBBCo.....',
    '....oCCCCo......',
    '.....oLLo.......',
    '....oLLLLo......',
    '....oL..Lo......',
    '.....o..o.......',
    '................',
    '................',
    '................',
    '................'
  ],
  [
    '................',
    '.....oooo.......',
    '....oCCCCo......',
    '...oCBr.BCo.....',
    '...oCBBBBCo.....',
    '....oCCCCo......',
    '.....oLLo.......',
    '.....oLLo.......',
    '.....oLLo.......',
    '....oL..Lo......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................'
  ]
];

export const LANTERN_SPRITE: readonly string[] = [
  '...mm...',
  '..mFFm..',
  '..mffm..',
  '...mm...',
  '....oo..',
  '....oo..',
  '...oooo.',
  '..onnnno',
  '..onrrno',
  '...oooo.'
];

const spriteCache = new Map<string, HTMLCanvasElement>();
const MAX_SPRITE_CACHE = 48;

function paintRunMergedRows(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  scaleX = 1,
  scaleY = 1
): void {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y] ?? '';
    let x = 0;
    while (x < row.length) {
      const ch = row[x] ?? '.';
      const color = PIXEL_PALETTE[ch];
      if (!color) {
        x++;
        continue;
      }
      let x2 = x + 1;
      while (x2 < row.length && row[x2] === ch) x2++;
      ctx.fillStyle = color;
      ctx.fillRect(x * scaleX, y * scaleY, (x2 - x) * scaleX, scaleY);
      x = x2;
    }
  }
}

function getOrCreateCachedSprite(rows: readonly string[], key: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = spriteCache.get(key);
  if (cached) return cached;
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  if (w <= 0 || h <= 0) return null;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const offCtx = off.getContext('2d');
  if (!offCtx) return null;
  paintRunMergedRows(offCtx, rows, 1, 1);
  if (spriteCache.size >= MAX_SPRITE_CACHE) {
    const oldest = spriteCache.keys().next().value;
    if (oldest) spriteCache.delete(oldest);
  }
  spriteCache.set(key, off);
  return off;
}

/**
 * Draws a run-merged pixel sprite using an offscreen nearest-neighbor cache.
 */
export function drawCachedPixelSprite(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  cacheKey: string,
  cx: number,
  cy: number,
  targetHeightPx: number,
  flip = false
): void {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  if (w <= 0 || h <= 0) return;
  const scale = Math.max(1, targetHeightPx / h);
  const drawW = w * scale;
  const drawH = h * scale;
  const cached = getOrCreateCachedSprite(rows, cacheKey);

  ctx.save();
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  if (flip) {
    ctx.translate(cx, cy);
    ctx.scale(-1, 1);
    if (cached) {
      ctx.drawImage(cached, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    } else {
      ctx.translate(-drawW * 0.5, -drawH * 0.5);
      paintRunMergedRows(ctx, rows, scale, scale);
    }
  } else if (cached) {
    ctx.drawImage(cached, cx - drawW * 0.5, cy - drawH * 0.5, drawW, drawH);
  } else {
    ctx.translate(cx - drawW * 0.5, cy - drawH * 0.5);
    paintRunMergedRows(ctx, rows, scale, scale);
  }
  ctx.imageSmoothingEnabled = prevSmooth;
  ctx.restore();
}
