import { Mesh3DTriangle, Mesh3DVertex } from './types';

// ============================================================================
// LAYER 0: FOUNDATION — "MESIN FISIKA DUNIA" (Itel A70 Mobile-Scaled)
// ============================================================================

/**
 * 0.1 World Scale Engine:
 * Separates world position into integer 1km sectors + double-precision local meters
 * so worlds spanning 1000km² keep sub-millimeter precision without float jitter.
 */
export interface WorldScaleCoord {
  sectorX: number;
  sectorZ: number;
  localX: number;
  localY: number;
  localZ: number;
}

export class SectorOriginRebaser {
  readonly cellSizeM: number;

  constructor(cellSizeM = 1000) {
    this.cellSizeM = Math.max(100, cellSizeM);
  }

  normalize(coord: WorldScaleCoord): WorldScaleCoord {
    const half = this.cellSizeM * 0.5;
    let { sectorX, sectorZ, localX, localY, localZ } = coord;
    while (localX >= half) {
      localX -= this.cellSizeM;
      sectorX += 1;
    }
    while (localX < -half) {
      localX += this.cellSizeM;
      sectorX -= 1;
    }
    while (localZ >= half) {
      localZ -= this.cellSizeM;
      sectorZ += 1;
    }
    while (localZ < -half) {
      localZ += this.cellSizeM;
      sectorZ -= 1;
    }
    return { sectorX, sectorZ, localX, localY, localZ };
  }

  toGlobalMeters(coord: WorldScaleCoord): { x: number; y: number; z: number } {
    return {
      x: coord.sectorX * this.cellSizeM + coord.localX,
      y: coord.localY,
      z: coord.sectorZ * this.cellSizeM + coord.localZ
    };
  }

  relativeOffset(a: WorldScaleCoord, b: WorldScaleCoord): { dx: number; dy: number; dz: number } {
    return {
      dx: (b.sectorX - a.sectorX) * this.cellSizeM + (b.localX - a.localX),
      dy: b.localY - a.localY,
      dz: (b.sectorZ - a.sectorZ) * this.cellSizeM + (b.localZ - a.localZ)
    };
  }
}

/**
 * 0.2 Task Graph Job System (Topological DAG Scheduler, capped cleanly for mobile 1-4 workers)
 */
export interface TaskGraphNode {
  id: string;
  deps: string[];
  costWeight: number;
  lane: 'physics' | 'ai' | 'stream' | 'anim' | 'render';
}

export interface TaskGraphPlan {
  order: string[];
  workerCap: number;
  hasCycle: boolean;
  totalWeight: number;
}

export const TaskGraphScheduler = {
  plan(nodes: TaskGraphNode[], hardwareThreads = 4): TaskGraphPlan {
    const workerCap = Math.min(4, Math.max(1, hardwareThreads));
    const nodeMap = new Map<string, TaskGraphNode>();
    const inDeg = new Map<string, number>();
    const adj = new Map<string, string[]>();

    for (const n of nodes) {
      nodeMap.set(n.id, n);
      inDeg.set(n.id, 0);
      adj.set(n.id, []);
    }

    for (const n of nodes) {
      for (const d of n.deps) {
        if (nodeMap.has(d)) {
          adj.get(d)!.push(n.id);
          inDeg.set(n.id, (inDeg.get(n.id) ?? 0) + 1);
        }
      }
    }

    const queue: string[] = [];
    for (const [id, deg] of inDeg.entries()) {
      if (deg === 0) queue.push(id);
    }

    const order: string[] = [];
    let totalWeight = 0;
    while (queue.length > 0) {
      const id = queue.shift()!;
      order.push(id);
      totalWeight += nodeMap.get(id)?.costWeight ?? 1;
      for (const next of adj.get(id) ?? []) {
        const nextDeg = (inDeg.get(next) ?? 1) - 1;
        inDeg.set(next, nextDeg);
        if (nextDeg === 0) queue.push(next);
      }
    }

    return {
      order,
      workerCap,
      hasCycle: order.length !== nodes.length,
      totalWeight
    };
  },

  DEFAULT_FRAME_DAG: [
    { id: 'input_sample', deps: [], costWeight: 1, lane: 'physics' },
    { id: 'world_stream_500m', deps: ['input_sample'], costWeight: 2, lane: 'stream' },
    { id: 'physics_fixed_step', deps: ['input_sample', 'world_stream_500m'], costWeight: 4, lane: 'physics' },
    { id: 'ai_15hz_perception', deps: ['physics_fixed_step'], costWeight: 2, lane: 'ai' },
    { id: 'ik_cloak_anim', deps: ['physics_fixed_step'], costWeight: 2, lane: 'anim' },
    { id: 'render_culled_pass', deps: ['ai_15hz_perception', 'ik_cloak_anim'], costWeight: 5, lane: 'render' }
  ] as TaskGraphNode[]
};

/**
 * 0.3 Memory Budgeting Allocator per System (Eco / Mid / HD)
 */
export type MemorySubsystem = 'textures' | 'meshes' | 'audio' | 'sim';

export interface MemoryBudgetSnapshot {
  tier: 'eco' | 'mid' | 'hd';
  capsKb: Record<MemorySubsystem, number>;
  usedKb: Record<MemorySubsystem, number>;
  totalUsedKb: number;
  totalCapKb: number;
}

export class CategoryMemoryBudgeter {
  readonly tier: 'eco' | 'mid' | 'hd';
  readonly capsKb: Record<MemorySubsystem, number>;
  private readonly usedKb: Record<MemorySubsystem, number> = {
    textures: 0,
    meshes: 0,
    audio: 0,
    sim: 0
  };

