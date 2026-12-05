export interface NetPlayerInput {
  moveX: number;
  moveY: number;
  attack: boolean;
  dash: boolean;
}

export interface NetPlayerSnapshot {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  score: number;
  facing: number;
  attackFlash: number;
  dashCooldown: number;
}

export interface NetShardSnapshot {
  id: number;
  x: number;
  y: number;
  active: boolean;
}

export interface NetRoomSnapshot {
  roomCode: string;
  hostId: string | null;
  tick: number;
  status: 'waiting' | 'active' | 'victory';
  bossHp: number;
  bossMaxHp: number;
  bossX: number;
  bossY: number;
  shards: NetShardSnapshot[];
  players: NetPlayerSnapshot[];
  lastEvent: string;
}

export type ClientToServerMsg =
  | { type: 'join'; roomCode: string; playerName: string }
  | { type: 'input'; input: NetPlayerInput }
  | { type: 'ping'; clientMs: number }
  | { type: 'reset' };

export type ServerToClientMsg =
  | { type: 'joined'; playerId: string; roomCode: string; snapshot: NetRoomSnapshot }
  | { type: 'state'; snapshot: NetRoomSnapshot }
  | { type: 'pong'; clientMs: number; serverMs: number }
  | { type: 'error'; message: string };

const ROOM_WIDTH = 360;
const ROOM_HEIGHT = 240;
const PLAYER_SPEED = 138;
const MAX_STEP_DELTA = 140;
const PLAYER_COLORS = ['#38bdf8', '#34d399', '#fbbf24', '#f472b6'];

export function validateRoomCode(raw: string): string | null {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return clean.length >= 4 && clean.length <= 8 ? clean : null;
}

