import { BytecodeVm } from './bytecodeVm';

export type AssetVaultKind = 'project_json' | 'sprite_grid' | 'audio_spec' | 'save_slot' | 'mesh_gltf';

export interface QuarantineCheckInput {
  name: string;
  kind: AssetVaultKind;
  rawText: string;
  mimeType?: string;
  maxBytes?: number;
}

export interface QuarantineCheckResult {
  accepted: boolean;
  reason: string;
  sanitizedName: string;
  byteLength: number;
  checksum: string;
}

export interface VaultEntry {
  key: string;
  kind: AssetVaultKind;
  name: string;
  payload: string;
  bytes: number;
  checksum: string;
  lastAccessMs: number;
}

const DEFAULT_MAX_IMPORT_BYTES = 512 * 1024; // 512 KB Eco mobile cap
const ALLOWED_MIMES = new Set([
  'application/json',
  'text/plain',
  'model/gltf+json',
  'image/png',
  'application/octet-stream'
]);

const UNSAFE_PATTERNS: RegExp[] = [
  /<script[\s>/]/i,
  /<\/script>/i,
  /<iframe[\s>/]/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /\bon(?:error|load|click|mouseover|focus|mouseenter)\s*=/i,
  /\bnew\s+Function\s*\(/i,
  /\beval\s*\(/i,
  /__proto__/i,
  /"(?:prototype|constructor)"\s*:/i
];

const ZERO_WIDTH_OR_CONTROL = /[\u200B-\u200D\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const BLOCKED_EXTENSIONS = /\.(html?|js|mjs|cjs|exe|bat|sh|vbs|ps1)$/i;

export function stripHomoglyphsAndControl(input: string): string {
  return input.replace(ZERO_WIDTH_OR_CONTROL, '');
}

export function getObjectDepth(value: unknown, depth = 0): number {
  if (depth > 16) return depth;
  if (value === null || typeof value !== 'object') return depth;
  if (Array.isArray(value)) {
    let maxD = depth + 1;
    for (let i = 0; i < value.length; i++) {
      maxD = Math.max(maxD, getObjectDepth(value[i], depth + 1));
    }
    return maxD;
  }
  let maxD = depth + 1;
  for (const k of Object.keys(value as Record<string, unknown>)) {
    maxD = Math.max(maxD, getObjectDepth((value as Record<string, unknown>)[k], depth + 1));
  }
  return maxD;
}

export function sanitizeQuarantineValue(val: unknown): unknown {
  if (typeof val === 'string') {
    return stripHomoglyphsAndControl(val).replace(/[<>"'`]/g, '').trim().slice(0, 200);
  }
  if (Array.isArray(val)) {
    return val.slice(0, 256).map((item) => sanitizeQuarantineValue(item));
  }
  if (val !== null && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      const cleanKey = stripHomoglyphsAndControl(k).replace(/[<>"'`]/g, '').slice(0, 48);
      if (cleanKey) out[cleanKey] = sanitizeQuarantineValue(v);
    }
    return out;
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  return val;
}

export const V4_IMPORT_TOP_KEY_ALLOWLIST: ReadonlySet<string> = new Set([
  'title',
  'gameName',
  'name',
  'version',
  'prompt',
  'genre',
  'genreId',
  'activeGenreId',
  'enginePattern',
  'renderMode',
  'physicsMode',
  'styleId',
  'weather',
  'cameraPreset',
  'speed',
  'speedMul',
  'gravity',
  'gravityMul',
  'hp',
  'damage',
  'mapCells',
  'entities',
  'particles',
  'editorConfig',
  'rules',
  'notes',
  'data',
  'level',
  'slotId'
]);

export interface V4QuarantineInspection {
  status: 'Lolos' | 'Ditolak';
  accepted: boolean;
  reasons: string[];
  sanitizedName: string;
  byteLength: number;
  sizeKb: number;
  maxDepth: number;
  checksum: string;
  sanitizedData: Record<string, unknown> | null;
}

export function quarantineInspectV4JsonImport(input: {
  name: string;
  rawText: string;
  mimeType?: string;
}): V4QuarantineInspection {
  const rawName = String(input.name || 'project.json').trim();
  const sanitizedName =
    rawName.replace(/[^a-zA-Z0-9._ -]/g, '_').trim().slice(0, 64) || 'project.json';
  const rawText = typeof input.rawText === 'string' ? input.rawText : '';
  const normalizedRaw = stripHomoglyphsAndControl(rawText);
  const byteLength = new TextEncoder().encode(rawText).length;
  const sizeKb = Number((byteLength / 1024).toFixed(2));
  const reasons: string[] = [];

  if (BLOCKED_EXTENSIONS.test(rawName)) {
    reasons.push(`Ekstensi file berbahaya (${rawName}) ditolak.`);
  }
  if (input.mimeType) {
    const mt = input.mimeType.toLowerCase();
    if (mt !== 'application/json' && mt !== 'text/plain' && !mt.endsWith('+json')) {
      reasons.push(`Tipe MIME "${input.mimeType}" ditolak (hanya .json / text).`);
    }
  }
  if (byteLength === 0) {
    reasons.push('Konten kosong ditolak oleh Karantina.');
  } else if (byteLength > DEFAULT_MAX_IMPORT_BYTES) {
    reasons.push(`Ukuran file (${sizeKb} KB) melebihi batas 512 KB.`);
  }

  for (const pat of UNSAFE_PATTERNS) {
    if (pat.test(normalizedRaw)) {
      reasons.push('Terdeteksi pola berbahaya (<script / javascript: / onerror= / eval / Function / __proto__ / constructor / <iframe / vbscript:).');
      break;
    }
  }

  let maxDepth = 0;
  let sanitizedData: Record<string, unknown> | null = null;
  if (byteLength > 0) {
    try {
      const parsed = JSON.parse(rawText) as unknown;
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        reasons.push('Root JSON wajib berupa objek { ... }.');
      } else {
        maxDepth = getObjectDepth(parsed, 0);
        if (maxDepth > 5) {
          reasons.push(`Kedalaman JSON (${maxDepth}) melebihi batas max 5.`);
        }
        const rawObj = parsed as Record<string, unknown>;
        const unknownKeys = Object.keys(rawObj).filter((k) => !V4_IMPORT_TOP_KEY_ALLOWLIST.has(k));
        if (unknownKeys.length > 0) {
          reasons.push(`Key tidak ada di allowlist: ${unknownKeys.slice(0, 4).join(', ')}`);
        }
        if (reasons.length === 0) {
          sanitizedData = sanitizeQuarantineValue(rawObj) as Record<string, unknown>;
          const postSerialized = stripHomoglyphsAndControl(JSON.stringify(sanitizedData));
          for (const pat of UNSAFE_PATTERNS) {
            if (pat.test(postSerialized)) {
              reasons.push('Payload terdeteksi mengandung pola berbahaya setelah sanitasi.');
              sanitizedData = null;
              break;
            }
          }
        }
      }
    } catch {
      reasons.push('JSON tidak valid / gagal parse dalam try/catch.');
    }
  }

  const accepted = reasons.length === 0;
  return {
    status: accepted ? 'Lolos' : 'Ditolak',
    accepted,
    reasons,
    sanitizedName,
    byteLength,
    sizeKb,
    maxDepth,
    checksum: accepted ? BytecodeVm.computeChecksum(`v4import|${sanitizedName}|${rawText}`) : '00000000',
    sanitizedData
  };
}

export function quarantineValidateAssetImport(input: QuarantineCheckInput): QuarantineCheckResult {
  const rawName = String(input.name || 'asset').trim();
  const sanitizedName = rawName
    .replace(/[^a-zA-Z0-9._ -]/g, '_')
    .trim()
    .slice(0, 64) || 'asset';

  const requestedMax = typeof input.maxBytes === 'number' && Number.isFinite(input.maxBytes)
    ? input.maxBytes
    : DEFAULT_MAX_IMPORT_BYTES;
  const maxBytes = Math.max(1024, requestedMax);
  const rawText = typeof input.rawText === 'string' ? input.rawText : '';
  const byteLength = new TextEncoder().encode(rawText).length;

  if (BLOCKED_EXTENSIONS.test(rawName)) {
    return {
      accepted: false,
      reason: `Dangerous extension "${rawName}" rejected by quarantine gate.`,
      sanitizedName,
      byteLength,
      checksum: '00000000'
    };
  }

  if (byteLength === 0) {
    return {
      accepted: false,
      reason: 'Empty asset payload rejected by quarantine gate.',
      sanitizedName,
      byteLength: 0,
      checksum: '00000000'
    };
  }

  if (byteLength > maxBytes) {
    return {
      accepted: false,
      reason: `Payload size (${byteLength} B) exceeds Eco budget (${maxBytes} B).`,
      sanitizedName,
      byteLength,
      checksum: '00000000'
    };
  }

  if (input.mimeType && !ALLOWED_MIMES.has(input.mimeType.toLowerCase())) {
    return {
      accepted: false,
      reason: `Unsupported MIME type "${input.mimeType}" blocked by quarantine.`,
      sanitizedName,
      byteLength,
      checksum: '00000000'
    };
  }

  const normalizedRaw = stripHomoglyphsAndControl(rawText);
  for (const pat of UNSAFE_PATTERNS) {
    if (pat.test(normalizedRaw)) {
      return {
        accepted: false,
        reason: 'Active script or unsafe URI pattern detected and blocked.',
        sanitizedName,
        byteLength,
        checksum: '00000000'
      };
    }
  }

  if (input.kind === 'project_json' || input.kind === 'save_slot' || input.kind === 'mesh_gltf') {
    try {
      const parsed = JSON.parse(rawText) as unknown;
      if (typeof parsed !== 'object' || parsed === null) {
        return {
          accepted: false,
          reason: 'JSON asset root must be an object or array.',
          sanitizedName,
          byteLength,
          checksum: '00000000'
        };
      }
      if (getObjectDepth(parsed, 0) > 6) {
        return {
          accepted: false,
          reason: 'JSON nesting depth exceeds safe limit.',
          sanitizedName,
          byteLength,
          checksum: '00000000'
        };
      }
    } catch {
      return {
        accepted: false,
        reason: 'Malformed JSON rejected prior to store hydration.',
        sanitizedName,
        byteLength,
        checksum: '00000000'
      };
    }
  }

  return {
    accepted: true,
    reason: 'Verified clean by Mungil Quarantine Gate.',
    sanitizedName,
    byteLength,
    checksum: BytecodeVm.computeChecksum(`${input.kind}|${sanitizedName}|${rawText}`)
  };
}

/**
 * Bounded LRU AssetVault with IndexedDB persistence (browser) + synchronous
 * in-memory fallback (Node tests / restricted WebViews) and stale-open guards.
 */
export class AssetVaultStore {
  readonly maxBytes: number;
  readonly dbName: string;
  readonly storeName = 'assets_lru';
  private readonly mem = new Map<string, VaultEntry>();
  private clock = 1;
  private idbPromise: Promise<IDBDatabase | null> | null = null;

  constructor(maxBytes = 2 * 1024 * 1024, dbName = 'mungil_asset_vault_v1') {
    this.maxBytes = Number.isFinite(maxBytes) ? Math.max(4096, Math.floor(maxBytes)) : 2 * 1024 * 1024;
    this.dbName = dbName;
  }

  private nextTickMs(): number {
    return Date.now() * 100 + ((this.clock++) % 100);
  }

  private currentTotalBytes(): number {
    let total = 0;
    this.mem.forEach((entry) => {
      total += entry.bytes;
    });
    return total;
  }

  private evictUntilFits(incomingBytes: number): number {
    let evicted = 0;
    if (incomingBytes > this.maxBytes) return 0;
    while (this.currentTotalBytes() + incomingBytes > this.maxBytes && this.mem.size > 0) {
      let oldestKey = '';
      let oldestTime = Number.POSITIVE_INFINITY;
      this.mem.forEach((entry, key) => {
        if (entry.lastAccessMs < oldestTime) {
          oldestTime = entry.lastAccessMs;
          oldestKey = key;
        }
      });
      if (!oldestKey) break;
      this.mem.delete(oldestKey);
      void this.deleteFromIdb(oldestKey);
      evicted++;
    }
    return evicted;
  }

  private openIdb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (this.idbPromise) return this.idbPromise;

    this.idbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = indexedDB.open(this.dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(this.storeName)) {
            db.createObjectStore(this.storeName, { keyPath: 'key' });
          }
        };
        req.onblocked = () => {
          resolve(null);
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => {
            db.close();
            this.idbPromise = null;
          };
          resolve(db);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.idbPromise;
  }

  private async writeToIdb(entry: VaultEntry): Promise<void> {
    const db = await this.openIdb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async deleteFromIdb(key: string): Promise<void> {
    const db = await this.openIdb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async readFromIdb(key: string): Promise<VaultEntry | null> {
    const db = await this.openIdb();
    if (!db) return null;
    return new Promise<VaultEntry | null>((resolve) => {
      try {
        const tx = db.transaction(this.storeName, 'readonly');
        const request = tx.objectStore(this.storeName).get(key);
        request.onsuccess = () => {
          const value = request.result as VaultEntry | undefined;
          resolve(value && typeof value === 'object' ? value : null);
        };
        request.onerror = () => resolve(null);
        tx.onabort = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async clearIdb(): Promise<void> {
    const db = await this.openIdb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async putValidated(
    key: string,
    input: QuarantineCheckInput
  ): Promise<{ ok: boolean; evicted: number; check: QuarantineCheckResult }> {
    if (typeof key !== 'string' || key.length === 0 || key.length > 256) {
      const check = quarantineValidateAssetImport({ ...input, maxBytes: 0 });
      return { ok: false, evicted: 0, check: { ...check, accepted: false, reason: 'Invalid asset key (expected 1–256 characters).' } };
    }
    const check = quarantineValidateAssetImport({ ...input, maxBytes: Math.min(this.maxBytes, input.maxBytes ?? this.maxBytes) });
    if (!check.accepted) {
      return { ok: false, evicted: 0, check };
    }
    this.mem.delete(key);
    const evicted = this.evictUntilFits(check.byteLength);
    const entry: VaultEntry = {
      key,
      kind: input.kind,
      name: check.sanitizedName,
      payload: input.rawText,
      bytes: check.byteLength,
      checksum: check.checksum,
      lastAccessMs: this.nextTickMs()
    };
    this.mem.set(key, entry);
    await this.writeToIdb(entry);
    return { ok: true, evicted, check };
  }

  get(key: string): VaultEntry | null {
    const found = this.mem.get(key);
    if (!found) return null;
    found.lastAccessMs = this.nextTickMs();
    return found;
  }

  /**
   * Async persistent lookup. Synchronous get() remains memory-only for
   * existing callers; callers that need data after reload should use getAsync().
   */
  async getAsync(key: string): Promise<VaultEntry | null> {
    if (typeof key !== 'string' || key.length === 0 || key.length > 256) return null;
    const cached = this.get(key);
    if (cached) return cached;

    const stored = await this.readFromIdb(key);
    if (!stored || stored.key !== key || typeof stored.payload !== 'string' ||
        !['project_json', 'sprite_grid', 'audio_spec', 'save_slot', 'mesh_gltf'].includes(stored.kind) ||
        typeof stored.bytes !== 'number' ||
        !Number.isFinite(stored.bytes) || stored.bytes < 1 ||
        stored.bytes > this.maxBytes) {
      if (stored) await this.deleteFromIdb(key);
      return null;
    }

    const check = quarantineValidateAssetImport({
      name: stored.name,
      kind: stored.kind as AssetVaultKind,
      rawText: stored.payload,
      maxBytes: this.maxBytes
    });
    if (!check.accepted || check.byteLength !== stored.bytes || check.checksum !== stored.checksum) {
      await this.deleteFromIdb(key);
      return null;
    }

    this.evictUntilFits(stored.bytes);
    stored.lastAccessMs = this.nextTickMs();
    this.mem.set(key, stored);
    await this.writeToIdb(stored);
    return stored;
  }

  /** Clears memory and persisted records without changing the legacy void API. */
  async clearAsync(): Promise<void> {
    this.mem.clear();
    await this.clearIdb();
  }

  stats(): { entries: number; usedBytes: number; maxBytes: number; keys: string[] } {
    return {
      entries: this.mem.size,
      usedBytes: this.currentTotalBytes(),
      maxBytes: this.maxBytes,
      keys: Array.from(this.mem.keys())
    };
  }

  clear(): void {
    void this.clearAsync();
  }
}

export const SharedAssetVault = new AssetVaultStore(2 * 1024 * 1024);

export interface GltfPreflightIssue {
  severity: 'error' | 'warning';
  code: string;
  path: string;
  message: string;
}

export interface GltfPreflightReport {
  valid: boolean;
  format: 'gltf' | 'glb' | 'unknown';
  byteLength: number;
  binBytes: number;
  meshCount: number;
  accessorCount: number;
  bufferCount: number;
  issues: GltfPreflightIssue[];
}

const GLTF_MAX_BYTES = 16 * 1024 * 1024;
const GLTF_MAX_DEPTH = 32;
const GLTF_MAX_ELEMENTS = 100_000;

function readU32Le(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>> 0
  );
}

function checkSafeGltfGraph(value: unknown, depth = 0, seen = new Set<unknown>()): boolean {
  if (depth > GLTF_MAX_DEPTH) return false;
  if (!value || typeof value !== 'object') return true;
  if (seen.has(value)) return false;
  seen.add(value);
  let ok = true;
  if (Array.isArray(value)) {
    if (value.length > GLTF_MAX_ELEMENTS) {
      ok = false;
    } else {
      for (let i = 0; i < value.length; i++) {
        if (!checkSafeGltfGraph(value[i], depth + 1, seen)) {
          ok = false;
          break;
        }
      }
    }
  } else {
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const keys = Object.keys(descriptors);
    if (keys.length > GLTF_MAX_ELEMENTS) {
      ok = false;
    } else {
      for (const key of keys) {
        const desc = descriptors[key];
        if (
          key === '__proto__' ||
          key === 'constructor' ||
          key === 'prototype' ||
          !('value' in desc) ||
          desc.get ||
          desc.set ||
          !checkSafeGltfGraph(desc.value, depth + 1, seen)
        ) {
          ok = false;
          break;
        }
      }
    }
  }
  seen.delete(value);
  return ok;
}

/**
 * Validates glTF 2.0 JSON or GLB binary container before asset ingestion.
 * Prevents prototype pollution, truncated GLB headers, and out-of-range buffer/accessor refs.
 */
export function preflightGltfOrGlb(input: string | Uint8Array): GltfPreflightReport {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const issues: GltfPreflightIssue[] = [];
  if (!bytes || bytes.byteLength === 0) {
    issues.push({ severity: 'error', code: 'EMPTY_PAYLOAD', path: '/', message: 'Payload is empty.' });
    return { valid: false, format: 'unknown', byteLength: 0, binBytes: 0, meshCount: 0, accessorCount: 0, bufferCount: 0, issues };
  }
  if (bytes.byteLength > GLTF_MAX_BYTES) {
    issues.push({ severity: 'error', code: 'PAYLOAD_TOO_LARGE', path: '/', message: 'Exceeds 16 MB glTF cap.' });
    return { valid: false, format: 'unknown', byteLength: bytes.byteLength, binBytes: 0, meshCount: 0, accessorCount: 0, bufferCount: 0, issues };
  }

  let format: 'gltf' | 'glb' = 'gltf';
  let jsonText = '';
  let binBytes = 0;

  // GLB magic 'glTF' = 0x67 0x6c 0x54 0x46
  if (bytes.length >= 4 && bytes[0] === 0x67 && bytes[1] === 0x6c && bytes[2] === 0x54 && bytes[3] === 0x46) {
    format = 'glb';
    if (bytes.length < 20 || readU32Le(bytes, 4) !== 2 || readU32Le(bytes, 8) !== bytes.length) {
      issues.push({ severity: 'error', code: 'INVALID_GLB_HEADER', path: '/', message: 'Invalid GLB v2 header or length mismatch.' });
      return { valid: false, format, byteLength: bytes.byteLength, binBytes: 0, meshCount: 0, accessorCount: 0, bufferCount: 0, issues };
    }
    let offset = 12;
    let chunks = 0;
    while (offset + 8 <= bytes.length && chunks++ < 32) {
      const len = readU32Le(bytes, offset);
      const type = readU32Le(bytes, offset + 4);
      offset += 8;
      if (len % 4 !== 0 || len > bytes.length - offset) {
        issues.push({ severity: 'error', code: 'INVALID_GLB_CHUNK', path: `/chunks/${chunks}`, message: 'Truncated or unaligned GLB chunk.' });
        break;
      }
      if (chunks === 1 && type !== 0x4e4f534a) {
        issues.push({ severity: 'error', code: 'GLB_FIRST_NOT_JSON', path: '/chunks/0', message: 'First GLB chunk must be JSON.' });
        break;
      }
      if (type === 0x4e4f534a && !jsonText) {
        try {
          jsonText = new TextDecoder('utf-8', { fatal: true })
            .decode(bytes.subarray(offset, offset + len))
            .replace(/[\u0000\u0020]+$/g, '');
        } catch {
          issues.push({ severity: 'error', code: 'INVALID_UTF8', path: '/chunks/0', message: 'Malformed UTF-8 in GLB JSON chunk.' });
          break;
        }
      } else if (type === 0x004e4942) {
        binBytes += len;
      }
      offset += len;
    }
  } else {
    try {
      jsonText = typeof input === 'string' ? input : new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      issues.push({ severity: 'error', code: 'INVALID_UTF8', path: '/', message: 'Malformed UTF-8 in glTF payload.' });
    }
  }

  if (!jsonText && issues.length === 0) {
    issues.push({ severity: 'error', code: 'MISSING_JSON', path: '/', message: 'Missing glTF JSON body.' });
  }

  let parsed: Record<string, unknown> | null = null;
  if (jsonText && issues.length === 0) {
    if (/__proto__|"constructor"\s*:/.test(jsonText)) {
      issues.push({ severity: 'error', code: 'POISONED_KEYS', path: '/', message: 'Disallowed __proto__ or constructor property.' });
    } else {
      try {
        const raw = JSON.parse(jsonText) as unknown;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !checkSafeGltfGraph(raw)) {
          issues.push({ severity: 'error', code: 'UNSAFE_GRAPH', path: '/', message: 'glTF object graph invalid or exceeds bounds.' });
        } else {
          parsed = raw as Record<string, unknown>;
        }
      } catch {
        issues.push({ severity: 'error', code: 'JSON_PARSE_ERROR', path: '/', message: 'Failed to parse glTF JSON.' });
      }
    }
  }

  let meshCount = 0;
  let accessorCount = 0;
  let bufferCount = 0;

  if (parsed) {
    const asset = parsed.asset as Record<string, unknown> | undefined;
    const version = typeof asset?.version === 'string' ? asset.version : '';
    if (!version.startsWith('2.')) {
      issues.push({ severity: 'error', code: 'UNSUPPORTED_VERSION', path: '/asset/version', message: `Expected glTF 2.x, got "${version}".` });
    }
    const meshes = Array.isArray(parsed.meshes) ? parsed.meshes : [];
    const accessors = Array.isArray(parsed.accessors) ? parsed.accessors : [];
    const bufferViews = Array.isArray(parsed.bufferViews) ? parsed.bufferViews : [];
    const buffers = Array.isArray(parsed.buffers) ? parsed.buffers : [];
    meshCount = meshes.length;
    accessorCount = accessors.length;
    bufferCount = buffers.length;

    for (let i = 0; i < accessors.length; i++) {
      const acc = accessors[i] as Record<string, unknown> | undefined;
      if (acc && typeof acc.bufferView === 'number') {
        if (!Number.isInteger(acc.bufferView) || acc.bufferView < 0 || acc.bufferView >= bufferViews.length) {
          issues.push({ severity: 'error', code: 'ACCESSOR_OOB', path: `/accessors/${i}/bufferView`, message: 'Accessor references missing bufferView.' });
        }
      }
    }
    for (let i = 0; i < bufferViews.length; i++) {
      const bv = bufferViews[i] as Record<string, unknown> | undefined;
      if (bv && typeof bv.buffer === 'number') {
        if (!Number.isInteger(bv.buffer) || bv.buffer < 0 || bv.buffer >= buffers.length) {
          issues.push({ severity: 'error', code: 'BUFFERVIEW_OOB', path: `/bufferViews/${i}/buffer`, message: 'BufferView references missing buffer.' });
        }
      }
    }
  }

  return {
    valid: issues.every((iss) => iss.severity !== 'error'),
    format,
    byteLength: bytes.byteLength,
    binBytes,
    meshCount,
    accessorCount,
    bufferCount,
    issues
  };
}
