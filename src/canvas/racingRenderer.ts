import { ArtStyles } from '../engine/artStyles';
import type { GameWorld } from '../engine/gameSimulation';
import { FastTrig } from '../engine/qolbuCore';
import type { RacingPhysicsSurface } from '../engine/racingPhysics';
import { RACING_LIVERIES, RACING_PAINTS } from '../engine/racingGarage';
import type { RacingRuntime } from '../engine/racingRuntime';
import type { ArtStyleSpec, StyleOverrides, WeatherKind } from '../engine/types';

interface BiomeVisualTheme {
  skyTop: string;
  skyBot: string;
  vergeA: string;
  vergeB: string;
  hillColor: string;
  propColor: string;
  propAccent: string;
}

const BIOME_THEMES: Record<string, BiomeVisualTheme> = {
  city: {
    skyTop: '#070b1a',
    skyBot: '#1d2747',
    vergeA: '#1e293b',
    vergeB: '#0f172a',
    hillColor: '#131d36',
    propColor: '#1e293b',
    propAccent: '#38bdf8'
  },
  highway: {
    skyTop: '#0b1628',
    skyBot: '#29486b',
    vergeA: '#1f3a2e',
    vergeB: '#162921',
    hillColor: '#1a2f46',
    propColor: '#475569',
    propAccent: '#fbbf24'
  },
  circuit: {
    skyTop: '#0c1a36',
    skyBot: '#244675',
    vergeA: '#15803d',
    vergeB: '#166534',
    hillColor: '#1e3a5f',
    propColor: '#cbd5e1',
    propAccent: '#ef4444'
  },
  mountain: {
    skyTop: '#0a192f',
    skyBot: '#36587a',
    vergeA: '#2f4f42',
    vergeB: '#223b31',
    hillColor: '#1e354d',
    propColor: '#14532d',
    propAccent: '#e2e8f0'
  },
  coast: {
    skyTop: '#073654',
    skyBot: '#38bdf8',
    vergeA: '#d9b578',
    vergeB: '#c29b59',
    hillColor: '#0284c7',
    propColor: '#78350f',
    propAccent: '#22c55e'
  },
  desert: {
    skyTop: '#451a03',
    skyBot: '#ea580c',
    vergeA: '#d97706',
    vergeB: '#b45309',
    hillColor: '#9a3412',
    propColor: '#15803d',
    propAccent: '#fde68a'
  },
  forest: {
    skyTop: '#051f18',
    skyBot: '#1b4332',
    vergeA: '#1b4d3e',
    vergeB: '#12372c',
    hillColor: '#0f2d24',
    propColor: '#14532d',
    propAccent: '#4ade80'
  }
};

function surfaceColors(surface: RacingPhysicsSurface): { roadA: string; roadB: string; line: string } {
  switch (surface) {
    case 'wet-asphalt':
      return { roadA: '#1e293b', roadB: '#28364a', line: '#7dd3fc' };
    case 'gravel':
      return { roadA: '#57534e', roadB: '#44403c', line: '#e7e5e4' };
    case 'sand':
      return { roadA: '#d6a35c', roadB: '#c28d48', line: '#fef3c7' };
    case 'dirt':
      return { roadA: '#6b4423', roadB: '#59361a', line: '#fed7aa' };
    case 'snow':
      return { roadA: '#cbd5e1', roadB: '#b6c4d4', line: '#38bdf8' };
    default:
      return { roadA: '#334155', roadB: '#2b3748', line: '#f8fafc' };
  }
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const MAX_RACING_SLICES = 56;
const sliceYTop = new Float32Array(MAX_RACING_SLICES);
const sliceYBot = new Float32Array(MAX_RACING_SLICES);
const sliceCxTop = new Float32Array(MAX_RACING_SLICES);
const sliceCxBot = new Float32Array(MAX_RACING_SLICES);
const sliceRwTop = new Float32Array(MAX_RACING_SLICES);
const sliceRwBot = new Float32Array(MAX_RACING_SLICES);
const sliceIsAlt = new Uint8Array(MAX_RACING_SLICES);
const slicePtIdx = new Int32Array(MAX_RACING_SLICES);

const MAX_RIVALS_SCRATCH = 32;
const rivalIndices = new Int32Array(MAX_RIVALS_SCRATCH);
const rivalDeltas = new Float32Array(MAX_RIVALS_SCRATCH);

const racingSkyGradCache = new WeakMap<CanvasRenderingContext2D, { key: string; grad: CanvasGradient }>();

function getCachedRacingSkyGrad(
  ctx: CanvasRenderingContext2D,
  horizonY: number,
  topHex: string,
  botHex: string
): CanvasGradient {
  const key = `${horizonY}|${topHex}|${botHex}`;
  const cached = racingSkyGradCache.get(ctx);
  if (cached && cached.key === key) return cached.grad;
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY);
  grad.addColorStop(0, topHex);
  grad.addColorStop(1, botHex);
  racingSkyGradCache.set(ctx, { key, grad });
  return grad;
}

function drawVehicleSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  vehicleClass: string,
  primaryHex: string,
  accentHex: string,
  liveryPattern: string,
  steerTilt: number,
  isBoosting: boolean,
  braking: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(steerTilt);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 12 * scale, (vehicleClass === 'motorcycle' ? 18 : 38) * scale, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (vehicleClass === 'motorcycle') {
    // Rear wide tire
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-7 * scale, -2 * scale, 14 * scale, 22 * scale);
    // Tail & fairing
    ctx.fillStyle = primaryHex;
    ctx.beginPath();
    ctx.moveTo(-12 * scale, 8 * scale);
    ctx.lineTo(-9 * scale, -22 * scale);
    ctx.lineTo(9 * scale, -22 * scale);
    ctx.lineTo(12 * scale, 8 * scale);
    ctx.closePath();
    ctx.fill();
    // Rider torso & helmet
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(0, -18 * scale, 10 * scale, 12 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(0, -31 * scale, 8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-5 * scale, -33 * scale, 10 * scale, 4 * scale);
    // Taillight
    ctx.fillStyle = braking ? '#ff2a55' : '#f43f5e';
    ctx.fillRect(-4 * scale, -2 * scale, 8 * scale, 3 * scale);
  } else if (vehicleClass === 'truck') {
    // Tires
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-40 * scale, -2 * scale, 12 * scale, 16 * scale);
    ctx.fillRect(28 * scale, -2 * scale, 12 * scale, 16 * scale);
    // Tall cargo + cab body
    ctx.fillStyle = primaryHex;
    ctx.fillRect(-35 * scale, -44 * scale, 70 * scale, 46 * scale);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-28 * scale, -38 * scale, 56 * scale, 12 * scale);
    ctx.fillStyle = accentHex;
    ctx.fillRect(-35 * scale, -22 * scale, 70 * scale, 5 * scale);
    // Taillights
    ctx.fillStyle = braking ? '#ff2a55' : '#ef4444';
    ctx.fillRect(-32 * scale, -10 * scale, 10 * scale, 6 * scale);
    ctx.fillRect(22 * scale, -10 * scale, 10 * scale, 6 * scale);
  } else if (vehicleClass === 'suv' || vehicleClass === 'offroad') {
    const isOff = vehicleClass === 'offroad';
    // Raised chunky tires
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-38 * scale, -4 * scale, 13 * scale, 18 * scale);
    ctx.fillRect(25 * scale, -4 * scale, 13 * scale, 18 * scale);
    // Body
    ctx.fillStyle = primaryHex;
    ctx.fillRect(-33 * scale, -30 * scale, 66 * scale, 30 * scale);
    // Cabin & roof rack / rollcage
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-25 * scale, -42 * scale, 50 * scale, 14 * scale);
    ctx.fillStyle = accentHex;
    ctx.fillRect(-24 * scale, -44 * scale, 48 * scale, 3 * scale);
    if (isOff) {
      // Spare tire on rear
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -14 * scale, 10 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = braking ? '#ff2a55' : '#f43f5e';
    ctx.fillRect(-30 * scale, -18 * scale, 10 * scale, 5 * scale);
    ctx.fillRect(20 * scale, -18 * scale, 10 * scale, 5 * scale);
  } else {
    // Sleek sport coupe
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-36 * scale, -2 * scale, 11 * scale, 14 * scale);
    ctx.fillRect(25 * scale, -2 * scale, 11 * scale, 14 * scale);

    ctx.fillStyle = primaryHex;
    ctx.beginPath();
    ctx.moveTo(-36 * scale, 4 * scale);
    ctx.lineTo(-32 * scale, -16 * scale);
    ctx.lineTo(-20 * scale, -30 * scale);
    ctx.lineTo(20 * scale, -30 * scale);
    ctx.lineTo(32 * scale, -16 * scale);
    ctx.lineTo(36 * scale, 4 * scale);
    ctx.closePath();
    ctx.fill();

    // Windshield
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-22 * scale, -18 * scale);
    ctx.lineTo(-16 * scale, -28 * scale);
    ctx.lineTo(16 * scale, -28 * scale);
    ctx.lineTo(22 * scale, -18 * scale);
    ctx.closePath();
    ctx.fill();

    // Livery accents
    ctx.fillStyle = accentHex;
    if (liveryPattern === 'stripes') {
      ctx.fillRect(-7 * scale, -18 * scale, 4 * scale, 22 * scale);
      ctx.fillRect(3 * scale, -18 * scale, 4 * scale, 22 * scale);
    } else if (liveryPattern === 'cyber') {
      ctx.fillRect(-30 * scale, -15 * scale, 60 * scale, 2 * scale);
      ctx.fillRect(-20 * scale, -8 * scale, 40 * scale, 2 * scale);
    } else if (liveryPattern === 'rally') {
      ctx.beginPath();
      ctx.arc(0, -8 * scale, 6 * scale, 0, Math.PI * 2);
      ctx.fill();
    } else if (liveryPattern === 'flame') {
      ctx.beginPath();
      ctx.moveTo(-28 * scale, 2 * scale);
      ctx.lineTo(-14 * scale, -14 * scale);
      ctx.lineTo(14 * scale, -14 * scale);
      ctx.lineTo(28 * scale, 2 * scale);
      ctx.closePath();
      ctx.fill();
    }

    // Rear spoiler + taillights
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-30 * scale, -22 * scale, 60 * scale, 4 * scale);
    ctx.fillStyle = braking ? '#ff2a55' : '#f43f5e';
    ctx.fillRect(-31 * scale, -11 * scale, 12 * scale, 5 * scale);
    ctx.fillRect(19 * scale, -11 * scale, 12 * scale, 5 * scale);
  }

  // Twin nitro flame
  if (isBoosting) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(-11 * scale, 8 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.arc(11 * scale, 8 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-11 * scale, 8 * scale, 2.5 * scale, 0, Math.PI * 2);
    ctx.arc(11 * scale, 8 * scale, 2.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCockpitOrHoodOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rt: RacingRuntime,
  primaryHex: string,
  accentHex: string
): void {
  if (rt.camera === 'hood') {
    //Painted hood rising from bottom center
    ctx.fillStyle = primaryHex;
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h);
    ctx.lineTo(w * 0.28, h * 0.78);
    ctx.lineTo(w * 0.72, h * 0.78);
    ctx.lineTo(w * 0.86, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accentHex;
    ctx.fillRect(w * 0.48, h * 0.78, w * 0.04, h * 0.22);
    return;
  }

  if (rt.camera !== 'cockpit') return;

  if (rt.vehicleClass === 'motorcycle') {
    // Handlebar & visor rim + digital cluster
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(12, h * 0.045);
    ctx.strokeRect(0, 0, w, h);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(w * 0.18, h * 0.82, w * 0.64, h * 0.18);
    ctx.fillStyle = primaryHex;
    ctx.fillRect(w * 0.36, h * 0.79, w * 0.28, h * 0.06);
  } else {
    // Car/SUV/Truck A-pillars & dark dashboard
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, 0);
    ctx.lineTo(w * 0.08, 0);
    ctx.lineTo(w * 0.14, h * 0.76);
    ctx.lineTo(w * 0.86, h * 0.76);
    ctx.lineTo(w * 0.92, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Steering wheel
    const wheelX = w * 0.34;
    const wheelY = h * 0.86;
    const wheelR = Math.min(w, h) * 0.12;
    ctx.save();
    ctx.translate(wheelX, wheelY);
    ctx.rotate(Math.max(-0.6, Math.min(0.6, rt.vehicle.lateralSpeedMps * 0.08)));
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = primaryHex;
    ctx.fillRect(-wheelR, -4, wheelR * 2, 8);
    ctx.restore();
  }

  // Digital cluster readout
  const kmh = Math.round(Math.abs(rt.vehicle.speedMps) * 3.6);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(w * 0.43, h * 0.78, w * 0.14, h * 0.12);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(w * 0.43, h * 0.78, w * 0.14, h * 0.12);
  ctx.fillStyle = '#38bdf8';
  ctx.font = `bold ${Math.max(12, Math.round(w * 0.028))}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(`${kmh}`, w * 0.5, h * 0.855);
}

function drawCircuitMinimap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rt: RacingRuntime
): void {
  const isPortrait = h > w * 1.1;
  const boxSize = isPortrait ? 68 : 88;
  const mx = w - boxSize - 10;
  const my = isPortrait ? 118 : 74;
  ctx.fillStyle = 'rgba(7, 13, 25, 0.78)';
  ctx.fillRect(mx, my, boxSize, boxSize);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, boxSize, boxSize);

  const pts = rt.track.centerline;
  if (pts.length < 3) return;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const stride = Math.max(1, Math.floor(pts.length / 36));
  for (let i = 0; i < pts.length; i += stride) {
    if (pts[i].x < minX) minX = pts[i].x;
    if (pts[i].x > maxX) maxX = pts[i].x;
    if (pts[i].z < minZ) minZ = pts[i].z;
    if (pts[i].z > maxZ) maxZ = pts[i].z;
  }
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const pad = 8;
  const inner = boxSize - pad * 2;
  const toMapX = (x: number) => mx + pad + ((x - minX) / spanX) * inner;
  const toMapY = (z: number) => my + pad + ((z - minZ) / spanZ) * inner;

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += stride) {
    const px = toMapX(pts[i].x);
    const py = toMapY(pts[i].z);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Start/finish dot
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(toMapX(pts[0].x) - 2, toMapY(pts[0].z) - 2, 4, 4);

  // Rival blips
  for (const r of rt.aiRivals) {
    const idx = Math.floor((r.distanceOnLapM / Math.max(1, rt.routeLengthM)) * pts.length) % pts.length;
    const pt = pts[idx];
    ctx.fillStyle = r.colorHex;
    ctx.beginPath();
    ctx.arc(toMapX(pt.x), toMapY(pt.z), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player blip
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(toMapX(rt.vehicle.x), toMapY(rt.vehicle.z), 3.6, 0, Math.PI * 2);
  ctx.fill();
}

export function drawRacingWorld(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  world: GameWorld,
  style: ArtStyleSpec,
  weather: WeatherKind,
  overrides: StyleOverrides,
  activeTier: 'eco' | 'mid' | 'hd' = 'eco'
): void {
  const rt = world.racingRuntime;
  if (!rt) return;

  const theme = BIOME_THEMES[rt.biome] ?? BIOME_THEMES.circuit;
  const surf = surfaceColors(rt.defaultSurface);
  const camHorizonRatio =
    rt.camera === 'cockpit'
      ? 0.44
      : rt.camera === 'hood'
        ? 0.42
        : rt.camera === 'replay'
          ? 0.36
          : 0.46;
  const horizonY = Math.round(h * camHorizonRatio);

  // 1. Sky backdrop (cached gradient)
  ctx.fillStyle = getCachedRacingSkyGrad(
    ctx,
    horizonY,
    ArtStyles.applyStyleTint(theme.skyTop, overrides),
    ArtStyles.applyStyleTint(theme.skyBot, overrides)
  );
  ctx.fillRect(0, 0, w, horizonY + 2);

  // Parallax mountains / city skyline at horizon
  const yawShift = ((rt.vehicle.headingRad * 180) % w + w) % w;
  ctx.fillStyle = theme.hillColor;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  const ridgeCount = 10;
  for (let i = 0; i <= ridgeCount; i++) {
    const rx = (i / ridgeCount) * w;
    const wave = FastTrig.sin(i * 1.15 + yawShift * 0.015);
    const height = rt.biome === 'city' ? 28 + Math.abs(wave) * 34 : 16 + (wave * 0.5 + 0.5) * 36;
    ctx.lineTo(rx, horizonY - height);
  }
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fill();

  // Base terrain below horizon
  ctx.fillStyle = theme.vergeB;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // 2. Perspective road slices (adaptive LOD for Itel A70: <=24 eco, <=40 mid, <=56 hd, zero-GC)
  const sliceCount = Math.min(MAX_RACING_SLICES, activeTier === 'hd' ? 56 : activeTier === 'mid' ? 40 : 24);
  const pts = rt.track.centerline;
  const loopSegs = Math.max(1, pts.length - 1);
  const playerIdx = Math.floor((rt.distanceOnLapM / Math.max(1, rt.routeLengthM)) * loopSegs) % loopSegs;
  const latNorm = rt.lateralOffsetM / Math.max(1, rt.roadWidthM * 0.5);
  const roadHalfBaseW = w * 0.44;
  const baseHeading = pts[playerIdx].headingRad;
  const lookAheadSegs = Math.max(4, Math.min(loopSegs - 1, Math.round((220 / Math.max(1, rt.routeLengthM)) * loopSegs)));

  let prevScreenY = h;
  let prevCx = w * 0.5 - latNorm * w * 0.24;
  let prevRw = roadHalfBaseW;

  for (let s = 0; s < sliceCount; s++) {
    const t = (s + 1) / sliceCount;
    const aheadSeg = Math.round(t * lookAheadSegs);
    const ptIdx = (playerIdx + aheadSeg) % loopSegs;
    const relHeading = normalizeAngle(pts[ptIdx].headingRad - baseHeading);
    const clampedCurve = Math.max(-0.55, Math.min(0.55, relHeading));

    const elevAmp = rt.biome === 'mountain' ? 11 : rt.biome === 'forest' || rt.biome === 'coast' ? 5 : 2;
    const elevAtSlice = FastTrig.sin(pts[ptIdx].distanceM * 0.035) * elevAmp;
    const elevAtPlayer = FastTrig.sin(pts[playerIdx].distanceM * 0.035) * elevAmp;
    const elevDelta = (elevAtSlice - elevAtPlayer) * (1 - t) * 1.4;
    const persp = 1 - Math.pow(t, 0.78);
    const yTop = Math.max(horizonY, Math.min(prevScreenY - 1, horizonY + (h - horizonY) * persp - elevDelta));
    const rwTop = Math.max(10, roadHalfBaseW * (0.07 + 0.93 * persp));
    const cxTop = w * 0.5 - latNorm * rwTop * 0.65 + clampedCurve * (t * t * w * 0.48);

    sliceYTop[s] = yTop;
    sliceYBot[s] = prevScreenY;
    sliceCxTop[s] = cxTop;
    sliceCxBot[s] = prevCx;
    sliceRwTop[s] = rwTop;
    sliceRwBot[s] = prevRw;
    sliceIsAlt[s] = (playerIdx + Math.round(t * 28)) % 2 === 0 ? 1 : 0;
    slicePtIdx[s] = ptIdx;

    prevScreenY = yTop;
    prevCx = cxTop;
    prevRw = rwTop;
  }

  // Draw far-to-near
  for (let i = sliceCount - 1; i >= 0; i--) {
    const yTop = sliceYTop[i];
    const yBot = sliceYBot[i];
    if (yBot <= yTop) continue;
    const yB = yBot + 0.8;
    const cxTop = sliceCxTop[i];
    const cxBot = sliceCxBot[i];
    const rwTop = sliceRwTop[i];
    const rwBot = sliceRwBot[i];
    const isAlt = sliceIsAlt[i] === 1;

    // Verge stripe
    ctx.fillStyle = isAlt ? theme.vergeA : theme.vergeB;
    ctx.fillRect(0, yTop, w, yB - yTop + 0.5);

    // Rumble curb
    const curbTop = rwTop * 1.12;
    const curbBot = rwBot * 1.12;
    ctx.fillStyle = isAlt ? '#ef4444' : '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(cxBot - curbBot, yB);
    ctx.lineTo(cxTop - curbTop, yTop);
    ctx.lineTo(cxTop + curbTop, yTop);
    ctx.lineTo(cxBot + curbBot, yB);
    ctx.closePath();
    ctx.fill();

    // Road ribbon
    ctx.fillStyle = isAlt ? surf.roadA : surf.roadB;
    ctx.beginPath();
    ctx.moveTo(cxBot - rwBot, yB);
    ctx.lineTo(cxTop - rwTop, yTop);
    ctx.lineTo(cxTop + rwTop, yTop);
    ctx.lineTo(cxBot + rwBot, yB);
    ctx.closePath();
    ctx.fill();

    // Center dashed lane & crisp checkered start/finish stripe (index 0 only)
    if (slicePtIdx[i] === 0 && i > 0) {
      const bandH = Math.max(2, (yBot - yTop) * 0.38);
      const cols = 8;
      const colW = (rwTop * 2) / cols;
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = c % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(cxTop - rwTop + c * colW, yTop, colW + 0.5, bandH);
      }
    } else if (isAlt) {
      const lwTop = Math.max(1.2, rwTop * 0.045);
      const lwBot = Math.max(1.5, rwBot * 0.045);
      ctx.fillStyle = surf.line;
      ctx.beginPath();
      ctx.moveTo(cxBot - lwBot, yBot);
      ctx.lineTo(cxTop - lwTop, yTop);
      ctx.lineTo(cxTop + lwTop, yTop);
      ctx.lineTo(cxBot + lwBot, yBot);
      ctx.closePath();
      ctx.fill();
    }

    // Roadside biome props every 5 slices
    if (i % 5 === 2 && i < sliceCount - 1) {
      const pScale = rwTop / Math.max(1, roadHalfBaseW);
      const propH = Math.max(8, 72 * pScale);
      const propW = Math.max(4, 18 * pScale);
      ctx.fillStyle = theme.propColor;
      ctx.fillRect(cxTop - rwTop * 1.48 - propW, yTop - propH, propW, propH);
      ctx.fillRect(cxTop + rwTop * 1.48, yTop - propH, propW, propH);
      ctx.fillStyle = theme.propAccent;
      ctx.fillRect(cxTop - rwTop * 1.48 - propW, yTop - propH, propW, Math.max(2, propH * 0.25));
      ctx.fillRect(cxTop + rwTop * 1.48, yTop - propH, propW, Math.max(2, propH * 0.25));
    }
  }

  // 3. Project and draw AI Rivals ahead of player (depth sorted far -> near, zero-GC insertion sort)
  let visibleCount = 0;
  for (let i = 0; i < rt.aiRivals.length && visibleCount < MAX_RIVALS_SCRATCH; i++) {
    const r = rt.aiRivals[i];
    const deltaM = (r.distanceOnLapM - rt.distanceOnLapM + rt.routeLengthM) % rt.routeLengthM;
    if (deltaM > 1 && deltaM < 220) {
      rivalIndices[visibleCount] = i;
      rivalDeltas[visibleCount] = deltaM;
      visibleCount++;
    }
  }
  for (let i = 1; i < visibleCount; i++) {
    const keyIdx = rivalIndices[i];
    const keyDelta = rivalDeltas[i];
    let j = i - 1;
    while (j >= 0 && rivalDeltas[j] < keyDelta) {
      rivalIndices[j + 1] = rivalIndices[j];
      rivalDeltas[j + 1] = rivalDeltas[j];
      j--;
    }
    rivalIndices[j + 1] = keyIdx;
    rivalDeltas[j + 1] = keyDelta;
  }

  for (let k = 0; k < visibleCount; k++) {
    const r = rt.aiRivals[rivalIndices[k]];
    const deltaM = rivalDeltas[k];
    const sliceRatio = Math.min(1, deltaM / 220);
    const sIdx = Math.min(sliceCount - 1, Math.max(0, Math.floor(sliceRatio * (sliceCount - 1))));
    const slRwTop = sliceRwTop[sIdx];
    const slCxTop = sliceCxTop[sIdx];
    const slYTop = sliceYTop[sIdx];
    const rScale = Math.max(0.24, (slRwTop / Math.max(1, roadHalfBaseW)) * 1.05);
    const rLatNorm = r.lateralOffsetM / Math.max(1, rt.roadWidthM * 0.5);
    const rx = slCxTop + rLatNorm * slRwTop * 0.72;
    const ry = slYTop;
    drawVehicleSilhouette(ctx, rx, ry, rScale, r.vehicleClass, r.colorHex, '#f8fafc', 'solid', 0, false, false);
    if (rScale > 0.34) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(rx - 22, ry - 48 * rScale - 16, 44, 13);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.name, rx, ry - 48 * rScale - 6);
    }
  }

  // 4. Player Vehicle or Cockpit/Hood overlay
  const loadout = world.racingLoadout;
  const paint = RACING_PAINTS.find((p) => p.id === loadout?.paintId) ?? RACING_PAINTS[0];
  const livery = RACING_LIVERIES.find((l) => l.id === loadout?.liveryId) ?? RACING_LIVERIES[1];

  if (rt.camera === 'chase' || rt.camera === 'replay') {
    const pScale = rt.camera === 'replay' ? 0.92 : 1.05;
    const px = w * 0.5 + (rt.camera === 'replay' ? FastTrig.sin(rt.elapsedSec * 0.9) * 18 : 0);
    const py = rt.camera === 'replay' ? h * 0.73 : h * 0.79;
    const lean = Math.max(-0.22, Math.min(0.22, rt.vehicle.lateralSpeedMps * 0.025));
    drawVehicleSilhouette(
      ctx,
      px,
      py,
      pScale,
      rt.vehicleClass,
      paint.primaryHex,
      paint.accentHex,
      livery.pattern,
      lean,
      rt.boosting,
      rt.vehicle.speedMps > 2 && rt.offTrack
    );
  } else {
    drawCockpitOrHoodOverlay(ctx, w, h, rt, paint.primaryHex, paint.accentHex);
  }

  // 5. Speed lines & weather
  if (Math.abs(rt.vehicle.speedMps) > 45 || rt.boosting) {
    ctx.strokeStyle = rt.boosting ? 'rgba(56, 189, 248, 0.55)' : 'rgba(248, 250, 252, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const sx = w * 0.5 + side * (w * 0.28 + ((i * 23) % Math.max(40, w * 0.18)));
      const sy = horizonY + ((i * 41 + Math.floor(rt.elapsedSec * 320)) % Math.max(40, h - horizonY));
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + side * 24, sy + 28);
    }
    ctx.stroke();
  }

  if (weather === 'Hujan') {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 18; i++) {
      const rx = (i * 59 + Math.floor(world.time * 240)) % Math.max(1, w);
      const ry = (i * 43 + Math.floor(world.time * 420)) % Math.max(1, h);
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 14);
    }
    ctx.stroke();
  } else if (weather === 'Salju') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    for (let i = 0; i < 18; i++) {
      const rx = (i * 61 + Math.floor(world.time * 40)) % Math.max(1, w);
      const ry = (i * 37 + Math.floor(world.time * 85)) % Math.max(1, h);
      ctx.beginPath();
      ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (rt.offTrack) {
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }

  // 6. Circuit minimap + explicit renderer fallback badge
  drawCircuitMinimap(ctx, w, h, rt);

  ctx.fillStyle = 'rgba(7, 13, 25, 0.72)';
  ctx.fillRect(10, horizonY - 22, 184, 18);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Canvas 2D Hybrid · ${rt.camera.toUpperCase()}`, 16, horizonY - 9);

  if (style.id === 'retro') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let lineY = 0; lineY < h; lineY += 4) {
      ctx.fillRect(0, lineY, w, 1);
    }
  }
}