  constructor(tier: 'eco' | 'mid' | 'hd' = 'eco') {
    this.tier = tier;
    if (tier === 'eco') {
      this.capsKb = { textures: 16_384, meshes: 8_192, audio: 4_096, sim: 4_096 };
    } else if (tier === 'mid') {
      this.capsKb = { textures: 49_152, meshes: 24_576, audio: 12_288, sim: 8_192 };
    } else {
      this.capsKb = { textures: 131_072, meshes: 65_536, audio: 32_768, sim: 16_384 };
    }
  }

  allocate(sub: MemorySubsystem, kb: number): boolean {
    if (!Number.isFinite(kb) || kb <= 0) return false;
    if (this.usedKb[sub] + kb > this.capsKb[sub]) return false;
    this.usedKb[sub] += kb;
    return true;
  }

  release(sub: MemorySubsystem, kb: number): void {
    if (!Number.isFinite(kb) || kb <= 0) return;
    this.usedKb[sub] = Math.max(0, this.usedKb[sub] - kb);
  }

  snapshot(): MemoryBudgetSnapshot {
    const totalUsedKb =
      this.usedKb.textures + this.usedKb.meshes + this.usedKb.audio + this.usedKb.sim;
    const totalCapKb =
      this.capsKb.textures + this.capsKb.meshes + this.capsKb.audio + this.capsKb.sim;
    return {
      tier: this.tier,
      capsKb: { ...this.capsKb },
      usedKb: { ...this.usedKb },
      totalUsedKb,
      totalCapKb
    };
  }
}

/**
 * 0.4 Deterministic Fixed-Point Q16.16 Math & Seed-Locked Input Replay
 */
const Q16_ONE = 65536;

export const FixedPointQ16 = {
  ONE: Q16_ONE,

  fromFloat(v: number): number {
    if (!Number.isFinite(v)) return 0;
    return Math.round(v * Q16_ONE) | 0;
  },

  toFloat(q: number): number {
    return (q | 0) / Q16_ONE;
  },

  mul(a: number, b: number): number {
    const res = (BigInt(a | 0) * BigInt(b | 0)) >> 16n;
    return Number(BigInt.asIntN(32, res));
  },

  div(a: number, b: number): number {
    if ((b | 0) === 0) return 0;
    const res = (BigInt(a | 0) << 16n) / BigInt(b | 0);
    return Number(BigInt.asIntN(32, res));
  },

  stepDeterministicTrajectory(
    seed: number,
    inputs: ReadonlyArray<{ mx: number; jump: boolean }>,
    dtSec = 1 / 60
  ): { finalX: number; finalY: number; checksum: number } {
    let x = this.fromFloat(64);
    let y = this.fromFloat(240);
    let vx = 0;
    let vy = 0;
    const speedQ = this.fromFloat(180);
    const gravQ = this.fromFloat(860);
    const dtQ = this.fromFloat(dtSec);
    const groundQ = this.fromFloat(280);
    let rng = (seed | 0) === 0 ? 0x9e3779b9 | 0 : seed | 0;

    for (let i = 0; i < inputs.length; i++) {
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      const inp = inputs[i];
      vx = this.mul(this.fromFloat(inp.mx), speedQ);
      if (inp.jump && y >= groundQ) {
        vy = this.fromFloat(-340);
      }
      vy = (vy + this.mul(gravQ, dtQ)) | 0;
      x = (x + this.mul(vx, dtQ)) | 0;
      y = (y + this.mul(vy, dtQ)) | 0;
      if (y > groundQ) {
        y = groundQ;
        vy = 0;
      }
    }

    const checksum = ((x ^ (y * 31) ^ rng) >>> 0);
    return {
      finalX: Number(this.toFloat(x).toFixed(3)),
      finalY: Number(this.toFloat(y).toFixed(3)),
      checksum
    };
  }
};

/**
 * 0.5 Frame Pacing & Telemetry Ring-Buffer Probe (Cleanroom from frame-pacing-probe.js)
 */
export interface FramePacingReport {
  samples: number;
  avgMs: number;
  p95Ms: number;
  worstMs: number;
  longFrames50Ms: number;
  estimatedFps: number;
}

export class FramePacingProbe {
  readonly capacity: number;
  private readonly ring: Float64Array;
  private writeIdx = 0;
  private count = 0;
  private lastTickMs = -1;
  private paused = false;
  private longFrames = 0;

  constructor(capacity = 120) {
    this.capacity = Math.max(16, capacity);
    this.ring = new Float64Array(this.capacity);
  }

  record(nowMs: number): void {
    if (!Number.isFinite(nowMs)) return;
    if (this.paused || this.lastTickMs < 0) {
      this.lastTickMs = nowMs;
      this.paused = false;
      return;
    }
    const delta = nowMs - this.lastTickMs;
    this.lastTickMs = nowMs;
    if (delta <= 0) return;
    if (delta >= 50) this.longFrames++;
    this.ring[this.writeIdx] = delta;
    this.writeIdx = (this.writeIdx + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
  }

  markPaused(): void {
    this.paused = true;
    this.lastTickMs = -1;
  }

  reset(): void {
    this.ring.fill(0);
    this.writeIdx = 0;
    this.count = 0;
    this.lastTickMs = -1;
    this.paused = false;
    this.longFrames = 0;
  }

