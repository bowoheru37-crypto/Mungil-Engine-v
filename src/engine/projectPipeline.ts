import { BytecodeVm } from './bytecodeVm';
import {
  AiPlayMode,
  ArtStyleId,
  DeviceTierId,
  EnginePatternId,
  PhysicsMode,
  RenderMode,
  WeatherKind
} from './types';

export interface GameProjectSpecSnapshot {
  id: string;
  revision: number;
  label: string;
  timestamp: string;
  checksum: string;
  gameName: string;
  activeGenreId: string;
  enginePattern: EnginePatternId;
  renderMode: RenderMode;
  physicsMode: PhysicsMode;
  styleId: ArtStyleId;
  weather: WeatherKind;
  aiMode: AiPlayMode;
  requestedTier: DeviceTierId;
  speedMul: number;
  gravityMul: number;
  customBytecodeSrc: string;
  practiceMode: boolean;
  physicsDebug: boolean;
}

export interface ProjectDiffEntry {
  field: string;
  from: string;
  to: string;
}

export interface ValidationOutcome {
  valid: boolean;
  errors: string[];
  sanitized: Omit<GameProjectSpecSnapshot, 'id' | 'revision' | 'label' | 'timestamp' | 'checksum'>;
}

const VALID_PATTERNS: EnginePatternId[] = [
  'godot', 'unity', 'unreal', 'rpgmaker', 'mugen', 'renpy', 'love2d', 'cocos'
];
const VALID_RENDER_MODES: RenderMode[] = ['2D', '2.5D', '3D-Stack'];
const VALID_PHYSICS_MODES: PhysicsMode[] = ['Arcade', 'Realistic', 'Zero-G'];
const VALID_STYLES: ArtStyleId[] = [
  'pixel', 'anime', 'cartoon', 'minimal', 'retro', 'cyberpunk',
  'lowpoly', 'watercolor', 'chibi', 'isometric', 'silhouette', 'voxel'
];
const VALID_WEATHER: WeatherKind[] = ['Cerah', 'Hujan', 'Salju'];
const VALID_AI: AiPlayMode[] = ['off', 'coop', 'autopilot'];
const VALID_TIERS: DeviceTierId[] = ['auto', 'eco', 'mid', 'hd'];

