import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ClientToServerMsg,
  MultiplayerRoomSim,
  ServerToClientMsg,
  validateRoomCode
} from './src/engine/multiplayerProtocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_CONNECTIONS = 64;
const MAX_ACTIVE_ROOMS = 16;
const MAX_WS_BUFFERED_BYTES = 128 * 1024;
const HEARTBEAT_INTERVAL_MS = 30_000;
const ALLOWED_WS_ORIGINS = new Set(
  (process.env.ALLOWED_WS_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean)
);

export function isAllowedWebSocketOrigin(
  origin: string | undefined,
  host: string | undefined,
  isProd = IS_PROD,
  allowedOrigins: ReadonlySet<string> = ALLOWED_WS_ORIGINS
): boolean {
  if (!origin) {
    // Allow headerless non-browser clients in dev only; browsers always emit Origin.
    return !isProd;
  }
  if (!host) return false;
  if (allowedOrigins.size > 0) return allowedOrigins.has(origin);
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return parsed.host === host;
  } catch {
    return false;
  }
}

interface PeerSession {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  alive: boolean;
  messageTokens: number;
  tokenRefillMs: number;
}

const rooms = new Map<string, MultiplayerRoomSim>();
const peers = new Map<WebSocket, PeerSession>();

function getOrCreateRoom(code: string): MultiplayerRoomSim | null {
  let room = rooms.get(code);
  if (!room) {
    if (rooms.size >= MAX_ACTIVE_ROOMS) return null;
    room = new MultiplayerRoomSim(code, 4);
    rooms.set(code, room);
  }
  return room;
}

function sendJson(ws: WebSocket, msg: ServerToClientMsg): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  if (ws.bufferedAmount > MAX_WS_BUFFERED_BYTES) {
    ws.close(1013, 'Client is not consuming updates');
    return;
  }
  ws.send(JSON.stringify(msg), (error) => {
    if (error) ws.terminate();
  });
}

