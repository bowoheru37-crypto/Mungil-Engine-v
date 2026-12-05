import { STARTER_WIZARD_GAMES } from './aiMcpAgent';
import { BytecodeVm } from './bytecodeVm';
import {
  createDefaultUnifiedEditorConfig,
  sanitizeUnifiedEditorConfig,
  UnifiedEditorConfig
} from './editorSuite';
import {
  AnalyticsSummary,
  ArtStyleId,
  AuthProfile,
  EventRuleSpec,
  SaveSlotData,
  SaveSlotSummary,
  TouchControlConfig,
  WizardGameSpec,
  WorldSaveProgress
} from './types';

import {
  createDefaultGarageLoadout,
  createDefaultRacingCareer,
  type RacingCareerRecord,
  type RacingGarageLoadout,
  sanitizeGarageLoadout,
  sanitizeRacingCareer
} from './racingGarage';

const KEY_SAVE_PREFIX = 'mungil_v7_save_';
const KEY_TOUCH = 'mungil_v7_touch';
const KEY_EDITOR_CONFIG = 'mungil_v7_editor_config';
const KEY_ANALYTICS = 'mungil_v7_analytics';
const KEY_AUTH = 'mungil_v7_auth';
const KEY_PIXEL_GRID = 'mungil_v7_pixel_grid';
const KEY_TILEMAP = 'mungil_v7_tilemap';
const KEY_EVENT_RULES = 'mungil_v7_event_rules';
const KEY_WIZARD_GAMES = 'mungil_v7_wizard_games';
const KEY_RACING_GARAGE = 'mungil_v7_racing_garage';
const KEY_RACING_CAREER = 'mungil_v7_racing_career';

export interface ParsedSaveResult {
  data: SaveSlotData;
  migrated: boolean;
  checksumValid: boolean;
}

export const DEFAULT_TOUCH_CONFIG: TouchControlConfig = {
  joystickSide: 'left',
  joystickOffsetX: 16,
  joystickOffsetY: 16,
  joystickDiameter: 112,
  buttonSize: 54,
  opacity: 0.78,
  deadzone: 0.14,
  haptics: true,
  showLabels: true
};

export const DEFAULT_ANALYTICS: AnalyticsSummary = {
  sessions: 0,
  totalPlaySec: 0,
  level1Clears: 0,
  level2Clears: 0,
  level3Clears: 0,
  enemiesDefeated: 0,
  shardsCollected: 0,
  deaths: 0,
  activeSeconds: 0
};

export const DEFAULT_AUTH: AuthProfile = {
  provider: 'guest',
  uid: 'guest-bowo-v7',
  displayName: 'Bowo Guardian',
  syncedAt: ''
};

function readItem(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeItem(key: string, val: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, val);
    return true;
  } catch {
    // Storage quota, privacy mode and security errors must be reported to callers.
    return false;
  }
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function computeFullSaveChecksum(payload: SaveSlotData): string {
  const { checksum: _checksum, ...body } = payload;
  return BytecodeVm.computeChecksum(stableStringify(body));
}

function removeItem(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function prototypeSafeReviver(key: string, value: unknown): unknown {
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
    return undefined;
  }
  return value;
}

function safeParseJsonObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw, prototypeSafeReviver) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function safeParseJsonArray(raw: string): unknown[] | null {
  try {
    const parsed = JSON.parse(raw, prototypeSafeReviver) as unknown;
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function sanitizeIdList(raw: unknown, maxLen = 64): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (let i = 0; i < raw.length && out.length < maxLen; i++) {
    const n = Number(raw[i]);
    if (Number.isInteger(n) && n >= 0 && n <= 1024) out.push(n);
  }
  return out;
}

function sanitizeWorldState(raw: unknown): WorldSaveProgress | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const ws = raw as Record<string, unknown>;
  const px = Number(ws.playerX);
  const py = Number(ws.playerY);
  const facing = Number(ws.facing) < 0 ? -1 : 1;
  const tm = Number(ws.time);
  const vnStep = Number(ws.vnStep);
  return {
    genreId: typeof ws.genreId === 'string' ? ws.genreId.replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'platformer' : 'platformer',
    playerX: Number.isFinite(px) ? clamp(px, 0, 5000) : 48,
    playerY: Number.isFinite(py) ? clamp(py, 0, 1200) : 240,
    facing,
    time: Number.isFinite(tm) ? Math.max(0, tm) : 0,
    collectedShards: sanitizeIdList(ws.collectedShards, 32),
    collectedCoins: sanitizeIdList(ws.collectedCoins, 128),
    activeSwitches: sanitizeIdList(ws.activeSwitches, 32),
    defeatedEnemies: sanitizeIdList(ws.defeatedEnemies, 64),
    vnStep: Number.isInteger(vnStep) ? clamp(vnStep, 0, 64) : 0
  };
}

function prototypeSafeReviver(key: string, value: unknown): unknown {
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
    return undefined;
  }
  return value;
}

function safeParseJsonObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw, prototypeSafeReviver) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function safeParseJsonArray(raw: string): unknown[] | null {
  try {
    const parsed = JSON.parse(raw, prototypeSafeReviver) as unknown;
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function sanitizeIdList(raw: unknown, maxLen = 64): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (let i = 0; i < raw.length && out.length < maxLen; i++) {
    const n = Number(raw[i]);
    if (Number.isInteger(n) && n >= 0 && n <= 1024) out.push(n);
  }
  return out;
}

function sanitizeWorldState(raw: unknown): WorldSaveProgress | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const ws = raw as Record<string, unknown>;
  const px = Number(ws.playerX);
  const py = Number(ws.playerY);
  const facing = Number(ws.facing) < 0 ? -1 : 1;
  const tm = Number(ws.time);
  const vnStep = Number(ws.vnStep);
  return {
    genreId: typeof ws.genreId === 'string' ? ws.genreId.replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'platformer' : 'platformer',
    playerX: Number.isFinite(px) ? clamp(px, 0, 5000) : 48,
    playerY: Number.isFinite(py) ? clamp(py, 0, 1200) : 240,
    facing,
    time: Number.isFinite(tm) ? Math.max(0, tm) : 0,
    collectedShards: sanitizeIdList(ws.collectedShards, 32),
    collectedCoins: sanitizeIdList(ws.collectedCoins, 128),
    activeSwitches: sanitizeIdList(ws.activeSwitches, 32),
    defeatedEnemies: sanitizeIdList(ws.defeatedEnemies, 64),
    vnStep: Number.isInteger(vnStep) ? clamp(vnStep, 0, 64) : 0
  };
}

const VALID_ART_STYLE_IDS: readonly ArtStyleId[] = [
  'pixel', 'anime', 'cartoon', 'minimal', 'retro', 'cyberpunk',
  'lowpoly', 'watercolor', 'chibi', 'isometric', 'silhouette', 'voxel'
];