export function sanitizeTitleText(raw: string, fallback = 'Mungil Quest'): string {
  const cleaned = String(raw || '')
    .replace(/[<>"'`]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
  return cleaned || fallback;
}

export function validateGameProjectSpec(
  input: Partial<Omit<GameProjectSpecSnapshot, 'id' | 'revision' | 'label' | 'timestamp' | 'checksum'>>
): ValidationOutcome {
  const errors: string[] = [];

  const rawTitle = typeof input.gameName === 'string' ? input.gameName : '';
  if (/<script/i.test(rawTitle) || /javascript:/i.test(rawTitle)) {
    errors.push('Unsafe script marker removed from title');
  }

  const speedRaw = Number(input.speedMul ?? 1);
  if (!Number.isFinite(speedRaw)) errors.push('Non-finite speedMul clamped');
  const speedMul = Math.min(2.0, Math.max(0.4, Number.isFinite(speedRaw) ? Number(speedRaw.toFixed(2)) : 1));

  const gravityRaw = Number(input.gravityMul ?? 1);
  if (!Number.isFinite(gravityRaw)) errors.push('Non-finite gravityMul clamped');
  const gravityMul = Math.min(2.0, Math.max(0.1, Number.isFinite(gravityRaw) ? Number(gravityRaw.toFixed(2)) : 1));

  const enginePattern: EnginePatternId = VALID_PATTERNS.includes(input.enginePattern as EnginePatternId)
    ? (input.enginePattern as EnginePatternId)
    : 'godot';
  const renderMode: RenderMode = VALID_RENDER_MODES.includes(input.renderMode as RenderMode)
    ? (input.renderMode as RenderMode)
    : '2.5D';
  const physicsMode: PhysicsMode = VALID_PHYSICS_MODES.includes(input.physicsMode as PhysicsMode)
    ? (input.physicsMode as PhysicsMode)
    : 'Arcade';
  const styleId: ArtStyleId = VALID_STYLES.includes(input.styleId as ArtStyleId)
    ? (input.styleId as ArtStyleId)
    : 'pixel';
  const weather: WeatherKind = VALID_WEATHER.includes(input.weather as WeatherKind)
    ? (input.weather as WeatherKind)
    : 'Cerah';
  const aiMode: AiPlayMode = VALID_AI.includes(input.aiMode as AiPlayMode)
    ? (input.aiMode as AiPlayMode)
    : 'off';
  const requestedTier: DeviceTierId = VALID_TIERS.includes(input.requestedTier as DeviceTierId)
    ? (input.requestedTier as DeviceTierId)
    : 'auto';

  const activeGenreId = typeof input.activeGenreId === 'string' && /^[a-z0-9_]{2,32}$/.test(input.activeGenreId)
    ? input.activeGenreId
    : 'platformer';

  const rawCode = typeof input.customBytecodeSrc === 'string' ? input.customBytecodeSrc.slice(0, 2048) : 'SET 10\nEND';
  const compiled = BytecodeVm.compileBytecode(rawCode);
  if (compiled.errors.length > 0) {
    errors.push(`Bytecode warning: ${compiled.errors[0]}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      gameName: sanitizeTitleText(rawTitle),
      activeGenreId,
      enginePattern,
      renderMode,
      physicsMode,
      styleId,
      weather,
      aiMode,
      requestedTier,
      speedMul,
      gravityMul,
      customBytecodeSrc: rawCode,
      practiceMode: Boolean(input.practiceMode),
      physicsDebug: Boolean(input.physicsDebug)
    }
  };
}

export function computeProjectDiff(
  prev: Omit<GameProjectSpecSnapshot, 'id' | 'revision' | 'label' | 'timestamp' | 'checksum'>,
  next: Omit<GameProjectSpecSnapshot, 'id' | 'revision' | 'label' | 'timestamp' | 'checksum'>
): ProjectDiffEntry[] {
  const diffs: ProjectDiffEntry[] = [];
  const trackKeys: (keyof typeof prev)[] = [
    'gameName',
    'enginePattern',
    'activeGenreId',
    'renderMode',
    'physicsMode',
    'styleId',
    'weather',
    'aiMode',
    'requestedTier',
    'speedMul',
    'gravityMul',
    'practiceMode',
    'physicsDebug'
  ];
  for (const key of trackKeys) {
    if (String(prev[key]) !== String(next[key])) {
      diffs.push({
        field: key,
        from: String(prev[key]),
        to: String(next[key])
      });
    }
  }
  return diffs;
}

export class SnapshotRollbackStack {
  readonly maxEntries: number;
  private stack: GameProjectSpecSnapshot[] = [];

  constructor(maxEntries = 16) {
    this.maxEntries = Math.max(2, maxEntries);
  }

  pushSnapshot(
    revision: number,
    label: string,
    state: Omit<GameProjectSpecSnapshot, 'id' | 'revision' | 'label' | 'timestamp' | 'checksum'>
  ): GameProjectSpecSnapshot {
    const validated = validateGameProjectSpec(state).sanitized;
    const checksum = BytecodeVm.computeChecksum(
      `${revision}|${validated.gameName}|${validated.enginePattern}|${validated.activeGenreId}|${validated.styleId}|${validated.renderMode}|${validated.speedMul}`
    );
    const snap: GameProjectSpecSnapshot = {
      ...validated,
      id: `snap_${revision}_${Date.now().toString(36)}`,
      revision,
      label: sanitizeTitleText(label, `Rev.${revision}`),
      timestamp: new Date().toISOString(),
      checksum
    };
    this.stack.unshift(snap);
    if (this.stack.length > this.maxEntries) {
      this.stack.length = this.maxEntries;
    }
    return snap;
  }

  popLatest(): GameProjectSpecSnapshot | null {
    return this.stack.shift() ?? null;
  }

  peekLatest(): GameProjectSpecSnapshot | null {
    return this.stack[0] ?? null;
  }

  rollbackTo(id: string): GameProjectSpecSnapshot | null {
    const idx = this.stack.findIndex((s) => s.id === id);
    if (idx < 0) return null;
    const target = this.stack[idx];
    this.stack = this.stack.slice(idx + 1);
    return target;
  }

  list(): GameProjectSpecSnapshot[] {
    return [...this.stack];
  }

  size(): number {
    return this.stack.length;
  }

  clear(): void {
    this.stack = [];
  }
}

// ============================================================================
// MUNGIL Engine v4 — Fail-Closed Pipeline Validator, QA Budget & Snapshots
// ============================================================================

export interface V4ProjectSpecInput {
  gameName: string;
  activeGenreId: string;
  renderMode: RenderMode;
  physicsMode: PhysicsMode;
  styleId: ArtStyleId;
  weather: WeatherKind;
  cameraPreset: 'iso_fixed' | 'follow_3_4' | 'fps_raycast';
  speed: number; // 1..15
  gravity: number; // 0.2..2
  hp: number; // 1..999
  damage: number; // 0..100
  mapCells: number[]; // 12x8 = 96
  entitiesCount: number;
  particlesCount: number;
  rawBytes?: number;
  jsonDepth?: number;
  editorConfig?: unknown;
}

export interface V4GenerationPlanStep {
  step: number;
  id: string;
  label: string;
  status: 'ok' | 'blocked';
  detail: string;
}

export interface V4QaBudgetReport {
  entities: number;
  maxEntities: 60;
  particles: number;
  maxParticles: 80;
  sizeKb: number;
  maxSizeKb: 512;
  withinBudget: boolean;
  issues: string[];
}

export interface V4PipelineValidationResult {
  passed: boolean;
  errors: string[];
  qaBudget: V4QaBudgetReport;
  planSteps: V4GenerationPlanStep[];
  estimatedBytes: number;
}

export const V4_ALLOWED_GENRES: ReadonlySet<string> = new Set([
  'platformer', 'rpg', 'shooter', 'racing', 'puzzle', 'roguelike',
  'rhythm', 'tower_defense', 'survival', 'fighting', 'brawler',
  'metroidvania', 'simulation', 'idle', 'visual_novel', 'ai_arena', 'pong'
]);

const V4_ALLOWED_CAMERAS = new Set(['iso_fixed', 'follow_3_4', 'fps_raycast']);
const V4_DANGEROUS_TEXT = /(<script|<\/script|javascript:|vbscript:|onerror=|onload=|eval\s*\(|Function\s*\(|__proto__|<iframe)/i;

export function measureJsonDepth(value: unknown, current = 0): number {
  if (current > 12) return current;
  if (value === null || typeof value !== 'object') return current;
  if (Array.isArray(value)) {
    let maxChild = current + 1;
    for (let i = 0; i < value.length; i++) {
      maxChild = Math.max(maxChild, measureJsonDepth(value[i], current + 1));
    }
    return maxChild;
  }
  let maxChild = current + 1;
  for (const key of Object.keys(value as Record<string, unknown>)) {
    maxChild = Math.max(maxChild, measureJsonDepth((value as Record<string, unknown>)[key], current + 1));
  }
  return maxChild;
}

export function validateV4ProjectPipeline(spec: V4ProjectSpecInput): V4PipelineValidationResult {
  const errors: string[] = [];

  if (typeof spec.gameName !== 'string' || spec.gameName.trim().length < 2 || spec.gameName.trim().length > 64) {
    errors.push('Nama game harus 2–64 karakter.');
  } else if (V4_DANGEROUS_TEXT.test(spec.gameName)) {
    errors.push('Nama game mengandung pola skrip/XSS terlarang.');
  }

  if (!V4_ALLOWED_GENRES.has(spec.activeGenreId)) {
    errors.push(`Genre "${String(spec.activeGenreId)}" tidak ada di daftar genre valid.`);
  }
  if (!VALID_RENDER_MODES.includes(spec.renderMode)) {
    errors.push(`Mode render "${String(spec.renderMode)}" tidak valid.`);
  }
  if (!VALID_PHYSICS_MODES.includes(spec.physicsMode)) {
    errors.push(`Mode fisika "${String(spec.physicsMode)}" tidak valid.`);
  }
  if (!V4_ALLOWED_CAMERAS.has(spec.cameraPreset)) {
    errors.push(`Kamera "${String(spec.cameraPreset)}" tidak valid.`);
  }

  if (!Number.isFinite(spec.speed) || spec.speed < 1 || spec.speed > 15) {
    errors.push(`Kecepatan (${spec.speed}) di luar batas aman 1–15.`);
  }
  if (!Number.isFinite(spec.gravity) || spec.gravity < 0.2 || spec.gravity > 2) {
    errors.push(`Gravitasi (${spec.gravity}) di luar batas aman 0.2–2.`);
  }
  if (!Number.isFinite(spec.hp) || spec.hp < 1 || spec.hp > 999) {
    errors.push(`HP (${spec.hp}) di luar batas aman 1–999.`);
  }
  if (!Number.isFinite(spec.damage) || spec.damage < 0 || spec.damage > 100) {
    errors.push(`Damage (${spec.damage}) di luar batas aman 0–100.`);
  }

  if (!Array.isArray(spec.mapCells) || spec.mapCells.length !== 96) {
    errors.push(`Ukuran map harus 12×8 (96 sel), terbaca ${Array.isArray(spec.mapCells) ? spec.mapCells.length : 0}.`);
  } else if (spec.mapCells.some((c) => !Number.isInteger(c) || c < 0 || c > 4)) {
    errors.push('Tile map mengandung indeks tidak valid (harus 0–4).');
  }

  const computedBytes =
    typeof spec.rawBytes === 'number' && Number.isFinite(spec.rawBytes)
      ? spec.rawBytes
      : new TextEncoder().encode(JSON.stringify({
          gameName: spec.gameName,
          activeGenreId: spec.activeGenreId,
          renderMode: spec.renderMode,
          physicsMode: spec.physicsMode,
          cameraPreset: spec.cameraPreset,
          speed: spec.speed,
          gravity: spec.gravity,
          hp: spec.hp,
          damage: spec.damage,
          mapCells: spec.mapCells
        })).length;

  const computedDepth = typeof spec.jsonDepth === 'number' ? spec.jsonDepth : 3;
  if (computedDepth > 5) {
    errors.push(`Kedalaman JSON (${computedDepth}) melebihi batas maksimal 5.`);
  }

  const sizeKb = Number((computedBytes / 1024).toFixed(2));
  const entities = Math.max(0, Math.round(Number.isFinite(spec.entitiesCount) ? spec.entitiesCount : 0));
  const particles = Math.max(0, Math.round(Number.isFinite(spec.particlesCount) ? spec.particlesCount : 0));

  const qaIssues: string[] = [];
  if (entities > 60) qaIssues.push(`Entitas ${entities} > batas max 60`);
  if (particles > 80) qaIssues.push(`Partikel ${particles} > batas max 80`);
  if (sizeKb > 512) qaIssues.push(`Ukuran project ${sizeKb} KB > batas max 512 KB`);

  const qaBudget: V4QaBudgetReport = {
    entities,
    maxEntities: 60,
    particles,
    maxParticles: 80,
    sizeKb,
    maxSizeKb: 512,
    withinBudget: qaIssues.length === 0,
    issues: qaIssues
  };

  if (!qaBudget.withinBudget) {
    errors.push(...qaIssues);
  }

  const passed = errors.length === 0;
  const planSteps: V4GenerationPlanStep[] = [
    { step: 1, id: 'prompt', label: 'Prompt', status: 'ok', detail: sanitizeTitleText(spec.gameName, 'Mungil Quest') },
    {
      step: 2,
      id: 'spec',
      label: 'GameProjectSpec Tervalidasi',
      status: passed ? 'ok' : 'blocked',
      detail: passed ? 'Lolos fail-closed bounds' : `${errors.length} error terdeteksi`
    },
    {
      step: 3,
      id: 'plan',
      label: 'GenerationPlan',
      status: passed ? 'ok' : 'blocked',
      detail: `${spec.activeGenreId.toUpperCase()} · ${spec.renderMode} · ${spec.cameraPreset}`
    },
    {
      step: 4,
      id: 'preview',
      label: 'Preview Sandbox',
      status: passed ? 'ok' : 'blocked',
      detail: `Map 12×8 (${Array.isArray(spec.mapCells) ? spec.mapCells.length : 0} sel)`
    },
    {
      step: 5,
      id: 'qa',
      label: 'QA Budget',
      status: qaBudget.withinBudget ? 'ok' : 'blocked',
      detail: `Entitas ${entities}/60 · Partikel ${particles}/80 · ${sizeKb}/512 KB`
    },
    {
      step: 6,
      id: 'snapshot',
      label: 'Snapshot',
      status: passed ? 'ok' : 'blocked',
      detail: passed ? 'Siap rekam immutable' : 'Tunggu lolos validasi'
    },
    {
      step: 7,
      id: 'export',
      label: 'Export',
      status: passed ? 'ok' : 'blocked',
      detail: passed ? 'HTML5 / JSON / WebM siap' : 'Diblokir fail-closed'
    }
  ];

  return {
    passed,
    errors,
    qaBudget,
    planSteps,
    estimatedBytes: computedBytes
  };
}

export function autoFixV4ProjectSpec(spec: V4ProjectSpecInput): V4ProjectSpecInput {
  const fixedCells = new Array<number>(96).fill(0);
  if (Array.isArray(spec.mapCells)) {
    for (let i = 0; i < 96; i++) {
      const val = Number(spec.mapCells[i] ?? (i >= 84 ? 1 : 0));
      fixedCells[i] = Number.isFinite(val) ? Math.min(4, Math.max(0, Math.round(val))) : 0;
    }
  } else {
    for (let i = 84; i < 96; i++) fixedCells[i] = 1;
  }

  return {
    gameName: sanitizeTitleText(spec.gameName, 'Mungil Quest').padEnd(2, ' '),
    activeGenreId: V4_ALLOWED_GENRES.has(spec.activeGenreId) ? spec.activeGenreId : 'platformer',
    renderMode: VALID_RENDER_MODES.includes(spec.renderMode) ? spec.renderMode : '2.5D',
    physicsMode: VALID_PHYSICS_MODES.includes(spec.physicsMode) ? spec.physicsMode : 'Arcade',
    styleId: VALID_STYLES.includes(spec.styleId) ? spec.styleId : 'pixel',
    weather: VALID_WEATHER.includes(spec.weather) ? spec.weather : 'Cerah',
    cameraPreset: V4_ALLOWED_CAMERAS.has(spec.cameraPreset) ? spec.cameraPreset : 'follow_3_4',
    speed: Number.isFinite(spec.speed) ? Math.min(15, Math.max(1, Number(spec.speed.toFixed(1)))) : 5,
    gravity: Number.isFinite(spec.gravity) ? Math.min(2, Math.max(0.2, Number(spec.gravity.toFixed(2)))) : 1,
    hp: Number.isFinite(spec.hp) ? Math.min(999, Math.max(1, Math.round(spec.hp))) : 100,
    damage: Number.isFinite(spec.damage) ? Math.min(100, Math.max(0, Math.round(spec.damage))) : 22,
    mapCells: fixedCells,
    entitiesCount: Number.isFinite(spec.entitiesCount) ? Math.min(60, Math.max(1, Math.round(spec.entitiesCount))) : 12,
    particlesCount: Number.isFinite(spec.particlesCount) ? Math.min(80, Math.max(0, Math.round(spec.particlesCount))) : 45,
    rawBytes: typeof spec.rawBytes === 'number' ? Math.min(512 * 1024, Math.max(256, spec.rawBytes)) : undefined,
    jsonDepth: 3,
    editorConfig: spec.editorConfig
  };
}

export interface ImmutableV4Snapshot<T> {
  id: string;
  revision: number;
  action: string;
  label: string;
  timestamp: string;
  byteSize: number;
  checksum: string;
  payload: T;
}

function deepCloneImmutable<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export class ImmutableSnapshotHistory<T> {
  readonly maxSnapshots: number;
  readonly maxTotalBytes: number;
  private entries: ImmutableV4Snapshot<T>[] = [];
  private cursor = -1;
  private seq = 1;

  constructor(maxSnapshots = 20, maxTotalKb = 800) {
    this.maxSnapshots = Math.max(1, maxSnapshots);
    this.maxTotalBytes = Math.max(1024, maxTotalKb * 1024);
  }

  private enforceCaps(): void {
    while (this.entries.length > this.maxSnapshots && this.entries.length > 0) {
      this.entries.shift();
      this.cursor = Math.max(0, this.cursor - 1);
    }
    while (this.totalBytes() > this.maxTotalBytes && this.entries.length > 1) {
      this.entries.shift();
      this.cursor = Math.max(0, this.cursor - 1);
    }
  }

  commit(action: string, label: string, payload: T): ImmutableV4Snapshot<T> {
    if (this.cursor < this.entries.length - 1) {
      this.entries = this.entries.slice(0, this.cursor + 1);
    }
    const cloned = deepCloneImmutable(payload);
    const serialized = JSON.stringify(cloned);
    const byteSize = new TextEncoder().encode(serialized).length;
    const rev = this.seq++;
    const snap: ImmutableV4Snapshot<T> = {
      id: `v4snap_${rev}_${Date.now().toString(36)}`,
      revision: rev,
      action: sanitizeTitleText(action, 'Edit'),
      label: sanitizeTitleText(label, `Snapshot #${rev}`),
      timestamp: new Date().toISOString(),
      byteSize,
      checksum: BytecodeVm.computeChecksum(`${rev}|${action}|${serialized}`),
      payload: cloned
    };
    this.entries.push(snap);
    this.cursor = this.entries.length - 1;
    this.enforceCaps();
    return {
      ...snap,
      payload: deepCloneImmutable(snap.payload)
    };
  }

  canUndo(): boolean {
    return this.cursor > 0;
  }

  canRedo(): boolean {
    return this.cursor >= 0 && this.cursor < this.entries.length - 1;
  }

  undo(): ImmutableV4Snapshot<T> | null {
    if (!this.canUndo()) return null;
    this.cursor--;
    const snap = this.entries[this.cursor];
    return snap ? { ...snap, payload: deepCloneImmutable(snap.payload) } : null;
  }

  redo(): ImmutableV4Snapshot<T> | null {
    if (!this.canRedo()) return null;
    this.cursor++;
    const snap = this.entries[this.cursor];
    return snap ? { ...snap, payload: deepCloneImmutable(snap.payload) } : null;
  }

  rollbackTo(id: string): ImmutableV4Snapshot<T> | null {
    const idx = this.entries.findIndex((s) => s.id === id);
    if (idx < 0) return null;
    this.cursor = idx;
    const snap = this.entries[idx];
    return { ...snap, payload: deepCloneImmutable(snap.payload) };
  }

  clear(): void {
    this.entries = [];
    this.cursor = -1;
  }

  totalBytes(): number {
    let total = 0;
    for (let i = 0; i < this.entries.length; i++) {
      total += this.entries[i].byteSize;
    }
    return total;
  }

  totalKb(): number {
    return Number((this.totalBytes() / 1024).toFixed(1));
  }

  activeIndex(): number {
    return this.cursor;
  }

  list(): ImmutableV4Snapshot<T>[] {
    return this.entries.map((e) => ({ ...e, payload: deepCloneImmutable(e.payload) }));
  }

  size(): number {
    return this.entries.length;
  }
}