function broadcastRoom(roomCode: string, msg: ServerToClientMsg): void {
  const payload = JSON.stringify(msg);
  peers.forEach((peer) => {
    if (peer.roomCode !== roomCode || peer.ws.readyState !== WebSocket.OPEN) return;
    if (peer.ws.bufferedAmount > MAX_WS_BUFFERED_BYTES) {
      peer.ws.close(1013, 'Client is not consuming updates');
      return;
    }
    peer.ws.send(payload, (error) => {
      if (error) peer.ws.terminate();
    });
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'mungil-engine',
      roomsActive: rooms.size,
      peersConnected: peers.size
    });
  });

  app.get('/api/rooms', (_req, res) => {
    const list: { roomCode: string; players: number; status: string; bossHp: number }[] = [];
    rooms.forEach((r) => {
      if (r.playerCount() > 0) {
        list.push({
          roomCode: r.roomCode,
          players: r.playerCount(),
          status: r.status,
          bossHp: r.bossHp
        });
      }
    });
    res.json({ rooms: list.slice(0, 20) });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws/arena',
    maxPayload: 4096,
    verifyClient: (info, done) => {
      if (peers.size >= MAX_CONNECTIONS) {
        done(false, 503, 'Server connection limit reached');
        return;
      }
      if (!isAllowedWebSocketOrigin(info.origin, info.req.headers.host)) {
        done(false, 403, 'WebSocket origin is not allowed');
        return;
      }
      done(true);
    }
  });

  let tickTimer: ReturnType<typeof setTimeout> | null = null;
  const tickActiveRooms = () => {
    tickTimer = null;
    if (rooms.size === 0) return;
    rooms.forEach((room, code) => {
      if (room.playerCount() === 0) {
        rooms.delete(code);
        return;
      }
      room.step(0.05);
      broadcastRoom(code, { type: 'state', snapshot: room.toSnapshot() });
    });
    if (rooms.size > 0) tickTimer = setTimeout(tickActiveRooms, 50);
  };
  const ensureRoomSimulation = () => {
    if (tickTimer === null) tickTimer = setTimeout(tickActiveRooms, 50);
  };

  wss.on('connection', (ws) => {
    const peerId = `p_${crypto.randomBytes(4).toString('hex')}`;
    const session: PeerSession = { id: peerId, ws, roomCode: null, alive: true, messageTokens: 120, tokenRefillMs: Date.now() };
    peers.set(ws, session);
    ws.on('pong', () => { session.alive = true; });
    ws.on('error', () => { ws.terminate(); });

    ws.on('message', (rawData) => {
      const nowMs = Date.now();
      const elapsedMs = Math.max(0, nowMs - session.tokenRefillMs);
      session.messageTokens = Math.min(120, session.messageTokens + elapsedMs * 0.12);
      session.tokenRefillMs = nowMs;
      if (session.messageTokens < 1) {
        ws.close(1008, 'Message rate limit exceeded');
        return;
      }
      session.messageTokens -= 1;

      let parsed: ClientToServerMsg;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        if (Buffer.byteLength(text, 'utf8') > 4096) {
          sendJson(ws, { type: 'error', message: 'Message exceeds the 4 KB limit' });
          return;
        }
        parsed = JSON.parse(text) as ClientToServerMsg;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid JSON frame' });
        return;
      }

      if (!parsed || typeof parsed.type !== 'string') return;

      if (parsed.type === 'ping') {
        sendJson(ws, { type: 'pong', clientMs: Number(parsed.clientMs) || 0, serverMs: Date.now() });
        return;
      }

      if (parsed.type === 'join') {
        const code = validateRoomCode(parsed.roomCode);
        if (!code) {
          sendJson(ws, { type: 'error', message: 'Room code must be 4-8 alphanumeric characters.' });
          return;
        }
        if (session.roomCode && session.roomCode !== code) {
          const previousCode = session.roomCode;
          const oldRoom = rooms.get(previousCode);
          oldRoom?.removePlayer(session.id);
          session.roomCode = null;
          if (oldRoom && oldRoom.playerCount() === 0) rooms.delete(previousCode);
          else if (oldRoom) broadcastRoom(previousCode, { type: 'state', snapshot: oldRoom.toSnapshot() });
        }
        const room = getOrCreateRoom(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Server room capacity reached. Try again later.' });
          return;
        }
        const joined = room.addPlayer(session.id, parsed.playerName);
        if (!joined.ok) {
          if (room.playerCount() === 0) rooms.delete(code);
          sendJson(ws, { type: 'error', message: joined.error || 'Unable to join room' });
          return;
        }
        session.roomCode = code;
        ensureRoomSimulation();
        const snap = room.toSnapshot();
        sendJson(ws, { type: 'joined', playerId: session.id, roomCode: code, snapshot: snap });
        broadcastRoom(code, { type: 'state', snapshot: snap });
        return;
      }

      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room) return;

      if (parsed.type === 'input') {
        room.applyPlayerInput(session.id, parsed.input, Date.now());
      } else if (parsed.type === 'reset') {
        const res = room.requestResetRound(session.id, Date.now());
        if (!res.ok) {
          sendJson(ws, { type: 'error', message: res.error || 'Reset not permitted' });
          return;
        }
        broadcastRoom(room.roomCode, { type: 'state', snapshot: room.toSnapshot() });
      }
    });

    ws.on('close', () => {
      const leaving = peers.get(ws);
      peers.delete(ws);
      if (leaving?.roomCode) {
        const room = rooms.get(leaving.roomCode);
        if (room) {
          room.removePlayer(leaving.id);
          if (room.playerCount() === 0) {
            rooms.delete(leaving.roomCode);
          } else {
            broadcastRoom(room.roomCode, { type: 'state', snapshot: room.toSnapshot() });
          }
        }
      }
    });
  });

  // Heartbeat reclaims dead peers; the simulation timer sleeps when no rooms exist.
  const heartbeatTimer = setInterval(() => {
    wss.clients.forEach((client) => {
      const peer = peers.get(client);
      if (!peer || !peer.alive) {
        client.terminate();
        return;
      }
      peer.alive = false;
      if (client.readyState === WebSocket.OPEN) client.ping();
    });
  }, HEARTBEAT_INTERVAL_MS);

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: 'index.html' }));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const shutdown = () => {
    if (tickTimer !== null) {
      clearTimeout(tickTimer);
      tickTimer = null;
    }
    clearInterval(heartbeatTimer);
    wss.clients.forEach((client) => client.terminate());
    wss.close();
    server.close();
  };
  server.on('close', shutdown);
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Mungil Engine server listening on http://0.0.0.0:${PORT}`);
  });
}

const isEntrypoint =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntrypoint) {
  startServer().catch((err) => {
    console.error('Failed to start Mungil Engine server:', err);
    process.exit(1);
  });
}
