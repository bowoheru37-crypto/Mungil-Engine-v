import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  Gamepad2,
  History,
  Play,
  Radio,
  Redo2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Users,
  Wrench
} from 'lucide-react';
import {
  quarantineInspectV4JsonImport,
  V4QuarantineInspection
} from '../engine/assetVault';
import {
  checkJsonMessageSize16Kb,
  FightingInputHistoryRing,
  sanitizeV4PlayerName,
  TokenBucketRateLimiter,
  validateStrictV4RoomCode
} from '../engine/multiplayerProtocol';
import { V4_ALLOWED_GENRES } from '../engine/projectPipeline';
import { SoundEngine } from '../engine/soundEngine';
import {
  RENDER_MODES
} from '../engine/types';

const V4_CAMERA_OPTIONS = [
  { id: 'iso_fixed', label: 'Isometric Fixed' },
  { id: 'follow_3_4', label: 'Follow 3/4' },
  { id: 'fps_raycast', label: 'FPS Raycast' }
] as const;
import { useEngineStore, V4CheckpointKey } from '../state/useEngineStore';
import { ActionButton, Card, FilterChip } from './ui/Primitives';

type V4SubTabId = 'pipeline' | 'keamanan' | 'multiplayer' | 'rekam' | 'kapabilitas' | 'riwayat';

interface RoomMember {
  id: string;
  name: string;
  pingMs: number;
  lastSeenMs: number;
}

const V4_SUBTABS: { id: V4SubTabId; label: string }[] = [
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'keamanan', label: 'Keamanan' },
  { id: 'multiplayer', label: 'Multiplayer' },
  { id: 'rekam', label: 'Rekam' },
  { id: 'kapabilitas', label: 'Kapabilitas' },
  { id: 'riwayat', label: 'Riwayat' }
];

const GENRE_OPTIONS = Array.from(V4_ALLOWED_GENRES);

