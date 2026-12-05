import React, { useEffect, useRef, useState } from 'react';
import { Activity, Camera, Car, Film, Pause, Play, RefreshCw, Video, Wrench, X } from 'lucide-react';
import { GameCanvasRenderers } from '../canvas/gameCanvasRenderers';
import { FramePacingProbe, FramePacingReport } from '../engine/architecture12Layers';
import { ArtStyles } from '../engine/artStyles';
import { GameSimulation } from '../engine/gameSimulation';
import { SimConfig, SimEvent, SimInput } from '../engine/gameSimulationData';
import { I18n } from '../engine/i18n';
import { QolbuConstants } from '../engine/qolbuCore';
import { SoundEngine } from '../engine/soundEngine';
import { useEngineStore } from '../state/useEngineStore';
import { RacingGarageModal } from './RacingGarageModal';
import { ActionButton } from './ui/Primitives';

function findFirstConnectedGamepad(pads: ArrayLike<Gamepad | null> | null): Gamepad | null {
  if (!pads) return null;
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (pad?.connected) return pad;
  }
  return null;
}

const VirtualJoystick: React.FC<{
  diameterPx: number;
  deadzone: number;
  opacity: number;
  onMove: (dx: number, dy: number) => void;
}> = ({ diameterPx, deadzone, opacity, onMove }) => {
  const knobRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number; maxR: number }>({ x: 0, y: 0, maxR: 1 });

  const setKnobTransform = (cx: number, cy: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    }
  };

  const updateFromClient = (clientX: number, clientY: number) => {
    const { x, y, maxR } = centerRef.current;
    const dx = clientX - x;
    const dy = clientY - y;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR ? maxR / dist : 1;
    const cx = dx * scale;
    const cy = dy * scale;
    setKnobTransform(cx, cy);
    const nx = Math.max(-1, Math.min(1, cx / maxR));
    const ny = Math.max(-1, Math.min(1, cy / maxR));
    onMove(Math.abs(nx) < deadzone ? 0 : nx, Math.abs(ny) < deadzone ? 0 : ny);
  };

  const reset = () => {
    activePointerId.current = null;
    setKnobTransform(0, 0);
    onMove(0, 0);
  };

  return (
    <div
      role="slider"
      aria-label="Virtual Joystick"
      aria-valuenow={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        activePointerId.current = e.pointerId;
        const rect = e.currentTarget.getBoundingClientRect();
        centerRef.current = {
          x: rect.left + rect.width * 0.5,
          y: rect.top + rect.height * 0.5,
          maxR: rect.width * 0.38
        };
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current === e.pointerId) {
          updateFromClient(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        if (activePointerId.current === e.pointerId) reset();
      }}
      onPointerCancel={(e) => {
        if (activePointerId.current === e.pointerId) reset();
      }}
      onLostPointerCapture={() => reset()}
      className="relative flex touch-none items-center justify-center rounded-full border-2 select-none"
      style={{
        width: `${diameterPx}px`,
        height: `${diameterPx}px`,
        opacity,
        backgroundColor: 'rgba(11, 18, 33, 0.55)',
        borderColor: 'rgba(56, 189, 248, 0.78)'
      }}
    >
      <div
        ref={knobRef}
        className="pointer-events-none rounded-full"
        style={{
          width: `${Math.round(diameterPx * 0.42)}px`,
          height: `${Math.round(diameterPx * 0.42)}px`,
          transform: 'translate3d(0px, 0px, 0)',
          backgroundColor: 'rgba(56, 189, 248, 0.92)'
        }}
      />
    </div>
  );
};

const ActionTouchButton: React.FC<{
  label: string;
  color: string;
  sizePx: number;
  showLabel: boolean;
  onTrigger: () => void;
}> = ({ label, color, sizePx, showLabel, onTrigger }) => {
  const safeSize = Math.max(48, sizePx);
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        onTrigger();
      }}
      onClick={(e) => {
        if (e.detail === 0) onTrigger();
      }}
      className="flex cursor-pointer touch-none items-center justify-center rounded-full text-[11px] font-extrabold shadow-md transition-transform active:scale-90 select-none"
      style={{
        width: `${safeSize}px`,
        height: `${safeSize}px`,
        backgroundColor: color,
        color: '#090f1d'
      }}
    >
      {showLabel ? label : label.slice(0, 1)}
    </button>
  );
};

