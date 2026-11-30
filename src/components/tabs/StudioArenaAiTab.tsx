import React, { useEffect, useRef, useState } from 'react';
import { GameCanvasRenderers } from '../../canvas/gameCanvasRenderers';
import { ArtStyles } from '../../engine/artStyles';
import {
  ClientToServerMsg,
  NetRoomSnapshot,
  ServerToClientMsg,
  validateRoomCode
} from '../../engine/multiplayerProtocol';
import { ArenaWorld } from '../../engine/sceneHierarchy';
import {
  ARENA_COACH_DIRECTIVES,
  ARENA_COMPANION_ORDERS,
  ARENA_DIFFICULTIES,
  ARENA_MODES,
  ArenaCoachDirective,
  ArenaCompanionOrder,
  ArenaDifficulty,
  ArenaMode,
  CharacterAnimState
} from '../../engine/types';
import { useEngineStore } from '../../state/useEngineStore';
import { ActionButton, Card, FilterChip, TextField } from '../ui/Primitives';

type ArenaTabView = ArenaMode | 'online_ws';

export const StudioArenaAiTab: React.FC = () => {
  const { state, copyText, showBanner } = useEngineStore();

  const [viewMode, setViewMode] = useState<ArenaTabView>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('room')) {
      return 'online_ws';
    }
    return state.forcedArenaMode ?? 'coplay';
  });
  const [coachDirective, setCoachDirective] = useState<ArenaCoachDirective>('Seimbang');
  const [companionOrder, setCompanionOrder] = useState<ArenaCompanionOrder>('Serang');
  const [difficulty, setDifficulty] = useState<ArenaDifficulty>('Normal');
  const [speedMul, setSpeedMul] = useState<1 | 2>(1);
  const [showPath, setShowPath] = useState(true);
  const [, setTick] = useState(0);

  // Authoritative WebSocket Multiplayer state
  const [roomCodeInput, setRoomCodeInput] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('room');
      if (param) return validateRoomCode(param) ?? 'LENTERA1';
    }
    return 'LENTERA1';
  });
  const [playerName, setPlayerName] = useState(() => state.auth.displayName || 'Guardian');
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [wsPlayerId, setWsPlayerId] = useState<string | null>(null);
  const [rttMs, setRttMs] = useState<number | null>(null);
  const [netSnapshot, setNetSnapshot] = useState<NetRoomSnapshot | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const netSnapRef = useRef<NetRoomSnapshot | null>(null);
  netSnapRef.current = netSnapshot;

  const moveRef = useRef({ x: 0, y: 0 });
  const wsActionRef = useRef({ attack: false, dash: false });
  const arenaWorldRef = useRef<ArenaWorld>(
    ArenaWorld.create(viewMode === 'online_ws' ? 'coplay' : viewMode, state.activeArenaSpec)
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeSecRef = useRef(0);

  useEffect(() => {
    if (state.forcedArenaMode) {
      setViewMode(state.forcedArenaMode);
      arenaWorldRef.current = ArenaWorld.create(state.forcedArenaMode, state.activeArenaSpec);
    }
  }, [state.forcedArenaMode, state.activeArenaSpec]);

  const sendWs = (msg: ClientToServerMsg) => {
    const sock = wsRef.current;
    if (sock && sock.readyState === WebSocket.OPEN) {
      sock.send(JSON.stringify(msg));
    }
  };

  const connectWsRoom = () => {
    const validCode = validateRoomCode(roomCodeInput);
    if (!validCode) {
      showBanner('Kode Room harus 4–8 huruf/angka (contoh: LENTERA1)');
      return;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      setWsStatus('error');
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/arena`;
    setWsStatus('connecting');
    const sock = new WebSocket(url);
    wsRef.current = sock;

    sock.onopen = () => {
      sock.send(JSON.stringify({ type: 'join', roomCode: validCode, playerName } as ClientToServerMsg));
      sock.send(JSON.stringify({ type: 'ping', clientMs: Date.now() } as ClientToServerMsg));
    };
    sock.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerToClientMsg;
        if (msg.type === 'joined') {
          setWsStatus('connected');
          setWsPlayerId(msg.playerId);
          setNetSnapshot(msg.snapshot);
        } else if (msg.type === 'state') {
          setNetSnapshot(msg.snapshot);
        } else if (msg.type === 'pong') {
          setRttMs(Math.max(1, Date.now() - msg.clientMs));
        } else if (msg.type === 'error') {
          showBanner(msg.message);
        }
      } catch {
        // Ignore malformed frame
      }
    };
    sock.onerror = () => setWsStatus('error');
    sock.onclose = () => {
      setWsStatus((cur) => (cur === 'error' ? 'error' : 'disconnected'));
      setWsPlayerId(null);
    };
  };

  const disconnectWsRoom = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setWsStatus('disconnected');
    setNetSnapshot(null);
    setWsPlayerId(null);
    setRttMs(null);
  };

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  // Push WS inputs at 20 Hz + measure RTT every 3s while connected
  useEffect(() => {
    if (viewMode !== 'online_ws' || wsStatus !== 'connected') return;
    const inputTimer = window.setInterval(() => {
      sendWs({
        type: 'input',
        input: {
          moveX: moveRef.current.x,
          moveY: moveRef.current.y,
          attack: wsActionRef.current.attack,
          dash: wsActionRef.current.dash
        }
      });
      wsActionRef.current.attack = false;
      wsActionRef.current.dash = false;
    }, 50);
    const pingTimer = window.setInterval(() => {
      sendWs({ type: 'ping', clientMs: Date.now() });
    }, 3000);

    const keys = { left: false, right: false, up: false, down: false };
    const syncKeys = () => {
      moveRef.current = {
        x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
        y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0)
      };
    };
    const onDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = true;
      if ((e.code === 'KeyJ' || e.code === 'Space') && !e.repeat) wsActionRef.current.attack = true;
      if ((e.code === 'KeyK' || e.code === 'ShiftLeft') && !e.repeat) wsActionRef.current.dash = true;
      syncKeys();
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
      syncKeys();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    return () => {
      window.clearInterval(inputTimer);
      window.clearInterval(pingTimer);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [viewMode, wsStatus]);

  const paramsRef = useRef({ coachDirective, companionOrder, difficulty, speedMul, showPath, viewMode, state });
  paramsRef.current = { coachDirective, companionOrder, difficulty, speedMul, showPath, viewMode, state };

  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();
    let uiAccum = 0;

    const tickLoop = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      timeSecRef.current += dt;
      const p = paramsRef.current;

      const canvas = canvasRef.current;
      const style = ArtStyles.getStyleSpec(p.state.styleId, p.state.customPalettes);

      if (p.viewMode === 'online_ws') {
        const snap = netSnapRef.current;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          if (rect.width >= 1 && rect.height >= 1) {
            const dpr = Math.min(window.devicePixelRatio || 1, p.state.deviceProfile.dprCap);
            const tw = Math.round(rect.width * dpr);
            const th = Math.round(rect.height * dpr);
            if (canvas.width !== tw || canvas.height !== th) {
              canvas.width = tw;
              canvas.height = th;
            }
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.save();
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              const cw = rect.width;
              const ch = rect.height;
              const sx = cw / 360;
              const sy = ch / 240;

              ctx.fillStyle = '#070e1c';
              ctx.fillRect(0, 0, cw, ch);

              ctx.strokeStyle = '#17253d';
              ctx.lineWidth = 1;
              ctx.beginPath();
              for (let gx = 1; gx <= 8; gx++) {
                ctx.moveTo(gx * 40 * sx, 0);
                ctx.lineTo(gx * 40 * sx, ch);
              }
              for (let gy = 1; gy <= 5; gy++) {
                ctx.moveTo(0, gy * 40 * sy);
                ctx.lineTo(cw, gy * 40 * sy);
              }
              ctx.stroke();

              if (snap) {
                for (const s of snap.shards) {
                  if (!s.active) continue;
                  ctx.fillStyle = '#38bdf8';
                  ctx.beginPath();
                  ctx.arc(s.x * sx, s.y * sy, 7 * sx, 0, Math.PI * 2);
                  ctx.fill();
                }

                if (snap.bossHp > 0) {
                  GameCanvasRenderers.drawEnemyEntity(
                    ctx,
                    'boss_kala',
                    snap.bossX * sx,
                    snap.bossY * sy,
                    22 * sx,
                    style,
                    timeSecRef.current,
                    0,
                    0.4,
                    0,
                    1
                  );
                }

                for (const pl of snap.players) {
                  ctx.fillStyle = pl.color;
                  ctx.beginPath();
                  ctx.arc(pl.x * sx, pl.y * sy, 12 * sx, 0, Math.PI * 2);
                  ctx.fill();
                  if (pl.attackFlash > 0) {
                    ctx.strokeStyle = '#fbbf24';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(pl.x * sx, pl.y * sy, 20 * sx, 0, Math.PI * 2);
                    ctx.stroke();
                  }
                  ctx.fillStyle = '#e2e8f0';
                  ctx.font = 'bold 10px sans-serif';
                  ctx.textAlign = 'center';
                  ctx.fillText(pl.name, pl.x * sx, (pl.y - 16) * sy);
                }
              }
              ctx.restore();
            }
          }
        }
      } else {
        const w = arenaWorldRef.current;
        w.difficulty = p.difficulty;
        w.autoDifficulty = true;
        w.step(dt, moveRef.current.x, moveRef.current.y, p.coachDirective, p.companionOrder, p.speedMul);

        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          if (rect.width >= 1 && rect.height >= 1) {
            const dpr = Math.min(window.devicePixelRatio || 1, p.state.deviceProfile.dprCap);
            const tw = Math.round(rect.width * dpr);
            const th = Math.round(rect.height * dpr);
            if (canvas.width !== tw || canvas.height !== th) {
              canvas.width = tw;
              canvas.height = th;
            }
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.save();
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

              const cw = rect.width;
              const ch = rect.height;
              const sx = cw / 360;
              const sy = ch / 240;

              ctx.fillStyle = '#070e1c';
              ctx.fillRect(0, 0, cw, ch);

              ctx.strokeStyle = '#17253d';
              ctx.lineWidth = 1;
              ctx.beginPath();
              for (let gx = 1; gx <= 8; gx++) {
                ctx.moveTo(gx * 40 * sx, 0);
                ctx.lineTo(gx * 40 * sx, ch);
              }
              for (let gy = 1; gy <= 5; gy++) {
                ctx.moveTo(0, gy * 40 * sy);
                ctx.lineTo(cw, gy * 40 * sy);
              }
              ctx.stroke();

              if (p.showPath && w.aiPath.length >= 2) {
                ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(w.aiPath[0][0] * sx, w.aiPath[0][1] * sy);
                ctx.lineTo(w.aiPath[1][0] * sx, w.aiPath[1][1] * sy);
                ctx.stroke();
              }

              for (const item of w.items) {
                if (item.collected) continue;
                ctx.fillStyle = item.kind === 'potion' ? '#f43f5e' : '#fbbf24';
                ctx.beginPath();
                ctx.arc(item.x * sx, item.y * sy, 7 * sx, 0, Math.PI * 2);
                ctx.fill();
              }

              for (const e of w.enemies) {
                if (e.dead) continue;
                GameCanvasRenderers.drawEnemyEntity(
                  ctx,
                  e.isBoss ? 'boss_kala' : 'slime',
                  e.x * sx,
                  e.y * sy,
                  (e.isBoss ? 22 : 14) * sx,
                  style,
                  timeSecRef.current,
                  e.hurtFlash,
                  e.telegraph,
                  0,
                  e.phase
                );
              }

              if (p.viewMode === 'coplay') {
                ctx.fillStyle = 'rgba(52, 211, 153, 0.3)';
                ctx.beginPath();
                ctx.arc(w.companion.x * sx, w.companion.y * sy, 16 * sx, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#6ee7b7';
                ctx.beginPath();
                ctx.arc(w.companion.x * sx, w.companion.y * sy, 8 * sx, 0, Math.PI * 2);
                ctx.fill();
              }

              const pose: CharacterAnimState =
                w.player.fsm === 'attack' ? 'attack' : w.player.fsm === 'walk' ? 'walk' : 'idle';
              GameCanvasRenderers.drawBowoCharacter(
                ctx,
                w.player.x * sx,
                w.player.y * sy,
                20 * sx,
                style,
                pose,
                1,
                timeSecRef.current,
                true,
                0.25,
                -0.15,
                ArtStyles.DEFAULT_STYLE_OVERRIDES,
                p.state.customCharacter
              );

              if (w.hitFlashTimer > 0) {
                ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
                ctx.lineWidth = 8;
                ctx.strokeRect(0, 0, cw, ch);
              }

              ctx.restore();
            }
          }
        }
      }

      uiAccum += dt;
      if (uiAccum >= 0.1) {
        uiAccum = 0;
        setTick((t) => (t + 1) % 100000);
      }

      rafId = requestAnimationFrame(tickLoop);
    };

    rafId = requestAnimationFrame(tickLoop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const world = arenaWorldRef.current;

  return (
    <div className="space-y-4 pb-8">
      <Card className="space-y-3">
        <h2 className="font-display text-base font-bold">
          {viewMode === 'online_ws'
            ? `Authoritative WebSocket Multiplayer Room (${netSnapshot?.roomCode ?? roomCodeInput})`
            : state.activeArenaSpec
              ? `Arena AI: ${state.activeArenaSpec.name} (${state.activeArenaSpec.genre})`
              : 'Qolbu Arena AI Sandbox (15Hz)'}
        </h2>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {ARENA_MODES.map((m) => (
            <FilterChip
              key={m.id}
              selected={viewMode === m.id}
              onClick={() => {
                setViewMode(m.id);
                arenaWorldRef.current = ArenaWorld.create(m.id, state.activeArenaSpec);
                setTick((t) => t + 1);
              }}
            >
              {m.id.toUpperCase()}
            </FilterChip>
          ))}
          <FilterChip
            selected={viewMode === 'online_ws'}
            onClick={() => setViewMode('online_ws')}
          >
            ONLINE WS
          </FilterChip>
        </div>

        <canvas ref={canvasRef} className="h-56 w-full rounded-xl bg-[#070e1c]" />

        {viewMode === 'online_ws' ? (
          <div className="space-y-2.5">
            <div className="tabular-nums flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span style={{ color: wsStatus === 'connected' ? '#34d399' : 'var(--me-primary)' }}>
                WS: {wsStatus.toUpperCase()}
                {rttMs !== null ? ` · RTT ${rttMs}ms` : ''}
                {wsPlayerId ? ` · ID ${wsPlayerId.slice(0, 6)}` : ''}
              </span>
              {netSnapshot && (
                <span>
                  Players {netSnapshot.players.length}/4 · Boss {netSnapshot.bossHp}/{netSnapshot.bossMaxHp} ·{' '}
                  {netSnapshot.status.toUpperCase()}
                </span>
              )}
            </div>

            {netSnapshot && (
              <p className="text-xs" style={{ color: 'var(--me-text-muted)' }}>
                Server Event: {netSnapshot.lastEvent}
              </p>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <TextField label="Kode Room (4-8 Alphanumeric)" value={roomCodeInput} onChange={setRoomCodeInput} />
              <TextField label="Nama Guardian" value={playerName} onChange={setPlayerName} />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {wsStatus === 'connected' ? (
                <ActionButton variant="outline" onClick={disconnectWsRoom}>
                  Disconnect WS
                </ActionButton>
              ) : (
                <ActionButton onClick={connectWsRoom}>
                  Join Room
                </ActionButton>
              )}
              <ActionButton
                variant="tonal"
                disabled={wsStatus !== 'connected'}
                onClick={() => sendWs({ type: 'reset' })}
              >
                Reset Round
              </ActionButton>
              <ActionButton
                variant="outline"
                onClick={() => {
                  const randomCode = `MG${Math.floor(1000 + Math.random() * 8999)}`;
                  setRoomCodeInput(randomCode);
                }}
              >
                New Code
              </ActionButton>
              <ActionButton
                variant="outline"
                onClick={() => {
                  const code = validateRoomCode(roomCodeInput) ?? 'LENTERA1';
                  const invite =
                    typeof window !== 'undefined'
                      ? `${window.location.origin}${window.location.pathname}?room=${code}`
                      : `?room=${code}`;
                  copyText(`Room ${code} Invite Link`, invite);
                }}
              >
                Copy Invite
              </ActionButton>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between text-xs font-bold">
              <span style={{ color: 'var(--me-primary)' }}>
                HP Bowo: {world.player.hp}/{world.player.maxHp} · Score: {world.score}
              </span>
              <span
                style={{
                  color: world.status === 'victory' ? '#34d399' : world.status === 'gameover' ? '#f43f5e' : 'var(--me-text)'
                }}
              >
                {world.status.toUpperCase()}
              </span>
            </div>

            <p className="text-xs">Otak AI: {world.aiThinkText}</p>
            <p className="text-xs" style={{ color: 'var(--me-text-muted)' }}>
              Adaptive Rule: {world.adaptiveRule} · Log: {world.logText}
            </p>
          </>
        )}
      </Card>

      <Card className="space-y-3">
        <h3 className="font-display text-sm font-bold">
          {viewMode === 'online_ws' ? 'Multiplayer Network Controls' : 'Arena Touch Controls & AI Directives'}
        </h3>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1">
            {[
              { lbl: 'L', mx: -1, my: 0 },
              { lbl: 'U', mx: 0, my: -1 },
              { lbl: 'D', mx: 0, my: 1 },
              { lbl: 'R', mx: 1, my: 0 },
              { lbl: '•', mx: 0, my: 0 }
            ].map((b) => (
              <ActionButton
                key={b.lbl}
                variant="outline"
                onClick={() => {
                  moveRef.current = { x: b.mx, y: b.my };
                }}
              >
                {b.lbl}
              </ActionButton>
            ))}
          </div>

          <div className="flex gap-1.5">
            <ActionButton
              onClick={() => {
                if (viewMode === 'online_ws') {
                  wsActionRef.current.attack = true;
                } else {
                  world.triggerPlayerAction('attack');
                  setTick((t) => t + 1);
                }
              }}
            >
              ATK
            </ActionButton>
            <ActionButton
              variant="tonal"
              onClick={() => {
                if (viewMode === 'online_ws') {
                  wsActionRef.current.dash = true;
                } else {
                  world.triggerPlayerAction('dash');
                  setTick((t) => t + 1);
                }
              }}
            >
              DASH
            </ActionButton>
            {viewMode !== 'online_ws' && (
              <ActionButton
                variant="outline"
                onClick={() => {
                  world.triggerPlayerAction('heal');
                  setTick((t) => t + 1);
                }}
              >
                HEAL
              </ActionButton>
            )}
          </div>
        </div>

        {viewMode === 'solo' && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold">Coach Directive:</div>
            <div className="grid grid-cols-4 gap-1.5">
              {ARENA_COACH_DIRECTIVES.map((d) => (
                <FilterChip key={d} selected={coachDirective === d} onClick={() => setCoachDirective(d)}>
                  {d}
                </FilterChip>
              ))}
            </div>
          </div>
        )}

        {viewMode === 'coplay' && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold">
              Qolbu Companion Order (Revives left: {world.companionReviveLeft}):
            </div>
            <div className="grid grid-cols-5 gap-1">
              {ARENA_COMPANION_ORDERS.map((ord) => (
                <FilterChip key={ord} selected={companionOrder === ord} onClick={() => setCompanionOrder(ord)}>
                  {ord}
                </FilterChip>
              ))}
            </div>
          </div>
        )}

        {viewMode === 'vs' && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold">Difficulty &amp; Adaptive Boss Kala:</div>
            <div className="grid grid-cols-3 gap-1.5">
              {ARENA_DIFFICULTIES.map((df) => (
                <FilterChip key={df} selected={difficulty === df} onClick={() => setDifficulty(df)}>
                  {df}
                </FilterChip>
              ))}
            </div>
          </div>
        )}

        {viewMode !== 'online_ws' && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <FilterChip selected={speedMul === 2} onClick={() => setSpeedMul((s) => (s === 1 ? 2 : 1))}>
                Speed {speedMul}x
              </FilterChip>
              <FilterChip selected={showPath} onClick={() => setShowPath((p) => !p)}>
                AI Path
              </FilterChip>
              <ActionButton
                onClick={() => {
                  arenaWorldRef.current = ArenaWorld.create(viewMode, state.activeArenaSpec);
                  setTick((t) => t + 1);
                }}
              >
                Reset Match
              </ActionButton>
            </div>

            <p className="text-xs" style={{ color: 'var(--me-text-muted)' }}>
              Last 10 Player Moves:{' '}
              {world.lastPlayerMoves.length === 0 ? 'None yet' : world.lastPlayerMoves.join(' → ')}
            </p>
          </>
        )}
      </Card>
    </div>
  );
};