export const MungilV4Panel: React.FC = () => {
  const {
    state,
    runtimeCaps,
    capabilityReport,
    v4SpecDraft,
    v4Validation,
    v4Snapshots,
    v4SnapshotStats,
    updateV4SpecDraft,
    applyV4PipelineSpec,
    autoFixV4Spec,
    optimizeV4QaBudget,
    commitV4Snapshot,
    undoV4Snapshot,
    redoV4Snapshot,
    rollbackV4Snapshot,
    clearV4Snapshots,
    acceptQuarantinedProject,
    applyCapabilityRecommendations,
    startLocal2PGame,
    markV4Checkpoint,
    forgeInstaplayPrompt,
    startOrRestartLevel,
    openStudioTab,
    showBanner
  } = useEngineStore();

  const [expanded, setExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<V4SubTabId>('pipeline');
  const [promptInput, setPromptInput] = useState('Ksatria Lentera Platformer Cyber 2.5D');

  // Security / Quarantine state
  const [importFilename, setImportFilename] = useState('project_mungil.json');
  const [importMime, setImportMime] = useState('application/json');
  const [importRawText, setImportRawText] = useState(() =>
    JSON.stringify(
      {
        gameName: 'Lentera Cyber v4',
        activeGenreId: 'platformer',
        renderMode: '2.5D',
        physicsMode: 'Arcade',
        styleId: 'cyberpunk',
        weather: 'Cerah',
        speedMul: 1.2,
        gravityMul: 1
      },
      null,
      2
    )
  );
  const quarantineInspection: V4QuarantineInspection = useMemo(
    () =>
      quarantineInspectV4JsonImport({
        name: importFilename,
        rawText: importRawText,
        mimeType: importMime
      }),
    [importFilename, importRawText, importMime]
  );

  // Live Gamepad state for Rekam tab
  const [padStatus, setPadStatus] = useState<{ connected: boolean; name: string }>({
    connected: false,
    name: ''
  });

  useEffect(() => {
    const syncPad = () => {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
      const pads = navigator.getGamepads();
      const first = pads ? Array.from(pads).find((p) => p && p.connected) : null;
      if (first) {
        setPadStatus({ connected: true, name: first.id || 'Controller Gamepad' });
        markV4Checkpoint('gamepad', true);
      }
    };
    const onConnect = (e: GamepadEvent) => {
      setPadStatus({ connected: true, name: e.gamepad.id || 'Controller Gamepad' });
      markV4Checkpoint('gamepad', true);
    };
    const onDisconnect = () => {
      setPadStatus({ connected: false, name: '' });
    };
    syncPad();
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    return () => {
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
    };
  }, [markV4Checkpoint]);

  // Multiplayer Online Demo state (WebSocket + BroadcastChannel local fallback)
  const [roomCodeInput, setRoomCodeInput] = useState('MUNG1');
  const [playerNameInput, setPlayerNameInput] = useState('Bowo');
  const [mpTransport, setMpTransport] = useState<'Terputus' | 'Menghubungkan' | 'WebSocket' | 'BroadcastChannel'>('Terputus');
  const [mpPingMs, setMpPingMs] = useState<number | null>(null);
  const [mpRoomMembers, setMpRoomMembers] = useState<RoomMember[]>([]);
  const [mpLogs, setMpLogs] = useState<string[]>([]);
  const [mpWarning, setMpWarning] = useState<string | null>(null);
  const [inputRingCount, setInputRingCount] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);
  const rateLimiterRef = useRef(new TokenBucketRateLimiter(10));
  const inputRingRef = useRef(new FightingInputHistoryRing(12));
  const mpTickRef = useRef(1);
  const peerIdRef = useRef(`p_${Math.random().toString(36).slice(2, 7)}`);

  const appendMpLog = (msg: string) => {
    const clean = msg.replace(/[<>"'`]/g, '').slice(0, 120);
    setMpLogs((prev) => [clean, ...prev].slice(0, 5));
  };

  const disconnectMp = () => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    if (bcRef.current) {
      try {
        bcRef.current.close();
      } catch {
        // ignore
      }
      bcRef.current = null;
    }
    setMpTransport('Terputus');
    setMpRoomMembers([]);
    setMpPingMs(null);
  };

  useEffect(() => {
    return () => {
      disconnectMp();
    };
  }, []);

  const connectMultiplayerDemo = () => {
    const validRoom = validateStrictV4RoomCode(roomCodeInput);
    if (!validRoom) {
      setMpWarning('Kode room harus 4–6 huruf/angka (mis. MUNG1).');
      return;
    }
    const cleanName = sanitizeV4PlayerName(playerNameInput);
    setRoomCodeInput(validRoom);
    setPlayerNameInput(cleanName);
    setMpWarning(null);
    disconnectMp();
    setMpTransport('Menghubungkan');
    markV4Checkpoint('multiplayer', true);

    const startBroadcastFallback = (reason: string) => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
      const selfMember: RoomMember = {
        id: peerIdRef.current,
        name: cleanName,
        pingMs: 4,
        lastSeenMs: Date.now()
      };
      setMpTransport('BroadcastChannel');
      setMpPingMs(4);
      setMpRoomMembers([selfMember]);
      appendMpLog(`${reason} -> BroadcastChannel aktif di Room ${validRoom}`);

      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(`mungil_v4_room_${validRoom}`);
        bcRef.current = ch;
        ch.onmessage = (ev) => {
          const d = ev.data as { type?: string; id?: string; name?: string; text?: string; sentAt?: number } | null;
          if (!d || typeof d !== 'object') return;
          const safePeer = sanitizeV4PlayerName(d.name ?? 'Guest');
          if (d.type === 'hello' || d.type === 'input') {
            setMpRoomMembers((prev) => {
              const filtered = prev.filter((m) => m.id !== d.id);
              return [...filtered, { id: String(d.id || safePeer), name: safePeer, pingMs: 6, lastSeenMs: Date.now() }].slice(0, 6);
            });
          }
          if (d.type === 'ping_req' && d.id !== peerIdRef.current) {
            ch.postMessage({ type: 'ping_res', id: peerIdRef.current, name: cleanName, sentAt: d.sentAt });
          } else if (d.type === 'ping_res' && typeof d.sentAt === 'number') {
            setMpPingMs(Math.max(1, Math.round(performance.now() - d.sentAt)));
          } else if (d.text) {
            appendMpLog(`${safePeer}: ${String(d.text)}`);
          }
        };
        ch.postMessage({
          type: 'hello',
          id: peerIdRef.current,
          name: cleanName,
          text: `${cleanName} bergabung ke Room ${validRoom}`
        });
      }
    };

    if (typeof WebSocket === 'undefined' || typeof window === 'undefined') {
      startBroadcastFallback('WebSocket tidak tersedia');
      return;
    }

    let settled = false;
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/arena`);
      wsRef.current = ws;
      const fallbackTimer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          startBroadcastFallback('WS demo offline');
        }
      }, 900);

      ws.onopen = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallbackTimer);
        setMpTransport('WebSocket');
        setMpPingMs(12);
        setMpRoomMembers([{ id: peerIdRef.current, name: cleanName, pingMs: 12, lastSeenMs: Date.now() }]);
        appendMpLog(`WS terhubung ke Room ${validRoom} sebagai ${cleanName}`);
        const joinMsg = { type: 'join', roomCode: validRoom, playerName: cleanName };
        if (checkJsonMessageSize16Kb(joinMsg).ok) {
          ws.send(JSON.stringify(joinMsg));
        }
        ws.send(JSON.stringify({ type: 'ping', clientMs: Date.now() }));
      };
      ws.onmessage = (ev) => {
        if (typeof ev.data !== 'string' || ev.data.length > 16 * 1024) return;
        try {
          const msg = JSON.parse(ev.data) as {
            type?: string;
            clientMs?: number;
            message?: string;
            snapshot?: { players?: { id: string; name: string }[]; lastEvent?: string };
          };
          if (msg.type === 'pong' && typeof msg.clientMs === 'number') {
            setMpPingMs(Math.max(1, Date.now() - msg.clientMs));
          } else if ((msg.type === 'joined' || msg.type === 'state') && msg.snapshot) {
            if (Array.isArray(msg.snapshot.players)) {
              setMpRoomMembers(
                msg.snapshot.players.map((p) => ({
                  id: String(p.id),
                  name: sanitizeV4PlayerName(p.name),
                  pingMs: mpPingMs ?? 12,
                  lastSeenMs: Date.now()
                }))
              );
            }
            if (msg.type === 'joined' && msg.snapshot.lastEvent) {
              appendMpLog(msg.snapshot.lastEvent);
            }
          } else if (msg.type === 'error' && msg.message) {
            setMpWarning(msg.message);
          }
        } catch {
          appendMpLog(ev.data);
        }
      };
      ws.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(fallbackTimer);
          startBroadcastFallback('WS fallback lokal');
        }
      };
      ws.onclose = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(fallbackTimer);
          startBroadcastFallback('WS tertutup');
        }
      };
    } catch {
      startBroadcastFallback('WS gagal inisialisasi');
    }
  };

  const sendMpFrame = (burstCount = 1) => {
    const validRoom = validateStrictV4RoomCode(roomCodeInput);
    if (!validRoom) {
      setMpWarning('Sambungkan ke room valid (4–6 huruf/angka) terlebih dahulu.');
      return;
    }
    const cleanName = sanitizeV4PlayerName(playerNameInput);
    let sent = 0;
    let blockedMsg: string | null = null;

    for (let i = 0; i < burstCount; i++) {
      const rate = rateLimiterRef.current.tryConsume();
      if (!rate.allowed) {
        blockedMsg = rate.warning;
        break;
      }
      const frame = {
        tick: mpTickRef.current++,
        timestampMs: Date.now(),
        moveX: i % 2 === 0 ? 1 : -1,
        moveY: 0,
        attack: true,
        dash: false,
        jump: false
      };
      const payload = {
        type: 'input',
        input: { moveX: frame.moveX, moveY: frame.moveY, attack: frame.attack, dash: frame.dash }
      };
      const sizeCheck = checkJsonMessageSize16Kb(payload);
      if (!sizeCheck.ok) {
        blockedMsg = `Pesan ditolak (> 16 KB: ${sizeCheck.bytes} B).`;
        break;
      }
      inputRingRef.current.push(frame);
      sent++;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(payload));
      } else if (bcRef.current) {
        bcRef.current.postMessage({
          type: 'input',
          room: validRoom,
          id: peerIdRef.current,
          name: cleanName,
          frame,
          text: `Frame #${frame.tick} (${sizeCheck.bytes} B)`
        });
      }
    }

    setInputRingCount(inputRingRef.current.size());
    setMpWarning(blockedMsg);
    if (sent > 0) {
      const t0 = performance.now();
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping', clientMs: Date.now() }));
      } else if (bcRef.current) {
        bcRef.current.postMessage({ type: 'ping_req', id: peerIdRef.current, name: cleanName, sentAt: t0 });
      }
      setMpPingMs((prev) => prev ?? Math.max(2, Math.round(performance.now() - t0 + 3)));
      appendMpLog(
        `${cleanName}: kirim ${sent} frame (ring ${inputRingRef.current.size()}/12)${blockedMsg ? ' · Rate limit aktif' : ''}`
      );
      markV4Checkpoint('multiplayer', true);
    }
  };

  const applySuggestionPreset = (preset: 'boss' | 'story' | 'tournament') => {
    if (preset === 'boss') {
      const next = {
        ...v4SpecDraft,
        gameName: 'Kala Boss Duel',
        activeGenreId: 'fighting',
        damage: 32,
        hp: 150
      };
      applyV4PipelineSpec(next, 'Saran: Boss Editor');
      openStudioTab('arena');
    } else if (preset === 'story') {
      const next = {
        ...v4SpecDraft,
        gameName: 'Hikayat Lentera Bersambung',
        activeGenreId: 'visual_novel',
        renderMode: '2D' as const
      };
      applyV4PipelineSpec(next, 'Saran: Cerita Bersambung');
      showBanner('Preset Cerita Bersambung aktif — tekan Play untuk mulai chapter!');
    } else {
      const next = {
        ...v4SpecDraft,
        gameName: 'Turnamen Nusantara 2P',
        activeGenreId: 'fighting',
        speed: 7,
        damage: 25
      };
      applyV4PipelineSpec(next, 'Saran: Mode Turnamen');
      showBanner('Mode Turnamen Fighting siap dimainkan solo atau 2P Lokal!');
    }
  };

  const checkpointItems: { key: V4CheckpointKey; label: string }[] = [
    { key: 'validasi', label: 'Validasi' },
    { key: 'keamanan', label: 'Keamanan' },
    { key: 'snapshot', label: 'Snapshot' },
    { key: 'kapabilitas', label: 'Kapabilitas' },
    { key: 'gamepad', label: 'Gamepad' },
    { key: 'rekam', label: 'Rekam' },
    { key: 'multiplayer', label: 'Multiplayer' }
  ];

  const checkpoints = state.v4Checkpoints ?? {
    validasi: true,
    keamanan: false,
    snapshot: true,
    kapabilitas: false,
    gamepad: false,
    rekam: false,
    multiplayer: false
  };

  return (
    <Card className="mb-4 space-y-3 border-2 border-sky-400/40">
      {/* Top Unified Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="rounded-lg px-2 py-0.5 text-[11px] font-extrabold tracking-wide uppercase"
              style={{ backgroundColor: 'var(--me-primary)', color: 'var(--me-on-primary)' }}
            >
              MUNGIL Engine v4
            </span>
            <h2 className="font-display truncate text-sm font-bold sm:text-base">
              Satu Sistem Terpadu
            </h2>
          </div>
          <p className="tabular-nums truncate text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
            16 genre & 13 editor tetap utuh · Snapshot {v4SnapshotStats.count}/{v4SnapshotStats.maxCount} — {v4SnapshotStats.totalKb} KB · Skor A70 {capabilityReport.score}/100
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold"
          style={{
            backgroundColor: 'var(--me-surface-variant)',
            borderColor: 'var(--me-border)',
            color: 'var(--me-text)'
          }}
        >
          <span>{expanded ? 'Tutup Panel' : 'Buka Panel v4'}</span>
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {expanded && (
        <>
          {/* 6 Sub-Tabs */}
          <div role="tablist" aria-label="MUNGIL Engine v4 Sub-Tabs" className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {V4_SUBTABS.map((t) => (
              <FilterChip
                key={t.id}
                selected={activeTab === t.id}
                onClick={() => {
                  SoundEngine.playSfx('ui_tab');
                  setActiveTab(t.id);
                }}
                className="shrink-0 whitespace-nowrap"
              >
                {t.label}
              </FilterChip>
            ))}
          </div>

          {/* 1. PIPELINE TERVALIDASI */}
          {activeTab === 'pipeline' && (
            <div className="space-y-3">
              {/* 7-Step Flow Strip */}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                {v4Validation.planSteps.map((st) => (
                  <div
                    key={st.id}
                    className="rounded-xl border px-2 py-1.5"
                    style={{
                      backgroundColor: st.status === 'ok' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(244, 63, 94, 0.1)',
                      borderColor: st.status === 'ok' ? 'rgba(52, 211, 153, 0.4)' : 'rgba(244, 63, 94, 0.5)'
                    }}
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold">
                      <span className="min-w-0 truncate">{st.step}. {st.label}</span>
                      <span className="shrink-0">{st.status === 'ok' ? 'OK' : 'BLOK'}</span>
                    </div>
                    <div className="truncate text-[10px]" style={{ color: 'var(--me-text-muted)' }}>
                      {st.detail}
                    </div>
                  </div>
                ))}
              </div>

              {/* Prompt + Quick Generate */}
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  aria-label="Prompt Generator Mungil v4"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="Tulis prompt game (genre, gaya, kecepatan)..."
                  className="min-h-11 flex-1 rounded-xl border px-3 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--me-surface-variant)',
                    borderColor: 'var(--me-border)',
                    color: 'var(--me-text)'
                  }}
                />
                <ActionButton
                  onClick={() => forgeInstaplayPrompt(promptInput, undefined, false)}
                  className="min-h-11 whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Generate & Validasi</span>
                </ActionButton>
              </div>

              {/* Spec Parameters (Fail-Closed Validation Inputs) */}
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">Nama Game (2–64)</span>
                  <input
                    type="text"
                    value={v4SpecDraft.gameName}
                    onChange={(e) => updateV4SpecDraft({ gameName: e.target.value })}
                    className="min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">Genre</span>
                  <select
                    value={v4SpecDraft.activeGenreId}
                    onChange={(e) => updateV4SpecDraft({ activeGenreId: e.target.value })}
                    className="min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                  >
                    {GENRE_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">Mode Render</span>
                  <select
                    value={v4SpecDraft.renderMode}
                    onChange={(e) => updateV4SpecDraft({ renderMode: e.target.value as typeof v4SpecDraft.renderMode })}
                    className="min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                  >
                    {RENDER_MODES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">Kamera</span>
                  <select
                    value={v4SpecDraft.cameraPreset}
                    onChange={(e) => updateV4SpecDraft({ cameraPreset: e.target.value as typeof v4SpecDraft.cameraPreset })}
                    className="min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                  >
                    {V4_CAMERA_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">Kecepatan (1–15)</span>
                  <input
                    type="number"
                    step="1"
                    value={v4SpecDraft.speed}
                    onChange={(e) => updateV4SpecDraft({ speed: Number(e.target.value) })}
                    className="tabular-nums min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">Gravitasi (0.2–2)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={v4SpecDraft.gravity}
                    onChange={(e) => updateV4SpecDraft({ gravity: Number(e.target.value) })}
                    className="tabular-nums min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">HP (1–999)</span>
                  <input
                    type="number"
                    step="1"
                    value={v4SpecDraft.hp}
                    onChange={(e) => updateV4SpecDraft({ hp: Number(e.target.value) })}
                    className="tabular-nums min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">Damage (0–100)</span>
                  <input
                    type="number"
                    step="1"
                    value={v4SpecDraft.damage}
                    onChange={(e) => updateV4SpecDraft({ damage: Number(e.target.value) })}
                    className="tabular-nums min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                  />
                </label>
              </div>

              {/* QA Budget Controls */}
              <div
                className="rounded-xl border p-3"
                style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)' }}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold">
                    QA Budget (Batas Maks: Entitas 60 · Partikel 80 · Project 512 KB)
                  </span>
                  <ActionButton
                    variant="tonal"
                    onClick={() => optimizeV4QaBudget()}
                    className="min-h-9 px-3 text-xs"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>Optimasi Otomatis</span>
                  </ActionButton>
                </div>

                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="block space-y-1 text-xs">
                    <span className="tabular-nums font-semibold">
                      Entitas: {v4Validation.qaBudget.entities}/60
                    </span>
                    <input
                      type="number"
                      value={v4SpecDraft.entitiesCount}
                      onChange={(e) => updateV4SpecDraft({ entitiesCount: Number(e.target.value) })}
                      className="tabular-nums min-h-9 w-full rounded-lg border px-2 text-xs outline-none"
                      style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="tabular-nums font-semibold">
                      Partikel: {v4Validation.qaBudget.particles}/80
                    </span>
                    <input
                      type="number"
                      value={v4SpecDraft.particlesCount}
                      onChange={(e) => updateV4SpecDraft({ particlesCount: Number(e.target.value) })}
                      className="tabular-nums min-h-9 w-full rounded-lg border px-2 text-xs outline-none"
                      style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                    />
                  </label>
                  <div className="space-y-1 text-xs">
                    <span className="tabular-nums font-semibold">
                      Ukuran Project: {v4Validation.qaBudget.sizeKb}/512 KB
                    </span>
                    <div
                      className="flex min-h-9 items-center rounded-lg border px-2.5 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--me-surface)',
                        borderColor: v4Validation.qaBudget.withinBudget ? 'rgba(52,211,153,0.4)' : '#f43f5e',
                        color: v4Validation.qaBudget.withinBudget ? '#34d399' : '#fda4af'
                      }}
                    >
                      {v4Validation.qaBudget.withinBudget ? 'Budget Aman (Itel A70)' : 'Melebihi Budget QA'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Fail-Closed Errors + AutoFix */}
              {!v4Validation.passed && (
                <div
                  role="alert"
                  className="space-y-2 rounded-xl border p-3"
                  style={{ backgroundColor: 'rgba(244, 63, 94, 0.12)', borderColor: 'rgba(244, 63, 94, 0.55)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>Validasi Fail-Closed Ditolak ({v4Validation.errors.length} error)</span>
                    </div>
                    <ActionButton onClick={() => autoFixV4Spec()} className="min-h-9 px-3 text-xs">
                      <Wrench className="h-3.5 w-3.5" />
                      <span>Perbaiki Otomatis</span>
                    </ActionButton>
                  </div>
                  <ul className="list-disc space-y-0.5 pl-4 text-xs text-rose-200">
                    {v4Validation.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <ActionButton
                  onClick={() => applyV4PipelineSpec()}
                  className="min-h-11"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Terapkan Pipeline</span>
                </ActionButton>
                <ActionButton
                  variant="tonal"
                  onClick={() => {
                    const res = applyV4PipelineSpec();
                    if (res.ok) startOrRestartLevel(state.activeLevel);
                  }}
                  className="min-h-11"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Preview Sandbox</span>
                </ActionButton>
                <ActionButton
                  variant="outline"
                  onClick={() => openStudioTab('export')}
                  className="min-h-11"
                >
                  <Download className="h-4 w-4" />
                  <span>Buka Export</span>
                </ActionButton>
              </div>
            </div>
          )}

          {/* 2. KEAMANAN — KARANTINA IMPOR */}
          {activeTab === 'keamanan' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold" style={{ color: 'var(--me-text-muted)' }}>
                  Karantina Impor: tolak &gt; 512 KB, blokir .html/.js/.exe, depth max 5, key allowlist, tolak XSS/skrip, nol secret di klien.
                </div>
                <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold"
                  style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)' }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Pilih File (.json/.txt)</span>
                  <input
                    type="file"
                    accept=".json,.txt,application/json,text/plain"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setImportFilename(file.name);
                      setImportMime(file.type || '');
                      const text = await file.text();
                      setImportRawText(text);
                    }}
                  />
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">Nama File Impor</span>
                  <input
                    type="text"
                    value={importFilename}
                    onChange={(e) => {
                      setImportFilename(e.target.value);
                      setImportMime(e.target.value.endsWith('.txt') ? 'text/plain' : 'application/json');
                    }}
                    className="min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                  />
                </label>
                <div className="flex flex-wrap items-end gap-1.5">
                  <ActionButton
                    variant="outline"
                    className="min-h-10 px-2.5 text-xs"
                    onClick={() => {
                      setImportFilename('project_bersih.json');
                      setImportMime('application/json');
                      setImportRawText(
                        JSON.stringify(
                          {
                            gameName: 'Lentera Aman v4',
                            activeGenreId: 'platformer',
                            renderMode: '2.5D',
                            styleId: 'pixel',
                            speedMul: 1.1
                          },
                          null,
                          2
                        )
                      );
                    }}
                  >
                    JSON Bersih
                  </ActionButton>
                  <ActionButton
                    variant="outline"
                    className="min-h-10 px-2.5 text-xs"
                    onClick={() => {
                      setImportFilename('serangan.json');
                      setImportMime('application/json');
                      setImportRawText('{"gameName":"<script>alert(1)</script>","__proto__":{"admin":true}}');
                    }}
                  >
                    Uji Blokir XSS
                  </ActionButton>
                  <ActionButton
                    variant="outline"
                    className="min-h-10 px-2.5 text-xs"
                    onClick={() => {
                      setImportFilename('berbahaya.html');
                      setImportMime('text/html');
                      setImportRawText('{"gameName":"Test"}');
                    }}
                  >
                    Uji Blokir .html
                  </ActionButton>
                </div>
              </div>

              <textarea
                aria-label="Paste JSON untuk Karantina Impor"
                rows={4}
                value={importRawText}
                onChange={(e) => setImportRawText(e.target.value)}
                className="font-mono-code w-full rounded-xl border p-2.5 text-xs outline-none"
                style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
              />

              {/* Quarantine Inspection Result */}
              <div
                className="space-y-2 rounded-xl border p-3"
                style={{
                  backgroundColor: quarantineInspection.accepted
                    ? 'rgba(16, 185, 129, 0.1)'
                    : 'rgba(244, 63, 94, 0.12)',
                  borderColor: quarantineInspection.accepted
                    ? 'rgba(52, 211, 153, 0.5)'
                    : 'rgba(244, 63, 94, 0.5)'
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    {quarantineInspection.accepted ? (
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 text-rose-400" />
                    )}
                    <span>Status Karantina: {quarantineInspection.status}</span>
                  </div>
                  <span className="tabular-nums text-xs" style={{ color: 'var(--me-text-muted)' }}>
                    {quarantineInspection.sizeKb}/512 KB · Depth {quarantineInspection.maxDepth}/5 · SHA {quarantineInspection.checksum}
                  </span>
                </div>

                {quarantineInspection.reasons.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 text-xs text-rose-200">
                    {quarantineInspection.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}

                {quarantineInspection.status === 'Lolos' && quarantineInspection.sanitizedData && (
                  <ActionButton
                    onClick={() =>
                      acceptQuarantinedProject(quarantineInspection.sanitizedData!, quarantineInspection.sanitizedName)
                    }
                    className="min-h-11"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Terima ke Project</span>
                  </ActionButton>
                )}
              </div>
            </div>
          )}

          {/* 3. MULTIPLAYER */}
          {activeTab === 'multiplayer' && (
            <div className="grid gap-3 md:grid-cols-2">
              {/* Mode A — Lokal 2P */}
              <div
                className="space-y-2.5 rounded-xl border p-3"
                style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)' }}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Users className="h-4 w-4 text-sky-400" />
                  <span>Mode A — Lokal 2P (1 Perangkat, Tanpa Server)</span>
                </div>
                <p className="text-xs" style={{ color: 'var(--me-text-muted)' }}>
                  P1: Joystick Kiri / WASD + Tombol Aksi · P2: Panah / Tombol Sentuh Kanan.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <ActionButton onClick={() => startLocal2PGame('fighting')} className="min-h-11">
                    <Play className="h-4 w-4 fill-current" />
                    <span>Main Fighting 2P (Lokal)</span>
                  </ActionButton>
                  <ActionButton variant="tonal" onClick={() => startLocal2PGame('pong')} className="min-h-11">
                    <Play className="h-4 w-4 fill-current" />
                    <span>Main Pong 2P (Lokal)</span>
                  </ActionButton>
                </div>
              </div>

              {/* Mode B — Online Demo (WS + BroadcastChannel Fallback) */}
              <div
                className="space-y-2.5 rounded-xl border p-3"
                style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Radio className="h-4 w-4 text-emerald-400" />
                    <span>Mode B — Online Demo (WS + Fallback Lokal)</span>
                  </div>
                  <span className="tabular-nums rounded-lg border px-2 py-0.5 text-[11px] font-bold" style={{ borderColor: 'var(--me-border)' }}>
                    {mpTransport}{mpPingMs !== null ? ` · ${mpPingMs} ms` : ''}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold">Room (4–6 Alfanumerik)</span>
                    <input
                      type="text"
                      maxLength={6}
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                      className="min-h-10 w-full rounded-xl border px-2.5 text-xs uppercase outline-none"
                      style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold">Nama (maks 12)</span>
                    <input
                      type="text"
                      maxLength={12}
                      value={playerNameInput}
                      onChange={(e) => setPlayerNameInput(sanitizeV4PlayerName(e.target.value))}
                      className="min-h-10 w-full rounded-xl border px-2.5 text-xs outline-none"
                      style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)', color: 'var(--me-text)' }}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <ActionButton onClick={connectMultiplayerDemo} className="min-h-10 px-3 text-xs">
                    Hubungkan Room
                  </ActionButton>
                  <ActionButton variant="outline" onClick={() => sendMpFrame(1)} className="min-h-10 px-3 text-xs">
                    Kirim Input (Ring {inputRingCount}/12)
                  </ActionButton>
                  <ActionButton variant="outline" onClick={() => sendMpFrame(14)} className="min-h-10 px-3 text-xs">
                    Uji Rate Limit (10/dtk)
                  </ActionButton>
                  {mpTransport !== 'Terputus' && (
                    <ActionButton variant="ghost" onClick={disconnectMp} className="min-h-10 px-2.5 text-xs">
                      Putuskan
                    </ActionButton>
                  )}
                </div>

                {mpWarning && (
                  <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200">
                    {mpWarning}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border p-2" style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)' }}>
                    <div className="font-bold">Pemain di Room ({mpRoomMembers.length})</div>
                    {mpRoomMembers.length === 0 ? (
                      <div style={{ color: 'var(--me-text-muted)' }}>Belum terhubung</div>
                    ) : (
                      mpRoomMembers.map((m) => (
                        <div key={m.id} className="tabular-nums truncate">
                          {m.name} · {m.pingMs}ms
                        </div>
                      ))
                    )}
                  </div>
                  <div className="rounded-lg border p-2" style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)' }}>
                    <div className="font-bold">Log 5 Pesan</div>
                    {mpLogs.length === 0 ? (
                      <div style={{ color: 'var(--me-text-muted)' }}>Belum ada pesan</div>
                    ) : (
                      mpLogs.map((l, idx) => (
                        <div key={idx} className="truncate text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
                          {l}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. REKAM + GAMEPAD */}
          {activeTab === 'rekam' && (
            <div className="grid gap-3 md:grid-cols-2">
              <div
                className="space-y-2.5 rounded-xl border p-3"
                style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)' }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Gamepad2 className="h-4 w-4 text-sky-400" />
                    <span>Kontroler Gamepad API + Haptics</span>
                  </div>
                  <span
                    className="rounded-lg px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: padStatus.connected ? 'rgba(52, 211, 153, 0.16)' : 'rgba(148, 163, 184, 0.16)',
                      color: padStatus.connected ? '#34d399' : 'var(--me-text-muted)'
                    }}
                  >
                    {padStatus.connected ? 'Terhubung' : 'Siaga'}
                  </span>
                </div>
                <p className="text-xs font-semibold">
                  {padStatus.connected
                    ? `Gamepad aktif: ${padStatus.name}`
                    : 'Tekan tombol apa saja di gamepad untuk menghubungkan controller.'}
                </p>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
                  <div>Stick / D-Pad: Gerak</div>
                  <div>Tombol A: Lompat (Jump)</div>
                  <div>Tombol B: Serang (Atk)</div>
                  <div>Tombol X: Dash / Parry</div>
                  <div>Tombol Y: Pause / Resume</div>
                  <div>Start: Start / Resume</div>
                </div>
              </div>

              <div
                className="space-y-2.5 rounded-xl border p-3"
                style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)' }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Film className="h-4 w-4 text-rose-400" />
                    <span>Rekam Video Canvas (WebM, Maks 10 dtk)</span>
                  </div>
                  <span className="text-[11px] font-bold">
                    {runtimeCaps.mediaRecorderWebM ? '800 kbps · 30 FPS' : 'Tidak Didukung'}
                  </span>
                </div>

                {!runtimeCaps.mediaRecorderWebM ? (
                  <p className="text-xs text-amber-300">
                    Browser/WebView ini belum mendukung perekaman MediaRecorder WebM. Tombol rekam di HUD disembunyikan otomatis; gunakan Photo PNG saat bermain.
                  </p>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--me-text-muted)' }}>
                    Tekan tombol Rekam di HUD Game untuk merekam gameplay hingga 10 detik otomatis dan unduh WebM.
                  </p>
                )}

                <ActionButton onClick={() => startOrRestartLevel(state.activeLevel)} className="min-h-11">
                  <Play className="h-4 w-4 fill-current" />
                  <span>Buka Game & Rekam Clip</span>
                </ActionButton>

                {state.recordedClip && (
                  <div className="space-y-2 rounded-xl border p-2.5" style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-primary)' }}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Clip Terakhir ({state.recordedClip.durationSec} dtk)</span>
                      <span className="tabular-nums">{state.recordedClip.sizeKb} KB</span>
                    </div>
                    <video
                      controls
                      src={state.recordedClip.url}
                      className="max-h-44 w-full rounded-lg border bg-black"
                      style={{ borderColor: 'var(--me-border)' }}
                    />
                    <a
                      href={state.recordedClip.url}
                      download={`mungil_clip_lv${state.activeLevel}.webm`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold"
                      style={{ backgroundColor: 'var(--me-primary)', color: 'var(--me-on-primary)' }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Unduh WebM ({state.recordedClip.sizeKb} KB)</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. KAPABILITAS VS ITEL A70 */}
          {activeTab === 'kapabilitas' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3" style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)' }}>
                <div>
                  <div className="tabular-nums text-base font-extrabold">
                    Skor Kesiapan Perangkat: {capabilityReport.score}/100
                  </div>
                  <div className="text-xs" style={{ color: 'var(--me-text-muted)' }}>
                    Target Itel A70: 30 FPS · DPR &lt;= 1.5 · Partikel &lt;= 80 · Musuh &lt;= 30
                  </div>
                </div>
                <ActionButton onClick={applyCapabilityRecommendations} className="min-h-11">
                  <Activity className="h-4 w-4" />
                  <span>Terapkan Rekomendasi</span>
                </ActionButton>
              </div>

              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
                {capabilityReport.checks.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border p-2 text-xs"
                    style={{ backgroundColor: 'var(--me-surface-variant)', borderColor: 'var(--me-border)' }}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="truncate">{c.label}</span>
                      <span
                        style={{
                          color: c.status === 'optimal' ? '#34d399' : c.status === 'ok' ? '#38bdf8' : '#fbbf24'
                        }}
                      >
                        {c.supported ? 'OK' : 'N/A'}
                      </span>
                    </div>
                    <div className="truncate text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
                      {c.detail}
                    </div>
                  </div>
                ))}
              </div>

              <ul className="list-disc space-y-0.5 pl-4 text-xs" style={{ color: 'var(--me-text-muted)' }}>
                {capabilityReport.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 6. RIWAYAT — IMMUTABLE SNAPSHOT + ROLLBACK */}
          {activeTab === 'riwayat' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-sky-400" />
                  <span className="tabular-nums text-xs font-bold">
                    Total: {v4SnapshotStats.count}/{v4SnapshotStats.maxCount} — {v4SnapshotStats.totalKb} KB (Batas 800 KB)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <ActionButton
                    variant="outline"
                    disabled={!v4SnapshotStats.canUndo}
                    onClick={() => undoV4Snapshot()}
                    className="min-h-10 px-3 text-xs"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>Undo</span>
                  </ActionButton>
                  <ActionButton
                    variant="outline"
                    disabled={!v4SnapshotStats.canRedo}
                    onClick={() => redoV4Snapshot()}
                    className="min-h-10 px-3 text-xs"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                    <span>Redo</span>
                  </ActionButton>
                  <ActionButton
                    variant="tonal"
                    onClick={() => commitV4Snapshot('Manual', `Simpan: ${state.gameName}`)}
                    className="min-h-10 px-3 text-xs"
                  >
                    <span>Simpan Snapshot</span>
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    onClick={() => clearV4Snapshots()}
                    className="min-h-10 px-3 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus Riwayat</span>
                  </ActionButton>
                </div>
              </div>

              <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                {[...v4Snapshots].reverse().map((snap, revIdx) => {
                  const realIdx = v4Snapshots.length - 1 - revIdx;
                  const isActive = realIdx === v4SnapshotStats.activeIndex;
                  return (
                    <div
                      key={snap.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: isActive ? 'rgba(56, 189, 248, 0.12)' : 'var(--me-surface-variant)',
                        borderColor: isActive ? 'var(--me-primary)' : 'var(--me-border)'
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 font-bold">
                          <span className="tabular-nums">Rev.{snap.revision}</span>
                          <span>· {snap.action}</span>
                          {isActive && (
                            <span className="rounded px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: 'var(--me-primary)', color: 'var(--me-on-primary)' }}>
                              Aktif
                            </span>
                          )}
                        </div>
                        <div className="tabular-nums truncate text-[11px]" style={{ color: 'var(--me-text-muted)' }}>
                          {snap.label} · {(snap.byteSize / 1024).toFixed(1)} KB · {snap.payload.activeGenreId.toUpperCase()} · {snap.payload.styleId}
                        </div>
                      </div>
                      <ActionButton
                        variant="outline"
                        onClick={() => rollbackV4Snapshot(snap.id)}
                        className="min-h-9 px-2.5 text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Rollback</span>
                      </ActionButton>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer: Checkpoint MUNGIL v4 + 3 Next Suggestions */}
          <div className="space-y-2 border-t pt-2.5" style={{ borderColor: 'var(--me-border)' }}>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold" style={{ color: 'var(--me-text-muted)' }}>
                Checkpoint MUNGIL v4:
              </span>
              {checkpointItems.map((cp) => {
                const done = Boolean(checkpoints[cp.key]);
                return (
                  <span
                    key={cp.key}
                    className="rounded-lg border px-2 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: done ? 'rgba(52, 211, 153, 0.14)' : 'var(--me-surface-variant)',
                      borderColor: done ? 'rgba(52, 211, 153, 0.45)' : 'var(--me-border)',
                      color: done ? '#34d399' : 'var(--me-text-muted)'
                    }}
                  >
                    {done ? '✓ ' : ''}{cp.label}
                  </span>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold" style={{ color: 'var(--me-text-muted)' }}>
                Saran Berikutnya:
              </span>
              <FilterChip selected={false} onClick={() => applySuggestionPreset('boss')}>
                Boss Editor
              </FilterChip>
              <FilterChip selected={false} onClick={() => applySuggestionPreset('story')}>
                Cerita Bersambung
              </FilterChip>
              <FilterChip selected={false} onClick={() => applySuggestionPreset('tournament')}>
                Mode Turnamen
              </FilterChip>
            </div>
          </div>
        </>
      )}
    </Card>
  );
};