export function sanitizePlayerName(raw: string): string {
  const clean = String(raw || 'Player')
    .replace(/[<>"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  return clean || 'Guardian';
}

export function validateClientInput(raw: unknown): NetPlayerInput | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  const mx = Number(obj.moveX ?? 0);
  const my = Number(obj.moveY ?? 0);
  if (!Number.isFinite(mx) || !Number.isFinite(my)) return null;
  return {
    moveX: Math.min(1, Math.max(-1, mx)),
    moveY: Math.min(1, Math.max(-1, my)),
    attack: obj.attack === true,
    dash: obj.dash === true
  };
}

function clampCoord(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export class MultiplayerRoomSim {
  readonly roomCode: string;
  readonly maxPlayers: number;
  tick = 0;
  status: 'waiting' | 'active' | 'victory' = 'waiting';
  bossHp = 300;
  bossMaxHp = 300;
  bossX = 270;
  bossY = 120;
  bossPhaseDir = 1;
  lastEvent = 'Waiting for Guardians...';
  readonly shards: NetShardSnapshot[] = [
    { id: 0, x: 96, y: 64, active: true },
    { id: 1, x: 184, y: 184, active: true },
    { id: 2, x: 288, y: 74, active: true }
  ];
  private readonly players = new Map<string, NetPlayerSnapshot>();
  private readonly inputs = new Map<string, NetPlayerInput>();
  private readonly lastInputMs = new Map<string, number>();
  private hostId: string | null = null;
  private lastResetMs = -Infinity;

  constructor(roomCode: string, maxPlayers = 4) {
    this.roomCode = roomCode;
    this.maxPlayers = Math.max(2, maxPlayers);
  }

  getHostId(): string | null {
    return this.hostId;
  }

  addPlayer(playerId: string, rawName: string): { ok: boolean; error?: string } {
    if (this.players.has(playerId)) return { ok: true };
    if (this.players.size >= this.maxPlayers) {
      return { ok: false, error: 'Room full (max 4 players)' };
    }
    if (!this.hostId) {
      this.hostId = playerId;
    }
    const idx = this.players.size;
    const spawnX = 56 + (idx % 2) * 32;
    const spawnY = 72 + idx * 36;
    const name = sanitizePlayerName(rawName);
    this.players.set(playerId, {
      id: playerId,
      name,
      color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      hp: 100,
      maxHp: 100,
      score: 0,
      facing: 1,
      attackFlash: 0,
      dashCooldown: 0
    });
    this.inputs.set(playerId, { moveX: 0, moveY: 0, attack: false, dash: false });
    this.status = this.players.size >= 1 ? 'active' : 'waiting';
    this.lastEvent = `${name} joined Room ${this.roomCode}`;
    return { ok: true };
  }

  removePlayer(playerId: string): void {
    const p = this.players.get(playerId);
    this.players.delete(playerId);
    this.inputs.delete(playerId);
    this.lastInputMs.delete(playerId);
    if (this.hostId === playerId) {
      const nextHost = this.players.keys().next();
      this.hostId = nextHost.done ? null : nextHost.value;
    }
    if (p) {
      this.lastEvent = `${p.name} left room`;
    }
    if (this.players.size === 0) {
      this.status = 'waiting';
      this.hostId = null;
    }
  }

  applyPlayerInput(playerId: string, rawInput: unknown, nowMs = Date.now()): boolean {
    if (!this.players.has(playerId)) return false;
    const lastMs = this.lastInputMs.get(playerId) ?? 0;
    if (nowMs - lastMs < 15) return false; // anti-flood rate limit
    const valid = validateClientInput(rawInput);
    if (!valid) return false;
    this.lastInputMs.set(playerId, nowMs);
    this.inputs.set(playerId, valid);
    return true;
  }

  requestResetRound(playerId: string, nowMs = Date.now()): { ok: boolean; error?: string } {
    if (!this.players.has(playerId)) {
      return { ok: false, error: 'Not a member of this room.' };
    }
    if (this.hostId && this.hostId !== playerId) {
      return { ok: false, error: 'Only the room host can reset the round.' };
    }
    if (nowMs - this.lastResetMs < 1500) {
      return { ok: false, error: 'Round reset cooldown active.' };
    }
    this.lastResetMs = nowMs;
    this.resetRound();
    return { ok: true };
  }

  resetRound(): void {
    this.status = this.players.size > 0 ? 'active' : 'waiting';
    this.bossHp = this.bossMaxHp;
    this.bossX = 270;
    this.bossY = 120;
    this.shards.forEach((s, i) => {
      s.active = true;
      s.x = 84 + i * 96;
      s.y = i === 1 ? 186 : 64;
    });
    let idx = 0;
    this.players.forEach((p) => {
      p.x = 56 + (idx % 2) * 32;
      p.y = 72 + idx * 36;
      p.hp = p.maxHp;
      p.score = 0;
      p.dashCooldown = 0;
      idx++;
    });
    this.lastEvent = 'Arena round reset!';
  }

  step(dtSec: number): void {
    const dt = Math.min(0.05, Math.max(0.008, dtSec));
    this.tick++;

    if (this.players.size === 0) return;

    // Move boss Kala server-authoritatively
    if (this.bossHp > 0) {
      this.bossY += this.bossPhaseDir * 44 * dt;
      if (this.bossY > 196) {
        this.bossY = 196;
        this.bossPhaseDir = -1;
      } else if (this.bossY < 44) {
        this.bossY = 44;
        this.bossPhaseDir = 1;
      }
    }

    this.players.forEach((p, pid) => {
      const inp = this.inputs.get(pid) ?? { moveX: 0, moveY: 0, attack: false, dash: false };
      p.attackFlash = Math.max(0, p.attackFlash - dt);
      p.dashCooldown = Math.max(0, p.dashCooldown - dt);

      let speedMul = 1;
      if (inp.dash && p.dashCooldown <= 0) {
        speedMul = 2.15;
        p.dashCooldown = 0.85;
      }

      const len = Math.hypot(inp.moveX, inp.moveY);
      const nx = len > 1 ? inp.moveX / len : inp.moveX;
      const ny = len > 1 ? inp.moveY / len : inp.moveY;
      p.vx = nx * PLAYER_SPEED * speedMul;
      p.vy = ny * PLAYER_SPEED * speedMul;
      if (Math.abs(nx) > 0.1) p.facing = nx > 0 ? 1 : -1;

      const candidateX = clampCoord(p.x + p.vx * dt, 18, ROOM_WIDTH - 18);
      const candidateY = clampCoord(p.y + p.vy * dt, 18, ROOM_HEIGHT - 18);
      if (Math.hypot(candidateX - p.x, candidateY - p.y) <= MAX_STEP_DELTA) {
        p.x = Number(candidateX.toFixed(1));
        p.y = Number(candidateY.toFixed(1));
      }

      // Shard pickup
      for (const s of this.shards) {
        if (!s.active) continue;
        if (Math.hypot(p.x - s.x, p.y - s.y) < 24) {
          s.active = false;
          p.score += 100;
          this.lastEvent = `${p.name} collected a Light Shard (+100)`;
        }
      }

      // Co-op attack vs Boss Kala
      if (inp.attack && this.bossHp > 0 && p.attackFlash <= 0) {
        p.attackFlash = 0.28;
        if (Math.hypot(p.x - this.bossX, p.y - this.bossY) < 58) {
          this.bossHp = Math.max(0, this.bossHp - 30);
          p.score += 50;
          this.lastEvent =
            this.bossHp === 0
              ? `${p.name} defeated Boss Kala!`
              : `${p.name} struck Boss Kala (${this.bossHp} HP left)`;
        }
      }
    });

    if (this.shards.every((s) => !s.active) && this.bossHp <= 0 && this.status === 'active') {
      this.status = 'victory';
      this.lastEvent = `Room ${this.roomCode} Victory! All shards + Boss cleared.`;
    }
  }

  playerCount(): number {
    return this.players.size;
  }

  toSnapshot(): NetRoomSnapshot {
    return {
      roomCode: this.roomCode,
      hostId: this.hostId,
      tick: this.tick,
      status: this.status,
      bossHp: this.bossHp,
      bossMaxHp: this.bossMaxHp,
      bossX: Number(this.bossX.toFixed(1)),
      bossY: Number(this.bossY.toFixed(1)),
      shards: this.shards.map((s) => ({ ...s })),
      players: Array.from(this.players.values()).map((p) => ({ ...p })),
      lastEvent: this.lastEvent
    };
  }
}

// ============================================================================
// MUNGIL Engine v4 — Strict Room Validation, Rate Limiter & 12-Frame Ring
// ============================================================================

export function validateStrictV4RoomCode(raw: string): string | null {
  const clean = String(raw || '').toUpperCase().trim();
  return /^[A-Z0-9]{4,6}$/.test(clean) ? clean : null;
}

export function sanitizeV4PlayerName(raw: string): string {
  const clean = String(raw || '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);
  return clean || 'Player';
}

export function checkJsonMessageSize16Kb(msg: unknown): { ok: boolean; bytes: number } {
  try {
    const raw = typeof msg === 'string' ? msg : JSON.stringify(msg);
    const bytes = new TextEncoder().encode(raw).length;
    return { ok: bytes > 0 && bytes <= 16 * 1024, bytes };
  } catch {
    return { ok: false, bytes: 0 };
  }
}

export class TokenBucketRateLimiter {
  readonly capacity: number;
  readonly refillPerSec: number;
  private tokens: number;
  private lastRefillMs: number;

  constructor(maxPerSec = 10, nowMs = Date.now()) {
    this.capacity = Math.max(1, maxPerSec);
    this.refillPerSec = Math.max(1, maxPerSec);
    this.tokens = this.capacity;
    this.lastRefillMs = nowMs;
  }

  tryConsume(nowMs = Date.now()): { allowed: boolean; remaining: number; warning: string | null } {
    const elapsedSec = Math.max(0, (nowMs - this.lastRefillMs) / 1000);
    if (elapsedSec > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + elapsedSec * this.refillPerSec);
      this.lastRefillMs = nowMs;
    }
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return { allowed: true, remaining: Math.floor(this.tokens), warning: null };
    }
    return {
      allowed: false,
      remaining: 0,
      warning: 'Rate limit tercapai (maks 10 pesan/detik) — input ditahan sementara.'
    };
  }
}

export interface FightingInputFrame {
  tick: number;
  timestampMs: number;
  moveX: number;
  moveY: number;
  attack: boolean;
  dash: boolean;
  jump: boolean;
}

export class FightingInputHistoryRing {
  readonly maxFrames: number;
  private frames: FightingInputFrame[] = [];

  constructor(maxFrames = 12) {
    this.maxFrames = Math.max(1, maxFrames);
  }

  push(frame: FightingInputFrame): void {
    this.frames.push({
      tick: Math.max(0, Math.round(frame.tick)),
      timestampMs: Number.isFinite(frame.timestampMs) ? frame.timestampMs : Date.now(),
      moveX: Math.min(1, Math.max(-1, Number.isFinite(frame.moveX) ? frame.moveX : 0)),
      moveY: Math.min(1, Math.max(-1, Number.isFinite(frame.moveY) ? frame.moveY : 0)),
      attack: Boolean(frame.attack),
      dash: Boolean(frame.dash),
      jump: Boolean(frame.jump)
    });
    if (this.frames.length > this.maxFrames) {
      this.frames.shift();
    }
  }

  getFromTick(fromTick: number): FightingInputFrame[] {
    return this.frames.filter((f) => f.tick >= fromTick);
  }

  latest(): FightingInputFrame | null {
    return this.frames[this.frames.length - 1] ?? null;
  }

  list(): FightingInputFrame[] {
    return [...this.frames];
  }

  size(): number {
    return this.frames.length;
  }

  clear(): void {
    this.frames = [];
  }
}