export const StorageRepository = {
  normalizeStyleId(value: unknown): ArtStyleId {
    return VALID_ART_STYLE_IDS.includes(value as ArtStyleId) ? value as ArtStyleId : 'pixel';
  },

  buildSavePayload(params: {
    slotId: string;
    gameTitle: string;
    level: number;
    hp: number;
    energy: number;
    coins: number;
    shards: number;
    score: number;
    kills: number;
    potions: number;
    styleId: ArtStyleId;
    worldState?: WorldSaveProgress | null;
  }): SaveSlotData {
    const raw: SaveSlotData = {
      version: '7.1.0',
      slotId: params.slotId,
      updatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      gameTitle: (params.gameTitle || 'Bowo: Penjaga Cahaya').slice(0, 64),
      level: clamp(Math.floor(params.level), 1, 3),
      hp: clamp(Math.floor(params.hp), 0, 100),
      energy: clamp(Math.floor(params.energy), 0, 100),
      coins: clamp(Math.floor(params.coins), 0, 9999),
      shards: clamp(Math.floor(params.shards), 0, 7),
      score: Math.max(0, Math.floor(params.score)),
      kills: Math.max(0, Math.floor(params.kills)),
      potions: clamp(Math.floor(params.potions), 0, 9),
      styleId: params.styleId,
      checksum: '',
      worldState: params.worldState ?? null
    };
    raw.checksum = computeFullSaveChecksum(raw);
    return raw;
  },

  parseAndMigrateSave(rawJson: string, fallbackSlotId = '1'): ParsedSaveResult {
    const obj = safeParseJsonObject(rawJson);
    if (!obj) {
      throw new Error('Save JSON root must be a valid object.');
    }
    const ver = typeof obj.version === 'string' ? obj.version : '6.1.0';
    if (!ver.startsWith('7.')) {
      const chapter = clamp(Number(obj.chapter ?? obj.level ?? 1) || 1, 1, 3);
      const hp = clamp(Number(obj.hp ?? 100) || 100, 0, 100);
      const coins = clamp(Number(obj.coins ?? 0) || 0, 0, 9999);
      const shards = clamp(Number(obj.shards ?? 0) || 0, 0, 7);
      const score = Math.max(0, Number(obj.score ?? 0) || 0);
      const converted = this.buildSavePayload({
        slotId: fallbackSlotId,
        gameTitle: 'Bowo: Penjaga Cahaya',
        level: chapter,
        hp,
        energy: 100,
        coins,
        shards,
        score,
        kills: 0,
        potions: 2,
        styleId: 'pixel'
      });
      return { data: converted, migrated: true, checksumValid: true };
    }

    const decoded = obj as unknown as SaveSlotData;
    const isLegacyV70 = ver.startsWith('7.0');
    const expectedLegacy = BytecodeVm.computeChecksum(
      `${decoded.version}|${decoded.slotId}|${decoded.level}|${decoded.hp}|${decoded.coins}|${decoded.shards}|${decoded.score}`
    );
    const checksumValid = isLegacyV70
      ? decoded.checksum === expectedLegacy
      : decoded.checksum === computeFullSaveChecksum(decoded);
    const clamped: SaveSlotData = {
      version: typeof decoded.version === 'string' ? decoded.version.slice(0, 16) : '7.1.0',
      slotId: /^(auto|[1-3])$/.test(String(decoded.slotId || '')) ? String(decoded.slotId) : fallbackSlotId,
      updatedAt: typeof decoded.updatedAt === 'string' ? decoded.updatedAt.slice(0, 32) : '',
      gameTitle: (typeof decoded.gameTitle === 'string' ? decoded.gameTitle.replace(/[<>]/g, '') : 'Bowo: Penjaga Cahaya').slice(0, 64),
      level: clamp(Number(decoded.level) || 1, 1, 3),
      hp: clamp(Number(decoded.hp) || 0, 0, 100),
      energy: clamp(Number(decoded.energy) || 0, 0, 100),
      coins: clamp(Number(decoded.coins) || 0, 0, 9999),
      shards: clamp(Number(decoded.shards) || 0, 0, 7),
      score: Math.max(0, Number(decoded.score) || 0),
      kills: Math.max(0, Number(decoded.kills) || 0),
      potions: clamp(Number(decoded.potions) || 0, 0, 9),
      styleId: this.normalizeStyleId(decoded.styleId),
      checksum: typeof decoded.checksum === 'string' ? decoded.checksum.slice(0, 32) : '',
      worldState: sanitizeWorldState(decoded.worldState)
    };

    if (isLegacyV70 && checksumValid) {
      const upgraded = this.buildSavePayload({
        slotId: clamped.slotId || fallbackSlotId,
        gameTitle: clamped.gameTitle,
        level: clamped.level,
        hp: clamped.hp,
        energy: clamped.energy,
        coins: clamped.coins,
        shards: clamped.shards,
        score: clamped.score,
        kills: clamped.kills,
        potions: clamped.potions,
        styleId: this.normalizeStyleId(clamped.styleId),
        worldState: clamped.worldState
      });
      return { data: upgraded, migrated: true, checksumValid: true };
    }
    return { data: clamped, migrated: false, checksumValid };
  },

  saveSlotLocal(slotId: string, payload: SaveSlotData): [boolean, number] {
    if (!/^(auto|[1-3])$/.test(slotId) || payload.slotId !== slotId) return [false, 0];
    const text = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(text).length;
    if (bytes <= 0 || bytes > 512 * 1024) return [false, 0];
    const saved = writeItem(`${KEY_SAVE_PREFIX}${slotId}`, text);
    return [saved, saved ? bytes : 0];
  },

  loadSlotLocal(slotId: string): ParsedSaveResult | null {
    if (!/^(auto|[1-3])$/.test(slotId)) return null;
    const raw = readItem(`${KEY_SAVE_PREFIX}${slotId}`);
    if (!raw) return null;
    try {
      const parsed = this.parseAndMigrateSave(raw, slotId);
      return parsed.checksumValid ? parsed : null;
    } catch {
      return null;
    }
  },

  deleteSlotLocal(slotId: string): void {
    removeItem(`${KEY_SAVE_PREFIX}${slotId}`);
  },

  exportSlotJson(slotId: string): string | null {
    return readItem(`${KEY_SAVE_PREFIX}${slotId}`);
  },

  listSaveSummaries(): SaveSlotSummary[] {
    return ['auto', '1', '2', '3'].map((id) => {
      const loaded = this.loadSlotLocal(id);
      if (!loaded) {
        return {
          id,
          exists: false,
          updatedAt: '',
          level: 1,
          hp: 100,
          score: 0,
          coins: 0,
          gameTitle: 'Empty'
        };
      }
      const d = loaded.data;
      return {
        id,
        exists: true,
        updatedAt: d.updatedAt,
        level: d.level,
        hp: d.hp,
        score: d.score,
        coins: d.coins,
        gameTitle: d.gameTitle
      };
    });
  },

  getLatestSaveSlot(): SaveSlotSummary | null {
    const existing = this.listSaveSummaries().filter((s) => s.exists);
    if (existing.length === 0) return null;
    return existing.reduce((best, cur) => (cur.updatedAt > best.updatedAt ? cur : best));
  },

  loadTouchConfig(): TouchControlConfig {
    const raw = readItem(KEY_TOUCH);
    if (!raw) return { ...DEFAULT_TOUCH_CONFIG };
    const parsed = safeParseJsonObject(raw);
    if (!parsed) return { ...DEFAULT_TOUCH_CONFIG };
    return {
      joystickSide: parsed.joystickSide === 'right' ? 'right' : 'left',
      joystickOffsetX: clamp(Number(parsed.joystickOffsetX ?? DEFAULT_TOUCH_CONFIG.joystickOffsetX) || 16, 4, 80),
      joystickOffsetY: clamp(Number(parsed.joystickOffsetY ?? DEFAULT_TOUCH_CONFIG.joystickOffsetY) || 16, 4, 80),
      joystickDiameter: clamp(Number(parsed.joystickDiameter ?? DEFAULT_TOUCH_CONFIG.joystickDiameter) || 112, 80, 160),
      buttonSize: clamp(Number(parsed.buttonSize ?? DEFAULT_TOUCH_CONFIG.buttonSize) || 54, 48, 84),
      opacity: clamp(Number(parsed.opacity ?? DEFAULT_TOUCH_CONFIG.opacity) || 0.78, 0.3, 1),
      deadzone: clamp(Number(parsed.deadzone ?? DEFAULT_TOUCH_CONFIG.deadzone) || 0.14, 0.05, 0.4),
      haptics: typeof parsed.haptics === 'boolean' ? parsed.haptics : DEFAULT_TOUCH_CONFIG.haptics,
      showLabels: typeof parsed.showLabels === 'boolean' ? parsed.showLabels : DEFAULT_TOUCH_CONFIG.showLabels
    };
  },

  saveTouchConfig(cfg: TouchControlConfig): void {
    writeItem(KEY_TOUCH, JSON.stringify(cfg));
  },

  loadEditorConfig(): UnifiedEditorConfig {
    const raw = readItem(KEY_EDITOR_CONFIG);
    if (!raw) return createDefaultUnifiedEditorConfig();
    const parsed = safeParseJsonObject(raw);
    return parsed
      ? sanitizeUnifiedEditorConfig(parsed as Partial<UnifiedEditorConfig>)
      : createDefaultUnifiedEditorConfig();
  },

  saveEditorConfig(cfg: UnifiedEditorConfig): void {
    writeItem(KEY_EDITOR_CONFIG, JSON.stringify(sanitizeUnifiedEditorConfig(cfg)));
  },

  loadAnalytics(): AnalyticsSummary {
    const raw = readItem(KEY_ANALYTICS);
    if (!raw) return { ...DEFAULT_ANALYTICS };
    const parsed = safeParseJsonObject(raw);
    if (!parsed) return { ...DEFAULT_ANALYTICS };
    const nn = (k: keyof AnalyticsSummary) => Math.max(0, Number(parsed[k] ?? 0) || 0);
    return {
      sessions: nn('sessions'),
      totalPlaySec: nn('totalPlaySec'),
      level1Clears: nn('level1Clears'),
      level2Clears: nn('level2Clears'),
      level3Clears: nn('level3Clears'),
      enemiesDefeated: nn('enemiesDefeated'),
      shardsCollected: nn('shardsCollected'),
      deaths: nn('deaths'),
      activeSeconds: nn('activeSeconds')
    };
  },

  saveAnalytics(summary: AnalyticsSummary): void {
    writeItem(KEY_ANALYTICS, JSON.stringify(summary));
  },

  loadAuthProfile(): AuthProfile {
    const raw = readItem(KEY_AUTH);
    if (!raw) return { ...DEFAULT_AUTH };
    const parsed = safeParseJsonObject(raw);
    if (!parsed) return { ...DEFAULT_AUTH };
    const provider =
      parsed.provider === 'google_play' || parsed.provider === 'local_cloud' ? parsed.provider : 'guest';
    return {
      provider,
      uid: typeof parsed.uid === 'string' ? parsed.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || DEFAULT_AUTH.uid : DEFAULT_AUTH.uid,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName.replace(/[<>]/g, '').slice(0, 32) || DEFAULT_AUTH.displayName : DEFAULT_AUTH.displayName,
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt.slice(0, 32) : ''
    };
  },

  saveAuthProfile(profile: AuthProfile): void {
    writeItem(KEY_AUTH, JSON.stringify(profile));
  },

  loadEventRules(): EventRuleSpec[] {
    const raw = readItem(KEY_EVENT_RULES);
    if (raw) {
      const parsed = safeParseJsonArray(raw);
      if (parsed) {
        const clean: EventRuleSpec[] = [];
        for (const item of parsed.slice(0, 24)) {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            const rec = item as Record<string, unknown>;
            if (typeof rec.id === 'string' && typeof rec.condition === 'string' && typeof rec.action === 'string') {
              clean.push({
                id: rec.id.slice(0, 32),
                condition: rec.condition.slice(0, 48),
                action: rec.action.slice(0, 48),
                enabled: rec.enabled !== false
              });
            }
          }
        }
        if (clean.length > 0) return clean;
      }
    }
    return [
      { id: 'r1', condition: 'shard_collect', action: 'score_100', enabled: true },
      { id: 'r2', condition: 'enemy_defeated', action: 'heal_10', enabled: true },
      { id: 'r3', condition: 'switch_activated', action: 'play_gate', enabled: true }
    ];
  },

  saveEventRules(rules: EventRuleSpec[]): void {
    writeItem(KEY_EVENT_RULES, JSON.stringify(rules));
  },

  loadWizardGames(): WizardGameSpec[] {
    const raw = readItem(KEY_WIZARD_GAMES);
    if (raw) {
      const parsed = safeParseJsonArray(raw);
      if (parsed && parsed.length > 0) {
        const clean: WizardGameSpec[] = [];
        for (const item of parsed.slice(0, 24)) {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            const rec = item as Record<string, unknown>;
            if (typeof rec.id === 'string' && typeof rec.name === 'string') {
              clean.push({
                ...(rec as unknown as WizardGameSpec),
                id: rec.id.slice(0, 32),
                name: rec.name.replace(/[<>]/g, '').slice(0, 48),
                genre: typeof rec.genre === 'string' ? rec.genre.replace(/[<>]/g, '').slice(0, 32) : 'Action',
                characterName: typeof rec.characterName === 'string' ? rec.characterName.replace(/[<>]/g, '').slice(0, 32) : 'Bowo',
                map: typeof rec.map === 'string' ? rec.map.replace(/[<>]/g, '').slice(0, 48) : 'Desa Fajar'
              });
            }
          }
        }
        if (clean.length > 0) return clean;
      }
    }
    return [...STARTER_WIZARD_GAMES];
  },

  saveWizardGames(games: WizardGameSpec[]): void {
    writeItem(KEY_WIZARD_GAMES, JSON.stringify(games));
  },

  loadPixelGrid(size = 16): number[] {
    const raw = readItem(KEY_PIXEL_GRID);
    if (raw) {
      const parts = raw.split(',').map((s) => Number.parseInt(s, 10)).filter((n) => !Number.isNaN(n));
      if (parts.length === size * size) return parts;
    }
    return Array.from({ length: size * size }, (_, idx) => {
      const x = idx % size;
      const y = Math.floor(idx / size);
      return x >= 5 && x <= 10 && y >= 4 && y <= 11 ? 1 : 0;
    });
  },

  savePixelGrid(grid: number[]): void {
    writeItem(KEY_PIXEL_GRID, grid.join(','));
  },

  loadTilemap(): number[] {
    const raw = readItem(KEY_TILEMAP);
    if (raw) {
      const parts = raw.split(',').map((s) => Number.parseInt(s, 10)).filter((n) => !Number.isNaN(n));
      if (parts.length === 12 * 8) return parts;
    }
    return Array.from({ length: 12 * 8 }, (_, idx) => {
      const y = Math.floor(idx / 12);
      const x = idx % 12;
      if (y === 7) return 1;
      if (y === 5 && x >= 3 && x <= 5) return 2;
      if (y === 6 && x === 9) return 3;
      return 0;
    });
  },

  saveTilemap(tiles: number[]): void {
    writeItem(KEY_TILEMAP, tiles.join(','));
  },

  loadRacingGarage(): RacingGarageLoadout {
    const raw = readItem(KEY_RACING_GARAGE);
    if (!raw) return createDefaultGarageLoadout('car');
    try {
      return sanitizeGarageLoadout(JSON.parse(raw));
    } catch {
      return createDefaultGarageLoadout('car');
    }
  },

  saveRacingGarage(loadout: RacingGarageLoadout): boolean {
    return writeItem(KEY_RACING_GARAGE, JSON.stringify(sanitizeGarageLoadout(loadout)));
  },

  loadRacingCareer(): RacingCareerRecord {
    const raw = readItem(KEY_RACING_CAREER);
    if (!raw) return createDefaultRacingCareer();
    try {
      return sanitizeRacingCareer(JSON.parse(raw));
    } catch {
      return createDefaultRacingCareer();
    }
  },

  saveRacingCareer(career: RacingCareerRecord): boolean {
    return writeItem(KEY_RACING_CAREER, JSON.stringify(sanitizeRacingCareer(career)));
  }
};