export const GameShellScreen: React.FC = () => {
  const {
    state,
    runtimeCaps,
    activeWorldRef,
    openStudioTab,
    backToLanding,
    startOrRestartLevel,
    pauseGame,
    resumeGame,
    syncWorldEventsAndHud,
    triggerPotion,
    chooseVnOption,
    saveProgress,
    loadProgress,
    setRecordedClip,
    markV4Checkpoint,
    cycleRacingCamera,
    showBanner
  } = useEngineStore();

  const tr = I18n.t(state.lang);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const probeRef = useRef<FramePacingProbe>(new FramePacingProbe(120));

  const [showProfiler, setShowProfiler] = useState(false);
  const [showGarageModal, setShowGarageModal] = useState(false);
  const [profilerStats, setProfilerStats] = useState<FramePacingReport>(() => probeRef.current.getReport());
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [recordingClip, setRecordingClip] = useState(false);
  const [recordElapsedSec, setRecordElapsedSec] = useState(0);
  const [showClipPreview, setShowClipPreview] = useState(false);
  const [activeInputKind, setActiveInputKind] = useState<'Sentuh' | 'Keyboard' | 'Gamepad'>('Sentuh');
  const [gamepadInfo, setGamepadInfo] = useState<{ connected: boolean; name: string }>({
    connected: false,
    name: ''
  });
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordStopTimerRef = useRef<number | null>(null);
  const recordStartMsRef = useRef<number>(0);

  // Zero-allocation simulation refs (Keyboard + Touch + HTML5 Gamepad + Local 2P)
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const keyStateRef = useRef({ left: false, right: false, up: false, down: false });
  const p2KeyStateRef = useRef({ left: false, right: false, up: false, down: false });
  const p2TouchMoveRef = useRef({ x: 0, y: 0 });
  const padMoveRef = useRef({ x: 0, y: 0 });
  const prevPadButtonsRef = useRef<{
    jump: boolean;
    atk: boolean;
    dash: boolean;
    pause: boolean;
    start: boolean;
    potion: boolean;
  }>({
    jump: false,
    atk: false,
    dash: false,
    pause: false,
    start: false,
    potion: false
  });
  const queuedRef = useRef({
    jumpPressed: false,
    jumpHoldFrames: 0,
    attackPressed: false,
    dashPressed: false,
    burstPressed: false,
    p2AttackPressed: false,
    p2DashPressed: false
  });
  const racingHoldRef = useRef({
    gas: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    nitro: false
  });
  const showGarageRef = useRef(false);
  showGarageRef.current = showGarageModal;
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const vibe = (ms = 12) => {
    if (state.touchConfig.haptics && typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(ms);
    }
  };

  // Listen for Gamepad connect/disconnect events
  useEffect(() => {
    const syncConnected = () => {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
      const pads = navigator.getGamepads();
      const first = findFirstConnectedGamepad(pads);
      if (first) {
        setGamepadInfo({ connected: true, name: first.id || 'Gamepad' });
        markV4Checkpoint('gamepad', true);
      }
    };
    const onPadConnect = (e: GamepadEvent) => {
      setGamepadInfo({ connected: true, name: e.gamepad.id || 'Gamepad' });
      setActiveInputKind('Gamepad');
      markV4Checkpoint('gamepad', true);
      showBanner(`Gamepad terhubung: ${e.gamepad.id || 'Controller'}`);
    };
    const onPadDisconnect = () => {
      setGamepadInfo({ connected: false, name: '' });
    };
    syncConnected();
    window.addEventListener('gamepadconnected', onPadConnect);
    window.addEventListener('gamepaddisconnected', onPadDisconnect);
    return () => {
      window.removeEventListener('gamepadconnected', onPadConnect);
      window.removeEventListener('gamepaddisconnected', onPadDisconnect);
    };
  }, [markV4Checkpoint, showBanner]);

  useEffect(() => {
    SoundEngine.setMaxVoices(state.deviceProfile.activeTier === 'eco' ? 6 : 12);
  }, [state.deviceProfile.activeTier]);

  // Recording elapsed timer (max 10s)
  useEffect(() => {
    if (!recordingClip) {
      setRecordElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => {
      const sec = Math.min(10, Math.max(1, Math.ceil((Date.now() - recordStartMsRef.current) / 1000)));
      setRecordElapsedSec(sec);
    }, 250);
    return () => window.clearInterval(id);
  }, [recordingClip]);

  // Clear stuck inputs on blur or tab switch; pause probe cleanly
  useEffect(() => {
    const clearInputs = () => {
      keyStateRef.current.left = false;
      keyStateRef.current.right = false;
      keyStateRef.current.up = false;
      keyStateRef.current.down = false;
      p2KeyStateRef.current.left = false;
      p2KeyStateRef.current.right = false;
      p2KeyStateRef.current.up = false;
      p2KeyStateRef.current.down = false;
      touchMoveRef.current.x = 0;
      touchMoveRef.current.y = 0;
      p2TouchMoveRef.current.x = 0;
      p2TouchMoveRef.current.y = 0;
      racingHoldRef.current.gas = false;
      racingHoldRef.current.brake = false;
      racingHoldRef.current.left = false;
      racingHoldRef.current.right = false;
      racingHoldRef.current.drift = false;
      racingHoldRef.current.nitro = false;
      probeRef.current.markPaused();
    };
    const onVisibility = () => {
      if (document.hidden) {
        clearInputs();
        SoundEngine.suspend();
      } else {
        SoundEngine.resume();
        if (latestStateRef.current.shellState === 'PLAYING') {
          SoundEngine.startTracker(latestStateRef.current.activeLevel);
        }
      }
    };
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Keyboard bindings including Title Enter/Space launch & Local 2P split keys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;

      if (latestStateRef.current.shellState === 'TITLE') {
        if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur?.();
          startOrRestartLevel(latestStateRef.current.activeLevel, null, 'off');
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (showGarageRef.current) {
          setShowGarageModal(false);
          if (latestStateRef.current.shellState === 'PAUSED') resumeGame();
          return;
        }
        if (photoPreviewUrl) {
          setPhotoPreviewUrl(null);
          resumeGame();
          return;
        }
        racingHoldRef.current.gas = false;
        racingHoldRef.current.brake = false;
        racingHoldRef.current.left = false;
        racingHoldRef.current.right = false;
        racingHoldRef.current.drift = false;
        racingHoldRef.current.nitro = false;
        if (latestStateRef.current.shellState === 'PLAYING') pauseGame();
        else if (latestStateRef.current.shellState === 'PAUSED') resumeGame();
        return;
      }

      if (latestStateRef.current.shellState !== 'PLAYING' || showGarageRef.current) return;
      setActiveInputKind('Keyboard');
      const ioCfg = latestStateRef.current.editorConfig.io;
      const is2P = Boolean(latestStateRef.current.local2pMode);
      const isRacingKey = latestStateRef.current.activeGenreId === 'racing';

      if (isRacingKey) {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === ioCfg.moveLeftKey) racingHoldRef.current.left = true;
        if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === ioCfg.moveRightKey) racingHoldRef.current.right = true;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') racingHoldRef.current.gas = true;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') racingHoldRef.current.brake = true;
        if (e.code === 'Space') {
          e.preventDefault();
          racingHoldRef.current.drift = true;
        }
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK' || e.code === ioCfg.dashKey) {
          racingHoldRef.current.nitro = true;
        }
        if (e.code === 'KeyV' && !e.repeat) {
          const nextCam = cycleRacingCamera();
          showBanner(`Kamera Balap: ${nextCam.toUpperCase()}`);
        }
        return;
      }

      if (is2P) {
        if (e.code === 'KeyA') keyStateRef.current.left = true;
        if (e.code === 'KeyD') keyStateRef.current.right = true;
        if (e.code === 'KeyW') {
          keyStateRef.current.up = true;
          if (!e.repeat) {
            queuedRef.current.jumpPressed = true;
            queuedRef.current.jumpHoldFrames = 8;
          }
        }
        if (e.code === 'KeyS') keyStateRef.current.down = true;
        if (e.code === 'ArrowLeft') p2KeyStateRef.current.left = true;
        if (e.code === 'ArrowRight') p2KeyStateRef.current.right = true;
        if (e.code === 'ArrowUp') p2KeyStateRef.current.up = true;
        if (e.code === 'ArrowDown') p2KeyStateRef.current.down = true;
        if ((e.code === 'Enter' || e.code === 'Period') && !e.repeat) queuedRef.current.p2AttackPressed = true;
        if ((e.code === 'Slash' || e.code === 'ShiftRight') && !e.repeat) queuedRef.current.p2DashPressed = true;
        if (e.code === 'KeyF' && !e.repeat) queuedRef.current.attackPressed = true;
        if (e.code === 'KeyG' && !e.repeat) queuedRef.current.dashPressed = true;
      } else {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === ioCfg.moveLeftKey) keyStateRef.current.left = true;
        if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === ioCfg.moveRightKey) keyStateRef.current.right = true;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          keyStateRef.current.up = true;
          if (!e.repeat) {
            queuedRef.current.jumpPressed = true;
            queuedRef.current.jumpHoldFrames = 8;
          }
        }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') keyStateRef.current.down = true;
      }

      if (e.code === 'Space' || e.code === ioCfg.jumpKey) {
        e.preventDefault();
        if (!e.repeat) {
          queuedRef.current.jumpPressed = true;
          queuedRef.current.jumpHoldFrames = 8;
        }
      }
      if ((e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === ioCfg.attackKey) && !e.repeat) queuedRef.current.attackPressed = true;
      if ((e.code === 'KeyK' || e.code === 'KeyX' || e.code === ioCfg.dashKey) && !e.repeat) queuedRef.current.dashPressed = true;
      if ((e.code === 'KeyL' || e.code === 'KeyC' || e.code === ioCfg.burstKey) && !e.repeat) queuedRef.current.burstPressed = true;
      if ((e.code === 'KeyH' || e.code === ioCfg.potionKey) && !e.repeat) triggerPotion();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const ioCfg = latestStateRef.current.editorConfig.io;
      const is2P = Boolean(latestStateRef.current.local2pMode);
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === ioCfg.moveLeftKey) racingHoldRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === ioCfg.moveRightKey) racingHoldRef.current.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') racingHoldRef.current.gas = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') racingHoldRef.current.brake = false;
      if (e.code === 'Space') racingHoldRef.current.drift = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK' || e.code === ioCfg.dashKey) {
        racingHoldRef.current.nitro = false;
      }

      if (is2P) {
        if (e.code === 'KeyA') keyStateRef.current.left = false;
        if (e.code === 'KeyD') keyStateRef.current.right = false;
        if (e.code === 'KeyW') keyStateRef.current.up = false;
        if (e.code === 'KeyS') keyStateRef.current.down = false;
        if (e.code === 'ArrowLeft') p2KeyStateRef.current.left = false;
        if (e.code === 'ArrowRight') p2KeyStateRef.current.right = false;
        if (e.code === 'ArrowUp') p2KeyStateRef.current.up = false;
        if (e.code === 'ArrowDown') p2KeyStateRef.current.down = false;
      } else {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === ioCfg.moveLeftKey) keyStateRef.current.left = false;
        if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === ioCfg.moveRightKey) keyStateRef.current.right = false;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') keyStateRef.current.up = false;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') keyStateRef.current.down = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [pauseGame, resumeGame, triggerPotion, startOrRestartLevel, photoPreviewUrl, cycleRacingCamera, showBanner]);

  // Fixed-timestep simulation + canvas draw loop with throttled ~10Hz HUD React sync
  useEffect(() => {
    let rafId = 0;
    let idleTimer: number | null = null;
    let lastMs = performance.now();
    let lastDrawMs = 0;
    let accum = 0;
    let fpsFrames = 0;
    let fpsTimer = 0;
    let lastHudSyncMs = 0;
    let lastHudSig = '';
    let lastStaticDrawSig = '';
    let currentFps = latestStateRef.current.deviceProfile.targetFps;
    const cfg: SimConfig = {
      physicsMode: latestStateRef.current.physicsMode,
      renderMode: latestStateRef.current.renderMode,
      weather: latestStateRef.current.weather,
      practiceMode: latestStateRef.current.practiceMode,
      speedMul: latestStateRef.current.speedMul,
      gravityMul: latestStateRef.current.gravityMul,
      eventRules: latestStateRef.current.eventRules,
      editorConfig: latestStateRef.current.editorConfig
    };
    const input: SimInput = {
      moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: false,
      attackPressed: false, dashPressed: false, burstPressed: false,
      p2MoveX: 0, p2MoveY: 0, p2AttackPressed: false, p2DashPressed: false
    };
    const allEvents: SimEvent[] = [];
    const stepEvents: SimEvent[] = [];

    const scheduleNextTick = () => {
      if (document.hidden) {
        idleTimer = window.setTimeout(() => tick(performance.now()), 500);
      } else if (latestStateRef.current.shellState === 'PLAYING') {
        rafId = requestAnimationFrame(tick);
      } else {
        // Title, pause and result screens need only low-rate gamepad polling.
        idleTimer = window.setTimeout(() => tick(performance.now()), 100);
      }
    };

    const drawCanvas = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const cur = latestStateRef.current;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const dpr =
        Math.min(window.devicePixelRatio || 1, cur.deviceProfile.dprCap) *
        Math.max(0.6, Math.min(1, cur.deviceProfile.dynamicScale));
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const activeStyle = ArtStyles.getStyleSpec(cur.styleId, cur.customPalettes);
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      GameCanvasRenderers.drawGameWorld(
        ctx,
        rect.width,
        rect.height,
        activeWorldRef.current,
        activeStyle,
        cur.renderMode,
        cur.weather,
        cur.physicsDebug,
        cur.styleOverrides,
        cur.hybridMode,
        cur.perspectiveConnector,
        cur.editorConfig
      );
      ctx.restore();
    };

    const tick = (nowMs: number) => {
      if (document.hidden) {
        probeRef.current.markPaused();
        scheduleNextTick();
        return;
      }
      const cur = latestStateRef.current;
      const rawDt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      if (cur.shellState === 'PLAYING') {
        lastStaticDrawSig = '';
        probeRef.current.record(nowMs);
        const fixedDt = cur.deviceProfile.targetFps <= 35 ? 1 / 30 : 1 / 60;
        const minDrawIntervalMs = 1000 / Math.max(24, cur.deviceProfile.targetFps);
        accum += rawDt;
        fpsFrames++;
        fpsTimer += rawDt;
        if (fpsTimer >= 0.5) {
          currentFps = Math.max(1, Math.min(120, Math.round(fpsFrames / fpsTimer)));
          fpsFrames = 0;
          fpsTimer = 0;
          if (showProfiler) {
            setProfilerStats(probeRef.current.getReport());
          }
        }

        cfg.physicsMode = cur.physicsMode;
        cfg.renderMode = cur.renderMode;
        cfg.weather = cur.weather;
        cfg.practiceMode = cur.practiceMode;
        cfg.speedMul = cur.speedMul;
        cfg.gravityMul = cur.gravityMul;
        cfg.eventRules = cur.eventRules;
        cfg.editorConfig = cur.editorConfig;

        let steps = 0;
        allEvents.length = 0;

        // Poll standard HTML5 Gamepad controller (A=Jump, B=Atk, X=Dash, Y=Pause, Start=Start/Resume)
        if (cur.editorConfig.io.autoPollGamepad && typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
          const pads = navigator.getGamepads();
          const gp = findFirstConnectedGamepad(pads);
          if (gp) {
            const dz = cur.editorConfig.io.gamepadDeadzone ?? cur.touchConfig.deadzone;
            const dpadX = (gp.buttons[15]?.pressed ? 1 : 0) - (gp.buttons[14]?.pressed ? 1 : 0);
            const dpadY = (gp.buttons[13]?.pressed ? 1 : 0) - (gp.buttons[12]?.pressed ? 1 : 0);
            const stickX = Math.abs(gp.axes[0] ?? 0) > dz ? gp.axes[0] : 0;
            const stickY = Math.abs(gp.axes[1] ?? 0) > dz ? gp.axes[1] : 0;
            padMoveRef.current.x = Math.max(-1, Math.min(1, dpadX !== 0 ? dpadX : stickX));
            padMoveRef.current.y = Math.max(-1, Math.min(1, dpadY !== 0 ? dpadY : stickY));

            const jumpDown = Boolean(gp.buttons[0]?.pressed); // A
            const atkDown = Boolean(gp.buttons[1]?.pressed); // B
            const dashDown = Boolean(gp.buttons[2]?.pressed); // X
            const pauseDown = Boolean(gp.buttons[3]?.pressed); // Y
            const startDown = Boolean(gp.buttons[9]?.pressed); // Start
            const potDown = Boolean(gp.buttons[5]?.pressed);

            const anyActive =
              Math.abs(padMoveRef.current.x) > 0 ||
              Math.abs(padMoveRef.current.y) > 0 ||
              jumpDown ||
              atkDown ||
              dashDown ||
              pauseDown ||
              startDown;
            if (anyActive) {
              setActiveInputKind('Gamepad');
              markV4Checkpoint('gamepad', true);
            }

            const prev = prevPadButtonsRef.current;
            if (jumpDown && !prev.jump) {
              queuedRef.current.jumpPressed = true;
              queuedRef.current.jumpHoldFrames = 8;
            }
            if (atkDown && !prev.atk) queuedRef.current.attackPressed = true;
            if (dashDown && !prev.dash) queuedRef.current.dashPressed = true;
            if (pauseDown && !prev.pause) pauseGame();
            if (startDown && !prev.start) pauseGame();
            if (potDown && !prev.potion) triggerPotion();

            prev.jump = jumpDown;
            prev.atk = atkDown;
            prev.dash = dashDown;
            prev.pause = pauseDown;
            prev.start = startDown;
            prev.potion = potDown;
          } else {
            padMoveRef.current.x = 0;
            padMoveRef.current.y = 0;
          }
        } else {
          padMoveRef.current.x = 0;
          padMoveRef.current.y = 0;
        }

        while (accum >= fixedDt && steps < QolbuConstants.MAX_CATCHUP_STEPS) {
          const isRacingSim = cur.activeGenreId === 'racing' && Boolean(activeWorldRef.current.racingRuntime);
          if (isRacingSim) {
            const rh = racingHoldRef.current;
            const rkx = (rh.right ? 1 : 0) - (rh.left ? 1 : 0);
            const rky = (rh.brake ? 1 : 0) - (rh.gas ? 1 : 0);
            input.moveX =
              Math.abs(rkx) > 0
                ? rkx
                : Math.abs(padMoveRef.current.x) > 0
                  ? padMoveRef.current.x
                  : touchMoveRef.current.x;
            input.moveY =
              Math.abs(rky) > 0
                ? rky
                : Math.abs(padMoveRef.current.y) > 0
                  ? padMoveRef.current.y
                  : touchMoveRef.current.y;
            input.jumpPressed = queuedRef.current.jumpPressed;
            input.jumpHeld = rh.drift || queuedRef.current.jumpHoldFrames > 0;
            input.attackPressed = false;
            input.dashPressed = rh.nitro || queuedRef.current.dashPressed;
            input.burstPressed = queuedRef.current.burstPressed;
          } else {
            const kx = (keyStateRef.current.right ? 1 : 0) - (keyStateRef.current.left ? 1 : 0);
            const ky = (keyStateRef.current.down ? 1 : 0) - (keyStateRef.current.up ? 1 : 0);
            const mx =
              Math.abs(kx) > 0
                ? kx
                : Math.abs(padMoveRef.current.x) > 0
                  ? padMoveRef.current.x
                  : touchMoveRef.current.x;
            const my =
              Math.abs(ky) > 0
                ? ky
                : Math.abs(padMoveRef.current.y) > 0
                  ? padMoveRef.current.y
                  : touchMoveRef.current.y;

            input.moveX = mx;
            input.moveY = my;
            input.jumpPressed = queuedRef.current.jumpPressed;
            input.jumpHeld = queuedRef.current.jumpHoldFrames > 0;
            input.attackPressed = queuedRef.current.attackPressed;
            input.dashPressed = queuedRef.current.dashPressed;
            input.burstPressed = queuedRef.current.burstPressed;
          }

          const p2kx = (p2KeyStateRef.current.right ? 1 : 0) - (p2KeyStateRef.current.left ? 1 : 0);
          const p2ky = (p2KeyStateRef.current.down ? 1 : 0) - (p2KeyStateRef.current.up ? 1 : 0);
          const p2mx = Math.abs(p2kx) > 0 ? p2kx : p2TouchMoveRef.current.x;
          const p2my = Math.abs(p2ky) > 0 ? p2ky : p2TouchMoveRef.current.y;
          input.p2MoveX = p2mx;
          input.p2MoveY = p2my;
          input.p2AttackPressed = queuedRef.current.p2AttackPressed;
          input.p2DashPressed = queuedRef.current.p2DashPressed;
          queuedRef.current.jumpPressed = false;
          if (queuedRef.current.jumpHoldFrames > 0) queuedRef.current.jumpHoldFrames--;
          queuedRef.current.attackPressed = false;
          queuedRef.current.dashPressed = false;
          queuedRef.current.burstPressed = false;
          queuedRef.current.p2AttackPressed = false;
          queuedRef.current.p2DashPressed = false;

          GameSimulation.stepGameWorld(activeWorldRef.current, input, fixedDt, cfg, cur.aiMode, stepEvents);
          for (let eventIndex = 0; eventIndex < stepEvents.length; eventIndex++) {
            allEvents.push(stepEvents[eventIndex]);
          }
          accum -= fixedDt;
          steps++;
        }

        const wRef = activeWorldRef.current;
        const rRt = wRef.racingRuntime;
        const hudSig = rRt
          ? `R|${rRt.currentLap}|${rRt.playerPosition}|${wRef.speedKmh}|${rRt.driftScore}|${Math.round(rRt.nitro)}|${rRt.camera}|${rRt.status}|${currentFps}`
          : `${wRef.level}|${wRef.player.hp}|${wRef.p2Player?.hp ?? 0}|${wRef.pongBall?.p1Score ?? 0}:${wRef.pongBall?.p2Score ?? 0}|${Math.floor(wRef.player.energy)}|${wRef.shardsTotal}|${wRef.coinsTotal}|${wRef.score}|${wRef.gateUnlocked}|${wRef.vnStep}|${currentFps}`;
        const discreteChange = allEvents.length > 0 || wRef.status !== 'playing';
        if (discreteChange || (hudSig !== lastHudSig && nowMs - lastHudSyncMs >= 160)) {
          lastHudSyncMs = nowMs;
          lastHudSig = hudSig;
          syncWorldEventsAndHud(allEvents, currentFps);
        }

        if (nowMs - lastDrawMs >= minDrawIntervalMs - 2) {
          lastDrawMs = nowMs;
          drawCanvas();
        }
      } else {
        // Also allow Gamepad Y/Start when paused or on title screen
        if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
          const pads = navigator.getGamepads();
          const gp = findFirstConnectedGamepad(pads);
          if (gp) {
            const startDown = Boolean(gp.buttons[9]?.pressed);
            const yDown = Boolean(gp.buttons[3]?.pressed);
            const prev = prevPadButtonsRef.current;
            if ((startDown && !prev.start) || (yDown && !prev.pause && cur.shellState === 'PAUSED')) {
              if (cur.shellState === 'TITLE') startOrRestartLevel(cur.activeLevel, null, 'off');
              else if (cur.shellState === 'PAUSED') resumeGame();
            }
            prev.start = startDown;
            prev.pause = yDown;
          }
        }
        probeRef.current.markPaused();
        const canvas = canvasRef.current;
        const cw = canvas?.clientWidth ?? 0;
        const ch = canvas?.clientHeight ?? 0;
        const staticSig = `${cur.shellState}|${cur.activeLevel}|${cur.styleId}|${cur.renderMode}|${cur.weather}|${cw}x${ch}`;
        if (staticSig !== lastStaticDrawSig) {
          lastStaticDrawSig = staticSig;
          drawCanvas();
        }
      }

      scheduleNextTick();
    };

    scheduleNextTick();
    return () => {
      cancelAnimationFrame(rafId);
      if (idleTimer !== null) window.clearTimeout(idleTimer);
    };
  }, [activeWorldRef, syncWorldEventsAndHud, showProfiler, markV4Checkpoint, pauseGame, resumeGame, startOrRestartLevel, triggerPotion]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    return () => {
      if (recordStopTimerRef.current !== null) {
        window.clearTimeout(recordStopTimerRef.current);
        recordStopTimerRef.current = null;
      }
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          // The recorder may already have stopped during unmount.
        }
        recorder.stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
      }
    };
  }, []);

  const capturePhotoFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    pauseGame();
    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          showBanner('Photo capture unavailable in this browser.');
          return;
        }
        const url = URL.createObjectURL(blob);
        if (!canvasRef.current) {
          URL.revokeObjectURL(url);
          return;
        }
        setPhotoPreviewUrl(url);
        SoundEngine.playSfx('ui_chime');
      }, 'image/png');
    } catch {
      showBanner('Photo capture unavailable in this browser.');
    }
  };

  const toggleClipCapture = () => {
    if (recordingClip && recorderRef.current) {
      if (recordStopTimerRef.current !== null) {
        window.clearTimeout(recordStopTimerRef.current);
        recordStopTimerRef.current = null;
      }
      recorderRef.current.stop();
      setRecordingClip(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !('captureStream' in canvas)) {
      showBanner('Rekam video WebM tidak didukung di browser ini — gunakan Photo PNG.');
      return;
    }
    let captureStream: MediaStream | null = null;
    try {
      const stream = canvas.captureStream(30);
      captureStream = stream;
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
          ? 'video/webm;codecs=vp8'
          : 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 800_000 });
      const chunks: BlobPart[] = [];
      recordStartMsRef.current = Date.now();
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        if (recordStopTimerRef.current !== null) {
          window.clearTimeout(recordStopTimerRef.current);
          recordStopTimerRef.current = null;
        }
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: mime });
          const sizeKb = Number((blob.size / 1024).toFixed(1));
          const durationSec = Math.min(10, Math.max(1, Math.round((Date.now() - recordStartMsRef.current) / 1000)));
          const url = URL.createObjectURL(blob);
          setRecordedClip({
            url,
            sizeKb,
            mimeType: mime,
            durationSec,
            timestamp: new Date().toISOString()
          });
          setShowClipPreview(true);
          showBanner(`Clip WebM selesai (${sizeKb} KB · ${durationSec} dtk)!`);
        }
        stream.getTracks().forEach((track) => track.stop());
        if (recorderRef.current === rec) recorderRef.current = null;
        setRecordingClip(false);
      };
      recorderRef.current = rec;
      rec.start(250);
      setRecordingClip(true);
      setShowClipPreview(false);
      setRecordElapsedSec(1);
      SoundEngine.playSfx('ui_toggle');
      recordStopTimerRef.current = window.setTimeout(() => {
        if (recorderRef.current && recorderRef.current.state === 'recording') {
          recorderRef.current.stop();
        }
      }, 10_000);
    } catch {
      captureStream?.getTracks().forEach((track) => track.stop());
      if (recorderRef.current?.state === 'inactive') recorderRef.current = null;
      showBanner('Gagal memulai perekaman MediaRecorder canvas.');
    }
  };

  const downloadCapturedPhoto = () => {
    if (!photoPreviewUrl) return;
    const a = document.createElement('a');
    a.href = photoPreviewUrl;
    a.download = `mungil_photo_lv${state.activeLevel}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showBanner('Saved Photo Mode PNG!');
  };

  const downloadRecordedClip = () => {
    const clip = state.recordedClip;
    if (!clip) return;
    const a = document.createElement('a');
    a.href = clip.url;
    a.download = `mungil_clip_lv${state.activeLevel}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showBanner(`Unduh WebM (${clip.sizeKb} KB)!`);
  };

  const hud = state.hud;
  const vn = hud.vnDialog;
  const cfg = state.touchConfig;
  const joyLeft = cfg.joystickSide !== 'right';
  const canRecordVideo = runtimeCaps.mediaRecorderWebM;
  const isRacingMode = state.activeGenreId === 'racing' && Boolean(hud.raceTotalLaps);
  const isLocal2p = Boolean(state.local2pMode && (state.activeGenreId === 'fighting' || state.activeGenreId === 'pong'));

  const bindRacingHoldButton = (field: 'gas' | 'brake' | 'left' | 'right' | 'drift' | 'nitro') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setActiveInputKind('Sentuh');
      racingHoldRef.current[field] = true;
    },
    onPointerUp: () => {
      racingHoldRef.current[field] = false;
    },
    onPointerCancel: () => {
      racingHoldRef.current[field] = false;
    },
    onLostPointerCapture: () => {
      racingHoldRef.current[field] = false;
    }
  });

  return (
    <div
      className="relative h-[100dvh] w-full overflow-hidden select-none"
      style={{ backgroundColor: 'var(--me-bg)', color: 'var(--me-text)' }}
    >
      {/* Live Game Stage Canvas */}
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Top Compact Solid-Surface HUD (Zero backdrop-blur over live canvas) */}
      {(state.shellState === 'PLAYING' || state.shellState === 'PAUSED') && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-1.5 sm:p-3">
          <div className="mx-auto max-w-4xl space-y-1">
            <div
              className="pointer-events-auto flex flex-col gap-1.5 rounded-xl border px-2.5 py-1.5 shadow-lg sm:flex-row sm:items-center sm:justify-between sm:px-3 sm:py-2"
              style={{
                backgroundColor: 'rgba(11, 18, 33, 0.92)',
                borderColor: 'var(--me-border)'
              }}
            >
              <div className="min-w-0 flex-1">
                {isRacingMode ? (
                  <>
                    <div className="tabular-nums text-xs font-bold text-slate-100 sm:text-sm">
                      LAP {hud.raceLap ?? 1}/{hud.raceTotalLaps ?? 1} · POS {hud.racePosition ?? 1}/{hud.raceTotalRacers ?? 1} ·{' '}
                      <span className="text-sky-300">{hud.speedKmh ?? 0} KM/H</span>
                    </div>
                    <div className="tabular-nums text-[11px] font-medium" style={{ color: 'var(--me-primary)' }}>
                      DRIFT {hud.raceDriftScore ?? 0} · NITRO {hud.raceNitro ?? 100}% · CAM{' '}
                      {(hud.raceCamera ?? 'chase').toUpperCase()} · {(hud.raceVehicleClass ?? 'car').toUpperCase()} ·{' '}
                      {hud.fps} FPS
                    </div>
                  </>
                ) : (
                  <>
                    <div className="tabular-nums text-xs font-bold text-slate-100 sm:text-sm">
                      Lv.{hud.level} {hud.levelName}
                      {state.editorConfig.screen.showHpEnergy && ` · HP ${hud.hp}/${hud.maxHp} · EN ${hud.energy}`}
                    </div>
                    {state.editorConfig.screen.hudLayout !== 'minimal' &&
                      (state.editorConfig.screen.showScoreCoins || state.editorConfig.screen.showFpsMeter) && (
                        <div className="tabular-nums text-[11px] font-medium" style={{ color: 'var(--me-primary)' }}>
                          {state.editorConfig.screen.showScoreCoins
                            ? `Shards ${hud.shards}/${hud.requiredShards} · Sw ${hud.switchesActive}/${hud.requiredSwitches} · Coins ${hud.coins} · Score ${hud.score}`
                            : ''}
                          {state.editorConfig.screen.showScoreCoins && state.editorConfig.screen.showFpsMeter ? ' · ' : ''}
                          {state.editorConfig.screen.showFpsMeter ? `${hud.fps} FPS` : ''}
                        </div>
                      )}
                  </>
                )}
                <div className="truncate text-[10px] text-slate-300">
                  Input: <strong className="text-sky-300">{activeInputKind}</strong> ·{' '}
                  {gamepadInfo.connected ? gamepadInfo.name : 'Tekan tombol apa saja di gamepad'}
                  {recordingClip ? ` · REC ${recordElapsedSec}/10 dtk` : ''}
                </div>
                {state.editorConfig.screen.showObjective && state.editorConfig.screen.hudLayout !== 'minimal' && (
                  <div
                    className="hidden truncate text-xs sm:block"
                    style={{ color: hud.gateUnlocked ? 'var(--me-secondary)' : '#cbd5e1' }}
                  >
                    {hud.objective}
                  </div>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                {isRacingMode && (
                  <>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Ganti Kamera Balap"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        const nextCam = cycleRacingCamera();
                        showBanner(`Kamera Balap: ${nextCam.toUpperCase()}`);
                      }}
                      className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--me-surface-variant)',
                        borderColor: 'var(--me-border)',
                        color: 'var(--me-text)'
                      }}
                    >
                      <Video className="h-4 w-4 shrink-0" />
                      <span className="hidden sm:inline">{(hud.raceCamera ?? 'chase').toUpperCase()}</span>
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Buka Garasi Balap"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (state.shellState === 'PLAYING') pauseGame();
                        setShowGarageModal(true);
                      }}
                      className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--me-surface-variant)',
                        borderColor: 'var(--me-primary)',
                        color: 'var(--me-primary)'
                      }}
                    >
                      <Car className="h-4 w-4 shrink-0" />
                      <span className="hidden sm:inline">Garasi</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Toggle Frame Profiler"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setShowProfiler((p) => !p);
                    setProfilerStats(probeRef.current.getReport());
                  }}
                  className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: showProfiler ? 'var(--me-primary)' : 'var(--me-surface-variant)',
                    borderColor: 'var(--me-border)',
                    color: showProfiler ? 'var(--me-on-primary)' : 'var(--me-text)'
                  }}
                >
                  <Activity className="h-4 w-4" />
                </button>
                {canRecordVideo && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={recordingClip ? `Stop Recording (${recordElapsedSec}s)` : 'Record Gameplay Clip'}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      toggleClipCapture();
                    }}
                    className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2"
                    style={{
                      backgroundColor: recordingClip ? '#f43f5e' : 'var(--me-surface-variant)',
                      borderColor: 'var(--me-border)',
                      color: recordingClip ? '#ffffff' : 'var(--me-text)'
                    }}
                  >
                    <Film className="h-4 w-4 shrink-0" />
                    {recordingClip && <span className="tabular-nums text-[10px] font-bold">{recordElapsedSec}/10</span>}
                  </button>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Photo Mode"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    capturePhotoFrame();
                  }}
                  className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--me-surface-variant)',
                    borderColor: 'var(--me-border)',
                    color: 'var(--me-text)'
                  }}
                >
                  <Camera className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Open Studio"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    openStudioTab('play');
                  }}
                  className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--me-surface-variant)',
                    borderColor: 'var(--me-border)',
                    color: 'var(--me-text)'
                  }}
                >
                  <Wrench className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Pause Game"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    pauseGame();
                  }}
                  className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--me-surface-variant)',
                    borderColor: 'var(--me-border)',
                    color: 'var(--me-text)'
                  }}
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>
            </div>

            {showProfiler && (
              <div
                className="tabular-nums rounded-xl border px-3 py-1.5 font-mono-code text-[11px] text-slate-200 shadow"
                style={{ backgroundColor: 'rgba(11, 18, 33, 0.94)', borderColor: 'var(--me-primary)' }}
              >
                Avg {profilerStats.avgMs}ms · p95 {profilerStats.p95Ms}ms · Worst {profilerStats.worstMs}ms ·
                Long(&gt;=50ms) {profilerStats.longFrames50Ms} · DC {hud.drawCalls}/35 · Heap {hud.heapMb.toFixed(1)} MB
              </div>
            )}

            {hud.bossMaxHp > 0 && (
              <div
                className="rounded-xl border px-3 py-1.5 shadow"
                style={{ backgroundColor: 'rgba(30, 11, 43, 0.95)', borderColor: '#f43f5e' }}
              >
                <div className="tabular-nums mb-1 text-[11px] font-bold text-yellow-300">
                  BOSS KALA · PHASE {hud.bossPhase} ({hud.bossHp}/{hud.bossMaxHp})
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all"
                    style={{ width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Visual Novel Overlay */}
      {state.shellState === 'PLAYING' && vn && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
          <div
            className="w-full max-w-md space-y-2.5 rounded-2xl border p-4 shadow-2xl"
            style={{
              backgroundColor: 'var(--me-surface)',
              borderColor: 'var(--me-border)'
            }}
          >
            <div className="text-xs font-bold" style={{ color: 'var(--me-primary)' }}>
              {vn.speaker} ({vn.step}/{vn.totalSteps})
            </div>
            <p className="text-sm">{vn.text}</p>
            <div className="space-y-2">
              {vn.choices.map((label, idx) => (
                <ActionButton key={idx} fullWidth onClick={() => chooseVnOption(idx)}>
                  {label}
                </ActionButton>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Video Clip Preview + Download WebM Modal */}
      {showClipPreview && state.recordedClip && !photoPreviewUrl && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(5, 8, 16, 0.85)' }}
        >
          <div
            className="w-full max-w-md space-y-3 rounded-2xl border p-4 shadow-2xl"
            style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-primary)' }}
          >
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold">
                Clip WebM ({state.recordedClip.sizeKb} KB · {state.recordedClip.durationSec} dtk)
              </div>
              <button
                type="button"
                aria-label="Tutup Preview Clip"
                onClick={() => setShowClipPreview(false)}
                className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--me-border)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <video
              controls
              src={state.recordedClip.url}
              className="max-h-56 w-full rounded-xl border bg-black"
              style={{ borderColor: 'var(--me-border)' }}
            />
            <div className="grid grid-cols-2 gap-2">
              <ActionButton onClick={downloadRecordedClip}>Unduh WebM ({state.recordedClip.sizeKb} KB)</ActionButton>
              <ActionButton variant="outline" onClick={() => setShowClipPreview(false)}>
                Lanjut Main
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {/* Photo Mode Preview Overlay */}
      {photoPreviewUrl && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(5, 8, 16, 0.88)' }}
        >
          <div
            className="w-full max-w-lg space-y-3 rounded-2xl border p-4 shadow-2xl"
            style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Photo Mode Capture (Lv.{state.activeLevel})</h2>
              <button
                type="button"
                aria-label="Close Photo Mode"
                onClick={() => {
                  setPhotoPreviewUrl(null);
                  resumeGame();
                }}
                className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--me-border)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={photoPreviewUrl}
              alt="Captured Game Frame"
              className="w-full rounded-xl border object-contain"
              style={{ borderColor: 'var(--me-border)' }}
            />
            <div className="grid grid-cols-2 gap-2">
              <ActionButton onClick={downloadCapturedPhoto}>Download PNG</ActionButton>
              <ActionButton
                variant="outline"
                onClick={() => {
                  setPhotoPreviewUrl(null);
                  resumeGame();
                }}
              >
                Resume Play
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {/* Customizable Touch Controls (Racing Pedals, 1P Standard, or Local 2P Split Controls) */}
      {state.shellState === 'PLAYING' && isRacingMode && (
        <>
          <div
            className="absolute bottom-0 z-10 flex items-end gap-2.5"
            style={{
              [joyLeft ? 'left' : 'right']: `${Math.max(12, cfg.joystickOffsetX)}px`,
              bottom: `${Math.max(14, cfg.joystickOffsetY)}px`,
              opacity: cfg.opacity
            }}
          >
            <button
              type="button"
              aria-label="Belok Kiri"
              {...bindRacingHoldButton('left')}
              className="flex min-h-[54px] min-w-[54px] cursor-pointer touch-none items-center justify-center rounded-full border-2 text-sm font-extrabold shadow-lg active:scale-90 select-none"
              style={{ backgroundColor: 'rgba(11, 18, 33, 0.85)', borderColor: '#38bdf8', color: '#f8fafc' }}
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="Belok Kanan"
              {...bindRacingHoldButton('right')}
              className="flex min-h-[54px] min-w-[54px] cursor-pointer touch-none items-center justify-center rounded-full border-2 text-sm font-extrabold shadow-lg active:scale-90 select-none"
              style={{ backgroundColor: 'rgba(11, 18, 33, 0.85)', borderColor: '#38bdf8', color: '#f8fafc' }}
            >
              ▶
            </button>
          </div>

          <div
            className="absolute bottom-0 z-10 flex items-end gap-2"
            style={{
              [joyLeft ? 'right' : 'left']: '14px',
              bottom: `${Math.max(14, cfg.joystickOffsetY)}px`,
              opacity: cfg.opacity
            }}
          >
            <button
              type="button"
              aria-label="Nitro Boost"
              {...bindRacingHoldButton('nitro')}
              className="flex min-h-[52px] min-w-[52px] cursor-pointer touch-none items-center justify-center rounded-full text-[11px] font-extrabold shadow-lg active:scale-90 select-none"
              style={{ backgroundColor: '#a855f7', color: '#090f1d' }}
            >
              NITRO
            </button>
            <button
              type="button"
              aria-label="Rem dan Drift"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                setActiveInputKind('Sentuh');
                racingHoldRef.current.brake = true;
                racingHoldRef.current.drift = true;
              }}
              onPointerUp={() => {
                racingHoldRef.current.brake = false;
                racingHoldRef.current.drift = false;
              }}
              onPointerCancel={() => {
                racingHoldRef.current.brake = false;
                racingHoldRef.current.drift = false;
              }}
              onLostPointerCapture={() => {
                racingHoldRef.current.brake = false;
                racingHoldRef.current.drift = false;
              }}
              className="flex min-h-[52px] min-w-[52px] cursor-pointer touch-none items-center justify-center rounded-full text-[11px] font-extrabold shadow-lg active:scale-90 select-none"
              style={{ backgroundColor: '#f43f5e', color: '#090f1d' }}
            >
              DRIFT
            </button>
            <button
              type="button"
              aria-label="Gas Pedal"
              {...bindRacingHoldButton('gas')}
              className="flex min-h-[58px] min-w-[58px] cursor-pointer touch-none items-center justify-center rounded-full text-xs font-extrabold shadow-lg active:scale-90 select-none"
              style={{ backgroundColor: '#10b981', color: '#090f1d' }}
            >
              GAS
            </button>
          </div>

          <div className="pointer-events-none absolute bottom-1.5 left-1/2 hidden -translate-x-1/2 rounded-lg bg-slate-950/90 px-3 py-0.5 text-[10px] text-slate-300 md:block">
            Kemudi: W/▲ Gas · S/▼ Rem · A/D/◀/▶ Belok · Space Drift · Shift/K Nitro · V Kamera · Esc Pause
          </div>
        </>
      )}

      {state.shellState === 'PLAYING' && !isRacingMode && (
        <>
          <div
            className="absolute bottom-0 z-10"
            style={{
              [joyLeft || isLocal2p ? 'left' : 'right']: `${isLocal2p ? Math.min(14, cfg.joystickOffsetX) : cfg.joystickOffsetX}px`,
              bottom: `${cfg.joystickOffsetY}px`
            }}
          >
            <div className="flex items-end gap-1.5">
              <VirtualJoystick
                diameterPx={isLocal2p ? Math.min(84, cfg.joystickDiameter) : cfg.joystickDiameter}
                deadzone={cfg.deadzone}
                opacity={cfg.opacity}
                onMove={(dx, dy) => {
                  setActiveInputKind('Sentuh');
                  touchMoveRef.current.x = dx;
                  touchMoveRef.current.y = dy;
                }}
              />
              {isLocal2p && state.activeGenreId === 'fighting' && (
                <ActionTouchButton
                  label="P1 ATK"
                  color="#38bdf8"
                  sizePx={Math.max(48, Math.min(54, cfg.buttonSize))}
                  showLabel={true}
                  onTrigger={() => {
                    setActiveInputKind('Sentuh');
                    vibe(12);
                    queuedRef.current.attackPressed = true;
                  }}
                />
              )}
            </div>
          </div>

          {isLocal2p ? (
            <div
              className="absolute right-3 bottom-0 z-10 flex flex-col items-end gap-1.5"
              style={{ bottom: `${cfg.joystickOffsetY}px`, opacity: cfg.opacity }}
            >
              <div className={state.activeGenreId === 'fighting' ? 'grid grid-cols-2 gap-1.5' : 'flex items-center gap-2'}>
                {state.activeGenreId === 'fighting' && (
                  <>
                    <ActionTouchButton
                      label="P2 L"
                      color="#94a3b8"
                      sizePx={48}
                      showLabel={true}
                      onTrigger={() => {
                        setActiveInputKind('Sentuh');
                        p2TouchMoveRef.current.x = -1;
                        window.setTimeout(() => { p2TouchMoveRef.current.x = 0; }, 180);
                      }}
                    />
                    <ActionTouchButton
                      label="P2 R"
                      color="#94a3b8"
                      sizePx={48}
                      showLabel={true}
                      onTrigger={() => {
                        setActiveInputKind('Sentuh');
                        p2TouchMoveRef.current.x = 1;
                        window.setTimeout(() => { p2TouchMoveRef.current.x = 0; }, 180);
                      }}
                    />
                  </>
                )}
                <ActionTouchButton
                  label="P2 UP"
                  color="#34d399"
                  sizePx={48}
                  showLabel={true}
                  onTrigger={() => {
                    setActiveInputKind('Sentuh');
                    p2TouchMoveRef.current.y = -1;
                    window.setTimeout(() => { p2TouchMoveRef.current.y = 0; }, 180);
                  }}
                />
                <ActionTouchButton
                  label="P2 DN"
                  color="#34d399"
                  sizePx={48}
                  showLabel={true}
                  onTrigger={() => {
                    setActiveInputKind('Sentuh');
                    p2TouchMoveRef.current.y = 1;
                    window.setTimeout(() => { p2TouchMoveRef.current.y = 0; }, 180);
                  }}
                />
              </div>
              {state.activeGenreId === 'fighting' && (
                <div className="flex items-center gap-1.5">
                  <ActionTouchButton
                    label="P2 DASH"
                    color="#a855f7"
                    sizePx={Math.max(48, Math.min(54, cfg.buttonSize))}
                    showLabel={true}
                    onTrigger={() => {
                      setActiveInputKind('Sentuh');
                      vibe(12);
                      queuedRef.current.p2DashPressed = true;
                    }}
                  />
                  <ActionTouchButton
                    label="P2 ATK"
                    color="#f43f5e"
                    sizePx={Math.max(48, Math.min(54, cfg.buttonSize))}
                    showLabel={true}
                    onTrigger={() => {
                      setActiveInputKind('Sentuh');
                      vibe(12);
                      queuedRef.current.p2AttackPressed = true;
                    }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div
              className="absolute bottom-0 z-10 flex flex-col items-end gap-2"
              style={{
                [joyLeft ? 'right' : 'left']: '16px',
                bottom: `${cfg.joystickOffsetY}px`,
                opacity: cfg.opacity
              }}
            >
              <div className="flex items-center gap-2">
                <ActionTouchButton
                  label={`POT(${hud.potions})`}
                  color="#10b981"
                  sizePx={cfg.buttonSize}
                  showLabel={cfg.showLabels}
                  onTrigger={() => {
                    setActiveInputKind('Sentuh');
                    vibe(12);
                    triggerPotion();
                  }}
                />
                <ActionTouchButton
                  label="BURST"
                  color="#a855f7"
                  sizePx={cfg.buttonSize}
                  showLabel={cfg.showLabels}
                  onTrigger={() => {
                    setActiveInputKind('Sentuh');
                    vibe(24);
                    queuedRef.current.burstPressed = true;
                  }}
                />
              </div>
              <div className="flex items-center gap-2">
                <ActionTouchButton
                  label="DASH"
                  color="#38bdf8"
                  sizePx={cfg.buttonSize}
                  showLabel={cfg.showLabels}
                  onTrigger={() => {
                    setActiveInputKind('Sentuh');
                    vibe(12);
                    queuedRef.current.dashPressed = true;
                  }}
                />
                <ActionTouchButton
                  label="ATK"
                  color="#f43f5e"
                  sizePx={cfg.buttonSize}
                  showLabel={cfg.showLabels}
                  onTrigger={() => {
                    setActiveInputKind('Sentuh');
                    vibe(12);
                    queuedRef.current.attackPressed = true;
                  }}
                />
                <ActionTouchButton
                  label="JUMP"
                  color="#fbbf24"
                  sizePx={cfg.buttonSize}
                  showLabel={cfg.showLabels}
                  onTrigger={() => {
                    setActiveInputKind('Sentuh');
                    vibe(12);
                    queuedRef.current.jumpPressed = true;
                    queuedRef.current.jumpHoldFrames = 8;
                  }}
                />
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute bottom-1.5 left-1/2 hidden -translate-x-1/2 rounded-lg bg-slate-950/90 px-3 py-0.5 text-[10px] text-slate-300 md:block">
            {isLocal2p
              ? '2P Lokal: P1 WASD + F/G/Space · P2 Panah + Enter/Period (Atk) + Slash (Dash) · Esc Pause'
              : 'Keys: WASD/Arrows Move · Space/W Jump · J/Z Atk · K/X Dash · L/C Burst · H Potion · Esc Pause'}
          </div>
        </>
      )}

      {/* Title / Pause / Victory / GameOver Modals */}
      {state.shellState === 'TITLE' && (
        <OverlayModal
          title={state.gameName}
          subtitle={`${state.editorConfig.screen.titleSubtitle || 'Penjaga Cahaya'} · Chapter ${state.activeLevel}`}
        >
          <ActionButton
            data-start="true"
            fullWidth
            onClick={(e) => {
              e.currentTarget.blur();
              startOrRestartLevel(state.activeLevel, null, 'off');
            }}
          >
            Play Solo (Enter / Space)
          </ActionButton>
          <ActionButton
            variant="tonal"
            fullWidth
            onClick={() => startOrRestartLevel(state.activeLevel, null, 'coop')}
          >
            Play With Luma AI Co-Op
          </ActionButton>
          <ActionButton
            variant="outline"
            fullWidth
            onClick={() => startOrRestartLevel(state.activeLevel, null, 'autopilot')}
          >
            Watch AI Autopilot Play
          </ActionButton>
          {state.latestSave?.exists && (
            <ActionButton variant="outline" fullWidth onClick={() => loadProgress(state.latestSave!.id, true)}>
              {tr.continueSaved} (Lv.{state.latestSave.level})
            </ActionButton>
          )}
          <ActionButton variant="ghost" fullWidth onClick={backToLanding}>
            Back to Home
          </ActionButton>
        </OverlayModal>
      )}

      {state.shellState === 'PAUSED' && !photoPreviewUrl && !showGarageModal && (
        <OverlayModal title={tr.pausedTitle} subtitle={`Lv.${state.activeLevel} · Score ${state.hud.score}`}>
          <ActionButton fullWidth onClick={resumeGame}>
            <Play className="h-4 w-4 fill-current" />
            <span>{tr.resumeGame}</span>
          </ActionButton>
          {isRacingMode && (
            <ActionButton variant="tonal" fullWidth onClick={() => setShowGarageModal(true)}>
              <Car className="h-4 w-4" />
              <span>Buka Garasi ({state.racingCareer?.credits ?? 400} CR)</span>
            </ActionButton>
          )}
          <ActionButton variant="outline" fullWidth onClick={() => startOrRestartLevel(state.activeLevel)}>
            <RefreshCw className="h-4 w-4" />
            <span>{tr.restartLevel}</span>
          </ActionButton>
          <div className="grid w-full grid-cols-3 gap-1.5">
            {['1', '2', '3'].map((slot) => (
              <ActionButton
                key={slot}
                variant="outline"
                onClick={() => {
                  const [, bytes] = saveProgress(slot);
                  showBanner(`Saved Slot ${slot} (${bytes} bytes)`);
                }}
              >
                Save {slot}
              </ActionButton>
            ))}
          </div>
          <div className="grid w-full grid-cols-3 gap-1.5">
            {['1', '2', '3'].map((slot) => (
              <ActionButton key={slot} variant="tonal" onClick={() => loadProgress(slot, true)}>
                Load {slot}
              </ActionButton>
            ))}
          </div>
          <div className="grid w-full grid-cols-2 gap-2">
            <ActionButton variant="outline" onClick={() => openStudioTab('play')}>
              {tr.openStudio}
            </ActionButton>
            <ActionButton variant="ghost" onClick={backToLanding}>
              Home
            </ActionButton>
          </div>
        </OverlayModal>
      )}

      {(state.shellState === 'VICTORY' || state.shellState === 'GAMEOVER') && !showGarageModal && (
        <OverlayModal
          title={
            isRacingMode && state.shellState === 'VICTORY'
              ? `FINIS POSISI #${hud.racePosition ?? 1}/${hud.raceTotalRacers ?? 1}`
              : state.shellState === 'VICTORY'
                ? tr.victoryTitle
                : tr.gameoverTitle
          }
          subtitle={
            isRacingMode
              ? `Waktu ${(hud.raceElapsedSec ?? 0).toFixed(1)}s · Drift ${hud.raceDriftScore ?? 0}${
                  hud.raceBestLapSec ? ` · Best Lap ${hud.raceBestLapSec.toFixed(1)}s` : ''
                } · Kredit ${state.racingCareer?.credits ?? 400} CR`
              : `Score ${state.hud.score} · Coins ${state.hud.coins} · Kills ${state.hud.kills}`
          }
        >
          <ActionButton
            data-start="true"
            fullWidth
            onClick={() => startOrRestartLevel(state.shellState === 'VICTORY' && !isRacingMode ? 1 : state.activeLevel)}
          >
            {isRacingMode
              ? 'Balap Lagi'
              : state.shellState === 'VICTORY'
                ? 'Play Again (Ch. 1)'
                : tr.restartLevel}
          </ActionButton>
          {isRacingMode && (
            <ActionButton variant="tonal" fullWidth onClick={() => setShowGarageModal(true)}>
              <Car className="h-4 w-4" />
              <span>Upgrade di Garasi ({state.racingCareer?.credits ?? 400} CR)</span>
            </ActionButton>
          )}
          <ActionButton variant="outline" fullWidth onClick={() => openStudioTab('play')}>
            {tr.openStudio}
          </ActionButton>
          <ActionButton variant="ghost" fullWidth onClick={backToLanding}>
            Back to Home
          </ActionButton>
        </OverlayModal>
      )}

      <RacingGarageModal
        open={showGarageModal}
        onClose={() => {
          setShowGarageModal(false);
          if (state.shellState === 'PAUSED') resumeGame();
        }}
        onRestartRace={() => {
          setShowGarageModal(false);
          startOrRestartLevel(state.activeLevel);
        }}
      />
    </div>
  );
};

const OverlayModal: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div
    className="fixed inset-0 z-30 flex items-center justify-center p-4"
    style={{ backgroundColor: 'rgba(5, 8, 16, 0.78)' }}
  >
    <div
      className="w-full max-w-md space-y-2.5 rounded-2xl border p-5 text-center shadow-2xl"
      style={{ backgroundColor: 'var(--me-surface)', borderColor: 'var(--me-border)' }}
    >
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <p className="tabular-nums text-xs" style={{ color: 'var(--me-text-muted)' }}>
        {subtitle}
      </p>
      <div className="space-y-2 pt-1">{children}</div>
    </div>
  </div>
);