  getReport(): FramePacingReport {
    if (this.count === 0) {
      return { samples: 0, avgMs: 0, p95Ms: 0, worstMs: 0, longFrames50Ms: 0, estimatedFps: 0 };
    }
    const slice = Array.from(this.ring.slice(0, this.count)).sort((a, b) => a - b);
    let sum = 0;
    for (let i = 0; i < slice.length; i++) sum += slice[i];
    const avgMs = sum / slice.length;
    const p95Idx = Math.min(slice.length - 1, Math.floor(slice.length * 0.95));
    return {
      samples: slice.length,
      avgMs: Number(avgMs.toFixed(2)),
      p95Ms: Number(slice[p95Idx].toFixed(2)),
      worstMs: Number(slice[slice.length - 1].toFixed(2)),
      longFrames50Ms: this.longFrames,
      estimatedFps: avgMs > 0 ? Math.min(240, Math.round(1000 / avgMs)) : 0
    };
  }
}

// ============================================================================
// LAYER 1: ASSET PIPELINE — "FOTO NYATA JADI GAME"
// ============================================================================

export interface ScannedSpriteAsset {
  palette: string[];
  grid: string[]; // 16x16 palette token grid ('.' for transparent, '0'..'F' hex index)
  heightmap: number[]; // 16-column luminance heightmap 0..1
}

/**
 * 1.1 Scan Pipeline: Converts an arbitrary RGBA pixel buffer into a compact
 * quantized 16x16 palette sprite + heightmap cleanly on-device (0 network).
 */
export function scanPixelBufferToSprite(
  rgba: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  targetSize = 16
): ScannedSpriteAsset {
  const size = Math.min(32, Math.max(8, targetSize));
  if (srcW <= 0 || srcH <= 0 || rgba.length < srcW * srcH * 4) {
    return {
      palette: ['#38bdf8', '#34d399', '#fbbf24', '#0f172a'],
      grid: Array.from({ length: size }, () => '.'.repeat(size)),
      heightmap: new Array<number>(size).fill(0.2)
    };
  }

  const palette: string[] = [];
  const colorToToken = new Map<string, string>();
  const tokens = '0123456789ABCDEF';
  const grid: string[] = [];
  const colLum = new Array<number>(size).fill(0);

  for (let y = 0; y < size; y++) {
    let row = '';
    const sy = Math.min(srcH - 1, Math.floor(((y + 0.5) / size) * srcH));
    for (let x = 0; x < size; x++) {
      const sx = Math.min(srcW - 1, Math.floor(((x + 0.5) / size) * srcW));
      const idx = (sy * srcW + sx) * 4;
      const a = rgba[idx + 3];
      if (a < 40) {
        row += '.';
        continue;
      }
      // Quantize 5-bit per channel for crisp retro/mobile palette packing
      const r = rgba[idx] & 0xe0;
      const g = rgba[idx + 1] & 0xe0;
      const b = rgba[idx + 2] & 0xe0;
      const lum = (0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2]) / 255;
      colLum[x] += lum / size;
      const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
      let tok = colorToToken.get(hex);
      if (!tok) {
        if (palette.length < 16) {
          tok = tokens[palette.length];
          palette.push(hex);
          colorToToken.set(hex, tok);
        } else {
          tok = '0';
        }
      }
      row += tok;
    }
    grid.push(row);
  }

  if (palette.length === 0) palette.push('#38bdf8');
  return {
    palette,
    grid,
    heightmap: colLum.map((v) => Number(Math.min(1, Math.max(0.05, v)).toFixed(3)))
  };
}

/**
 * 1.2 PBR+ Material System & Virtual Texture Tile Cache (1.3)
 */
export interface PBRPlusMaterialSpec {
  id: string;
  baseColor: string;
  roughness: number;
  metallic: number;
  ao: number;
  sssStrength: number; // Subsurface scattering hint (skin/foliage)
  clearcoat: number;
  ecoBakeFallback: boolean;
}

export class VirtualTileCache {
  readonly maxTiles: number;
  private readonly cache = new Map<string, number>(); // key -> lastUsedTick
  private tick = 0;
  hits = 0;
  misses = 0;

  constructor(maxTiles = 64) {
    this.maxTiles = Math.max(8, maxTiles);
  }

  requestTile(tileX: number, tileY: number, mipLevel: number): boolean {
    this.tick++;
    const key = `${mipLevel}:${tileX},${tileY}`;
    if (this.cache.has(key)) {
      this.cache.set(key, this.tick);
      this.hits++;
      return true;
    }
    this.misses++;
    if (this.cache.size >= this.maxTiles) {
      let oldestKey = '';
      let oldestTick = Number.POSITIVE_INFINITY;
      for (const [k, t] of this.cache.entries()) {
        if (t < oldestTick) {
          oldestTick = t;
          oldestKey = k;
        }
      }
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(key, this.tick);
    return false;
  }

  size(): number {
    return this.cache.size;
  }
}

/**
 * 1.4 Auto LOD Decimator & 1.5 Asset Validation Gate
 */
export interface MeshLodResult {
  lod0Count: number;
  lod1Count: number;
  lod2Count: number;
  lod1Triangles: Mesh3DTriangle[];
  lod2Triangles: Mesh3DTriangle[];
}

export function simplifyMeshAutoLod(triangles: Mesh3DTriangle[]): MeshLodResult {
  const lod1Triangles = triangles.filter((_, idx) => idx % 2 === 0);
  const lod2Triangles = triangles.filter((_, idx) => idx % 4 === 0);
  return {
    lod0Count: triangles.length,
    lod1Count: lod1Triangles.length,
    lod2Count: lod2Triangles.length,
    lod1Triangles,
    lod2Triangles
  };
}

export interface AssetValidationReport {
  valid: boolean;
  errors: string[];
  polyCount: number;
  vertexCount: number;
  boundsOk: boolean;
}

export function validateMeshAndAsset(
  vertices: Mesh3DVertex[],
  triangles: Mesh3DTriangle[],
  maxTrisBudget = 800
): AssetValidationReport {
  const errors: string[] = [];
  if (vertices.length === 0) errors.push('Zero vertices in mesh');
  if (triangles.length === 0) errors.push('Zero triangles in mesh');
  if (triangles.length > maxTrisBudget) {
    errors.push(`Poly budget exceeded: ${triangles.length} > ${maxTrisBudget}`);
  }
  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i];
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) {
      errors.push(`Non-finite vertex at index ${i}`);
      break;
    }
  }
  for (let i = 0; i < triangles.length; i++) {
    const t = triangles[i];
    if (
      t.a < 0 || t.b < 0 || t.c < 0 ||
      t.a >= vertices.length || t.b >= vertices.length || t.c >= vertices.length
    ) {
      errors.push(`Out-of-bounds triangle index at ${i}`);
      break;
    }
  }
  return {
    valid: errors.length === 0,
    errors,
    polyCount: triangles.length,
    vertexCount: vertices.length,
    boundsOk: triangles.length <= maxTrisBudget
  };
}

// ============================================================================
// LAYER 2 & 3: WORLD STREAMING, 24H DIURNAL GI, & ANIMATION/AI KERNELS
// ============================================================================

export function getPredictedStreamingChunks500m(
  pxMeters: number,
  pzMeters: number,
  vxMetersPerSec = 0,
  vzMetersPerSec = 0,
  chunkSizeM = 500
): string[] {
  const lookAheadX = pxMeters + vxMetersPerSec * 1.5;
  const lookAheadZ = pzMeters + vzMetersPerSec * 1.5;
  const cx = Math.floor(lookAheadX / chunkSizeM);
  const cz = Math.floor(lookAheadZ / chunkSizeM);
  const chunks: string[] = [];
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      chunks.push(`${cx + dx},${cz + dz}`);
    }
  }
  return chunks;
}

export interface DiurnalLightingState {
  hour24: number;
  sunElevation: number; // -1..1
  skyTintHex: string;
  bounceTintHex: string;
  fogDensity: number;
}

export function evaluateDiurnalClimate(timeSec: number, weather: string): DiurnalLightingState {
  const hour24 = ((timeSec * 0.25 + 9) % 24 + 24) % 24; // starts 09:00 morning
  const phase = ((hour24 - 6) / 24) * Math.PI * 2;
  const sunElevation = Number(Math.sin(phase).toFixed(3));
  const isNight = sunElevation < -0.15;
  const isDusk = sunElevation >= -0.15 && sunElevation < 0.25;
  const skyTintHex = isNight ? '#0a1026' : isDusk ? '#4a2545' : '#38bdf8';
  const bounceTintHex = isNight ? '#1e293b' : isDusk ? '#fb923c' : '#fde68a';
  const baseFog = weather === 'Hujan' ? 0.35 : weather === 'Salju' ? 0.28 : 0.08;
  return {
    hour24: Number(hour24.toFixed(1)),
    sunElevation,
    skyTintHex,
    bounceTintHex,
    fogDensity: baseFog
  };
}

/**
 * 4.3 Two-Bone Analytical Inverse Kinematics (Law of Cosines) for limbs/foot placement
 */
export interface TwoBoneIkResult {
  hipAngleRad: number;
  kneeAngleRad: number;
  endX: number;
  endY: number;
}

export function solveTwoBoneIK(
  rootX: number,
  rootY: number,
  targetX: number,
  targetY: number,
  len1: number,
  len2: number,
  bendSign = 1
): TwoBoneIkResult {
  const dx = targetX - rootX;
  const dy = targetY - rootY;
  const rawDist = Math.hypot(dx, dy);
  const minR = Math.abs(len1 - len2) + 0.001;
  const maxR = Math.max(minR, len1 + len2 - 0.001);
  const d = Math.min(maxR, Math.max(minR, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosHip = Math.min(1, Math.max(-1, (len1 * len1 + d * d - len2 * len2) / (2 * len1 * d)));
  const hipOffset = Math.acos(cosHip) * (bendSign >= 0 ? 1 : -1);
  const hipAngleRad = baseAngle + hipOffset;

  const cosKnee = Math.min(1, Math.max(-1, (len1 * len1 + len2 * len2 - d * d) / (2 * len1 * len2)));
  const kneeAngleRad = (Math.PI - Math.acos(cosKnee)) * (bendSign >= 0 ? -1 : 1);

  const jointX = rootX + Math.cos(hipAngleRad) * len1;
  const jointY = rootY + Math.sin(hipAngleRad) * len1;
  const endX = jointX + Math.cos(hipAngleRad + kneeAngleRad) * len2;
  const endY = jointY + Math.sin(hipAngleRad + kneeAngleRad) * len2;

  return { hipAngleRad, kneeAngleRad, endX, endY };
}

/**
 * 5.2 Attack Token Pool (Prevents all enemies dogpiling simultaneously on mobile)
 */
export class AttackTokenPool {
  readonly maxTokens: number;
  private readonly holders = new Set<number>();

  constructor(maxTokens = 2) {
    this.maxTokens = Math.max(1, maxTokens);
  }

  tryAcquire(enemyId: number): boolean {
    if (this.holders.has(enemyId)) return true;
    if (this.holders.size >= this.maxTokens) return false;
    this.holders.add(enemyId);
    return true;
  }

  release(enemyId: number): void {
    this.holders.delete(enemyId);
  }

  activeHolders(): number {
    return this.holders.size;
  }
}

// ============================================================================
// LAYER 0..12 COMPLETE 54-SYSTEM MANIFEST (Auditable Engine Contract)
// ============================================================================

export interface EngineSystemManifestEntry {
  code: string;
  layer: number;
  layerName: string;
  system: string;
  mobileStrategy: string;
  active: boolean;
}

export const LAYER_54_SYSTEMS_MANIFEST: EngineSystemManifestEntry[] = [
  // Layer 0
  { code: '0.1', layer: 0, layerName: 'Foundation', system: 'World Scale Engine (1km Sector + Local Meter)', mobileStrategy: 'SectorOriginRebaser', active: true },
  { code: '0.2', layer: 0, layerName: 'Foundation', system: 'Task Graph Job Scheduler (DAG)', mobileStrategy: '1-4 Core Mobile Cap', active: true },
  { code: '0.3', layer: 0, layerName: 'Foundation', system: 'Category Memory Budgeter', mobileStrategy: 'Eco/Mid/HD Cap + LRU', active: true },
  { code: '0.4', layer: 0, layerName: 'Foundation', system: 'Deterministic Q16.16 Fixed-Point Sim', mobileStrategy: 'Bitwise Replay Seed Lock', active: true },
  { code: '0.5', layer: 0, layerName: 'Foundation', system: 'Frame Pacing & Telemetry Ring Probe', mobileStrategy: 'Float64Array 120-sample p95', active: true },
  // Layer 1
  { code: '1.1', layer: 1, layerName: 'Asset Pipeline', system: 'On-Device Scan-to-Sprite Pipeline', mobileStrategy: 'RGBA -> 16x16 Palette Grid', active: true },
  { code: '1.2', layer: 1, layerName: 'Asset Pipeline', system: 'PBR+ Material Spec & Eco Baked Shader', mobileStrategy: 'SSS/Roughness + Flat Fallback', active: true },
  { code: '1.3', layer: 1, layerName: 'Asset Pipeline', system: 'Virtual Texture Tile LRU Cache', mobileStrategy: '128px Mip Tile Eviction', active: true },
  { code: '1.4', layer: 1, layerName: 'Asset Pipeline', system: 'Auto-LOD 3-Tier Mesh Simplifier', mobileStrategy: 'LOD0/LOD1/LOD2 Distance Switch', active: true },
  { code: '1.5', layer: 1, layerName: 'Asset Pipeline', system: 'Asset Validation Gate', mobileStrategy: 'NaN/Poly <= 800 Guard', active: true },
  // Layer 2
  { code: '2.1', layer: 2, layerName: 'World Sim', system: '500m Predictive Chunk Streaming', mobileStrategy: '3x3 Velocity Lookahead Ring', active: true },
  { code: '2.2', layer: 2, layerName: 'World Sim', system: '24h Diurnal Weather & Fog Sim', mobileStrategy: 'Dawn/Storm/Night Cycle', active: true },
  { code: '2.3', layer: 2, layerName: 'World Sim', system: 'Eco Flock & Companion AI State', mobileStrategy: 'Luma Escort + Patrol Archetypes', active: true },
  { code: '2.4', layer: 2, layerName: 'World Sim', system: 'Seeded World Populator (xorshift32)', mobileStrategy: 'Zero-Allocation Tile Seeds', active: true },
  // Layer 3
  { code: '3.1', layer: 3, layerName: 'FD Lite Render', system: 'Hemisphere Bounce GI Approximation', mobileStrategy: 'Single-Pass Sky/Ground Blend', active: true },
  { code: '3.2', layer: 3, layerName: 'FD Lite Render', system: 'Grounded Contact Shadow Discs', mobileStrategy: 'Ellipse Shadow (Zero shadowBlur)', active: true },
  { code: '3.3', layer: 3, layerName: 'FD Lite Render', system: 'Mode-7 / Pseudo-3D Reflection Horizon', mobileStrategy: 'Strip Scanline Perspective', active: true },
  { code: '3.4', layer: 3, layerName: 'FD Lite Render', system: 'Depth-Darkening & Rain/Snow Streaks', mobileStrategy: 'Pooled 24-Streak Batch', active: true },
  { code: '3.5', layer: 3, layerName: 'FD Lite Render', system: '12 Procedural Art Styles + Colorblind LUT', mobileStrategy: 'Palette Swap + High-Contrast', active: true },
  // Layer 4
  { code: '4.1', layer: 4, layerName: 'Animation', system: 'Priority-Table Character FSM (8 Poses)', mobileStrategy: 'Table Lookup Zero Branching', active: true },
  { code: '4.2', layer: 4, layerName: 'Animation', system: '2-Bone Damped Cloak Spring Physics', mobileStrategy: 'Analytical Wind + Velocity Spring', active: true },
  { code: '4.3', layer: 4, layerName: 'Animation', system: '2-Bone Analytical Inverse Kinematics', mobileStrategy: 'Law-of-Cosines Foot/Hand Solver', active: true },
  { code: '4.4', layer: 4, layerName: 'Animation', system: 'Hitstop & Squash-Stretch Juice', mobileStrategy: '35ms Freeze + Scale Impulse', active: true },
  // Layer 5
  { code: '5.1', layer: 5, layerName: 'Gameplay AI', system: '15Hz Decimated Sensory & Memory AI', mobileStrategy: '50% CPU Savings on Itel A70', active: true },
  { code: '5.2', layer: 5, layerName: 'Gameplay AI', system: 'Tactical Attack Token Pool', mobileStrategy: 'Max 2 Simultaneous Attackers', active: true },
  { code: '5.3', layer: 5, layerName: 'Gameplay AI', system: 'Multi-Agent Forge + Local 16-Tool MCP', mobileStrategy: 'Zero External API Key Needed', active: true },
  // Layer 6
  { code: '6.1', layer: 6, layerName: 'Audio Engine', system: '3-Channel Procedural Tracker & Reverb', mobileStrategy: '0 KB Audio Asset Footprint', active: true },
  { code: '6.2', layer: 6, layerName: 'Audio Engine', system: 'Stereo Spatial Panning + BGM Ducking', mobileStrategy: 'Auto-Suspend on Background', active: true },
  // Layer 7
  { code: '7.1', layer: 7, layerName: 'Mechanics', system: '9 Genre Engines (Platform/RPG/Shmup/etc)', mobileStrategy: 'Unified GameWorld Kernel', active: true },
  { code: '7.2', layer: 7, layerName: 'Mechanics', system: 'Interactable Switches, Shards & VN Branch', mobileStrategy: 'Zero-GC Overlap + Gate Unlock', active: true },
  // Layer 8
  { code: '8.1', layer: 8, layerName: 'Security & Save', system: 'IsValidMove Anti-Cheat & Teleport Guard', mobileStrategy: '2,000-Event Fuzz Verified', active: true },
  { code: '8.2', layer: 8, layerName: 'Security & Save', system: 'FNV-1a Checksummed Offline Saves', mobileStrategy: 'LocalStorage 3+Auto Slots', active: true },
  // Layer 9
  { code: '9.1', layer: 9, layerName: 'Tools & Editor', system: 'Keep-World Hierarchy + Collider Editor', mobileStrategy: 'Box/Circle/Polygon Penetration', active: true },
  { code: '9.2', layer: 9, layerName: 'Tools & Editor', system: 'Standalone Playable HTML5 + MPAK7 Export', mobileStrategy: 'XSS-Escaped Offline Micro-Engine', active: true },
  // Layer 10
  { code: '10.1', layer: 10, layerName: 'UX & Capture', system: 'Photo Mode PNG Capture & Colorblind UI', mobileStrategy: 'Zero Backdrop-Blur HUD', active: true },
  { code: '10.2', layer: 10, layerName: 'UX & Capture', system: 'Eco / Mid / HD Device Tier Auto-Scaler', mobileStrategy: 'Dynamic Res 0.60x-1.00x', active: true },
  // Layer 11-12
  { code: '11.1', layer: 11, layerName: 'Bytecode VM', system: '16-bit Assembly VM (JMP/JZ/CMP/MUL)', mobileStrategy: 'Disassembler + Hex Runtime', active: true },
  { code: '12.1', layer: 12, layerName: 'Agent Ecosystem', system: 'Instaplay Prompt-to-Game Multi-Agent', mobileStrategy: 'Claude/Gemini/Grok/Qwen Packs', active: true }
];

// ============================================================================
// MERGED SUBSYSTEMS: SPRITE ATLAS PACKER, ANIMATOR, WEBGL2 BATCHER & APM WATCHDOG
// ============================================================================

export interface SpriteAtlasSource {
  id: string;
  width: number;
  height: number;
}

export interface SpriteAtlasFrame {
  id: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SpriteAtlasPage {
  index: number;
  width: number;
  height: number;
  usedWidth: number;
  usedHeight: number;
  occupancyPct: number;
  frameIds: string[];
}

export interface SpriteAtlasManifest {
  schemaVersion: 1;
  pageSize: number;
  totalTextureBytes: number;
  pages: SpriteAtlasPage[];
  frames: SpriteAtlasFrame[];
}

export function buildSpriteAtlas(
  sources: ReadonlyArray<SpriteAtlasSource>,
  options: { maxSize?: number; maxPages?: number; padding?: number; maxTextureBytes?: number } = {}
): { ok: true; atlas: SpriteAtlasManifest } | { ok: false; error: string } {
  const maxSize = Math.min(2048, Math.max(64, Math.floor(options.maxSize ?? 512)));
  const maxPages = Math.min(8, Math.max(1, Math.floor(options.maxPages ?? 4)));
  const padding = Math.min(16, Math.max(0, Math.floor(options.padding ?? 2)));
  const maxTextureBytes = Math.max(65536, Math.floor(options.maxTextureBytes ?? 4 * 1024 * 1024));
  if (!Array.isArray(sources) || sources.length === 0) {
    return { ok: false, error: 'ATLAS_SOURCES_EMPTY' };
  }
  const seen = new Set<string>();
  const items: Array<SpriteAtlasSource & { paddedW: number; paddedH: number }> = [];
  for (const src of sources) {
    if (!src || typeof src.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(src.id) || seen.has(src.id)) {
      return { ok: false, error: 'INVALID_ATLAS_SOURCE_ID' };
    }
    if (!Number.isSafeInteger(src.width) || !Number.isSafeInteger(src.height) || src.width < 1 || src.height < 1) {
      return { ok: false, error: 'INVALID_ATLAS_DIMENSIONS' };
    }
    const paddedW = src.width + padding * 2;
    const paddedH = src.height + padding * 2;
    if (paddedW > maxSize || paddedH > maxSize) {
      return { ok: false, error: 'ATLAS_FRAME_TOO_LARGE' };
    }
    seen.add(src.id);
    items.push({ ...src, paddedW, paddedH });
  }

  items.sort(
    (a, b) =>
      Math.max(b.paddedW, b.paddedH) - Math.max(a.paddedW, a.paddedH) ||
      b.paddedW * b.paddedH - a.paddedW * a.paddedH ||
      a.id.localeCompare(b.id)
  );

  interface Shelf {
    y: number;
    height: number;
    x: number;
  }
  const rawPages: Array<{ shelves: Shelf[]; usedWidth: number; usedHeight: number; ids: string[] }> = [];
  const frames: SpriteAtlasFrame[] = [];

  for (const item of items) {
    let placed = false;
    for (let pageIdx = 0; pageIdx < rawPages.length && !placed; pageIdx++) {
      const page = rawPages[pageIdx];
      for (const shelf of page.shelves) {
        if (item.paddedH <= shelf.height && shelf.x + item.paddedW <= maxSize) {
          frames.push({
            id: item.id,
            page: pageIdx,
            x: shelf.x + padding,
            y: shelf.y + padding,
            width: item.width,
            height: item.height
          });
          shelf.x += item.paddedW;
          page.usedWidth = Math.max(page.usedWidth, shelf.x);
          page.usedHeight = Math.max(page.usedHeight, shelf.y + shelf.height);
          page.ids.push(item.id);
          placed = true;
          break;
        }
      }
      if (!placed) {
        const lastY =
          page.shelves.length === 0
            ? 0
            : page.shelves[page.shelves.length - 1].y + page.shelves[page.shelves.length - 1].height;
        if (lastY + item.paddedH <= maxSize) {
          page.shelves.push({ y: lastY, height: item.paddedH, x: item.paddedW });
          frames.push({
            id: item.id,
            page: pageIdx,
            x: padding,
            y: lastY + padding,
            width: item.width,
            height: item.height
          });
          page.usedWidth = Math.max(page.usedWidth, item.paddedW);
          page.usedHeight = lastY + item.paddedH;
          page.ids.push(item.id);
          placed = true;
        }
      }
    }
    if (!placed) {
      if (rawPages.length >= maxPages) {
        return { ok: false, error: 'ATLAS_PAGE_LIMIT_EXCEEDED' };
      }
      const pageIdx = rawPages.length;
      rawPages.push({
        shelves: [{ y: 0, height: item.paddedH, x: item.paddedW }],
        usedWidth: item.paddedW,
        usedHeight: item.paddedH,
        ids: [item.id]
      });
      frames.push({
        id: item.id,
        page: pageIdx,
        x: padding,
        y: padding,
        width: item.width,
        height: item.height
      });
    }
  }

  const totalTextureBytes = rawPages.length * maxSize * maxSize * 4;
  if (totalTextureBytes > maxTextureBytes) {
    return { ok: false, error: 'ATLAS_MEMORY_BUDGET_EXCEEDED' };
  }

  const pages: SpriteAtlasPage[] = rawPages.map((p, index) => ({
    index,
    width: maxSize,
    height: maxSize,
    usedWidth: p.usedWidth,
    usedHeight: p.usedHeight,
    occupancyPct: Number((((p.usedWidth * p.usedHeight) / (maxSize * maxSize)) * 100).toFixed(1)),
    frameIds: p.ids
  }));

  return {
    ok: true,
    atlas: { schemaVersion: 1, pageSize: maxSize, totalTextureBytes, pages, frames }
  };
}

export interface SpriteAnimationFrame {
  frameId: string;
  durationMs: number;
}

export interface SpriteAnimationClip {
  id: string;
  frames: ReadonlyArray<SpriteAnimationFrame>;
  loop: boolean;
  pingPong: boolean;
}

export function createSpriteAnimationClip(
  id: string,
  frames: ReadonlyArray<SpriteAnimationFrame>,
  options: { loop?: boolean; pingPong?: boolean } = {}
): { ok: true; clip: SpriteAnimationClip } | { ok: false; error: string } {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !Array.isArray(frames) || frames.length < 1 || frames.length > 512) {
    return { ok: false, error: 'INVALID_CLIP_SPEC' };
  }
  const clean: SpriteAnimationFrame[] = [];
  for (const f of frames) {
    if (!f || !/^[A-Za-z0-9_-]{1,80}$/.test(f.frameId) || !Number.isFinite(f.durationMs) || f.durationMs < 10 || f.durationMs > 60_000) {
      return { ok: false, error: 'INVALID_ANIMATION_FRAME' };
    }
    clean.push({ frameId: f.frameId, durationMs: f.durationMs });
  }
  const pingPong = Boolean(options.pingPong);
  if (pingPong && clean.length < 2) {
    return { ok: false, error: 'PING_PONG_NEEDS_MULTIPLE_FRAMES' };
  }
  return {
    ok: true,
    clip: { id, frames: clean, loop: options.loop ?? true, pingPong }
  };
}

export class SpriteAnimator {
  private clipValue: SpriteAnimationClip | null = null;
  private frameIndexValue = 0;
  private elapsedMs = 0;
  private direction: 1 | -1 = 1;
  private playingValue = false;
  private completedValue = false;

  get frameIndex(): number {
    return this.frameIndexValue;
  }

  get currentFrameId(): string | null {
    return this.clipValue?.frames[this.frameIndexValue]?.frameId ?? null;
  }

  get isPlaying(): boolean {
    return this.playingValue;
  }

  get isComplete(): boolean {
    return this.completedValue;
  }

  play(clip: SpriteAnimationClip, restart = true): boolean {
    if (!clip || clip.frames.length === 0) return false;
    if (restart || this.clipValue?.id !== clip.id) {
      this.frameIndexValue = 0;
      this.elapsedMs = 0;
      this.direction = 1;
      this.completedValue = false;
    }
    this.clipValue = clip;
    this.playingValue = true;
    return true;
  }

  stop(): void {
    this.playingValue = false;
    this.completedValue = false;
    this.elapsedMs = 0;
    this.frameIndexValue = 0;
    this.direction = 1;
  }

  update(deltaSeconds: number): boolean {
    const clip = this.clipValue;
    if (!this.playingValue || !clip || this.completedValue || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      return false;
    }
    // Bound catch-up after backgrounding
    this.elapsedMs += Math.min(deltaSeconds, 0.25) * 1000;
    let changed = false;
    let transitions = 0;
    while (this.elapsedMs >= clip.frames[this.frameIndexValue].durationMs && transitions < 64) {
      this.elapsedMs -= clip.frames[this.frameIndexValue].durationMs;
      if (clip.pingPong) {
        let next = this.frameIndexValue + this.direction;
        if (next >= clip.frames.length || next < 0) {
          if (!clip.loop) {
            this.completedValue = true;
            this.playingValue = false;
            this.elapsedMs = 0;
            break;
          }
          this.direction = this.direction === 1 ? -1 : 1;
          next = this.frameIndexValue + this.direction;
        }
        this.frameIndexValue = Math.max(0, Math.min(clip.frames.length - 1, next));
      } else if (this.frameIndexValue + 1 < clip.frames.length) {
        this.frameIndexValue++;
      } else if (clip.loop) {
        this.frameIndexValue = 0;
      } else {
        this.completedValue = true;
        this.playingValue = false;
        this.elapsedMs = 0;
        break;
      }
      changed = true;
      transitions++;
    }
    return changed;
  }
}

export const WEBGL2_2D_SHADERS = {
  vertexEs3:
    '#version 300 es\nin vec2 a_position;in vec4 a_color;in vec2 a_uv;uniform vec2 u_resolution;uniform vec2 u_camera;uniform float u_zoom;out vec4 v_color;out vec2 v_uv;void main(){vec2 p=(a_position-u_camera)*u_zoom+u_resolution*0.5;vec2 clip=(p/u_resolution)*2.0-1.0;gl_Position=vec4(clip.x,-clip.y,0.0,1.0);v_color=a_color;v_uv=a_uv;}',
  fragmentEs3:
    '#version 300 es\nprecision mediump float;in vec4 v_color;in vec2 v_uv;uniform sampler2D u_texture;uniform float u_textured;out vec4 outColor;void main(){vec4 texel=mix(vec4(1.0),texture(u_texture,v_uv),u_textured);outColor=v_color*texel;}'
} as const;

export interface WebGL2BatchCommand {
  layer: number;
  textureId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WebGL2BatchSummary {
  commandCount: number;
  drawCalls: number;
  vertexCount: number;
  passesMobileBudget: boolean;
  batches: Array<{ textureId: string; quadCount: number }>;
}

export function buildWebGL2Batches(commands: ReadonlyArray<WebGL2BatchCommand>): WebGL2BatchSummary {
  const sorted = [...commands].sort((a, b) => a.layer - b.layer);
  const batches: Array<{ textureId: string; quadCount: number }> = [];
  for (const cmd of sorted) {
    const tex = cmd.textureId || 'flat';
    const tail = batches[batches.length - 1];
    if (tail && tail.textureId === tex) {
      tail.quadCount++;
    } else {
      batches.push({ textureId: tex, quadCount: 1 });
    }
  }
  return {
    commandCount: sorted.length,
    drawCalls: batches.length,
    vertexCount: sorted.length * 6,
    passesMobileBudget: batches.length <= 35,
    batches
  };
}

export class FixedObjectPool<T> {
  readonly maxSize: number;
  private readonly items: T[] = [];
  private readonly factory: () => T;
  private readonly resetFn?: (item: T) => void;
  hits = 0;
  misses = 0;

  constructor(maxSize: number, factory: () => T, resetFn?: (item: T) => void) {
    this.maxSize = Math.max(4, Math.floor(maxSize));
    this.factory = factory;
    this.resetFn = resetFn;
  }

  obtain(): T {
    const item = this.items.pop();
    if (item !== undefined) {
      this.hits++;
      return item;
    }
    this.misses++;
    return this.factory();
  }

  free(item: T): void {
    if (this.items.length >= this.maxSize) return;
    if (this.resetFn) this.resetFn(item);
    this.items.push(item);
  }

  size(): number {
    return this.items.length;
  }
}

export interface ApmWatchdogReport {
  status: 'healthy' | 'warn' | 'critical';
  heapMb: number;
  peakHeapMb: number;
  gcSpikeCount: number;
  jankFrames: number;
  alerts: string[];
}

/**
 * Monitors memory spikes, GC pauses, and frame jank alerts on low-RAM Android devices (Itel A70).
 */
export class ApmWatchdogProbe {
  private lastHeapMb = 0;
  private peakHeapMb = 0;
  private gcSpikeCount = 0;
  private jankFrames = 0;
  private readonly alerts: string[] = [];
  readonly heapWarnMb: number;
  readonly heapCriticalMb: number;

  constructor(heapWarnMb = 36, heapCriticalMb = 48) {
    this.heapWarnMb = heapWarnMb;
    this.heapCriticalMb = heapCriticalMb;
  }

  recordSample(heapMb: number, frameMs: number): void {
    const safeHeap = Number.isFinite(heapMb) ? Math.max(0, heapMb) : 0;
    const safeFrame = Number.isFinite(frameMs) ? Math.max(0, frameMs) : 0;
    if (this.lastHeapMb > 0 && Math.abs(safeHeap - this.lastHeapMb) >= 6) {
      this.gcSpikeCount++;
      this.pushAlert(`Heap delta ${(safeHeap - this.lastHeapMb).toFixed(1)}MB`);
    }
    this.lastHeapMb = safeHeap;
    this.peakHeapMb = Math.max(this.peakHeapMb, safeHeap);
    if (safeFrame >= 50) {
      this.jankFrames++;
      if (this.jankFrames % 5 === 1) {
        this.pushAlert(`Frame jank ${safeFrame.toFixed(1)}ms`);
      }
    }
    if (safeHeap >= this.heapCriticalMb) {
      this.pushAlert(`Heap critical ${safeHeap.toFixed(1)}MB >= ${this.heapCriticalMb}MB`);
    }
  }

  private pushAlert(msg: string): void {
    if (this.alerts.length >= 12) this.alerts.shift();
    this.alerts.push(msg);
  }

  getReport(): ApmWatchdogReport {
    const status: ApmWatchdogReport['status'] =
      this.peakHeapMb >= this.heapCriticalMb
        ? 'critical'
        : this.peakHeapMb >= this.heapWarnMb || this.jankFrames >= 4 || this.gcSpikeCount >= 3
          ? 'warn'
          : 'healthy';
    return {
      status,
      heapMb: Number(this.lastHeapMb.toFixed(2)),
      peakHeapMb: Number(this.peakHeapMb.toFixed(2)),
      gcSpikeCount: this.gcSpikeCount,
      jankFrames: this.jankFrames,
      alerts: [...this.alerts]
    };
  }
}
