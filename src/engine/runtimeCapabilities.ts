export interface RuntimeCapabilitySnapshot {
  cores: number;
  deviceMemoryGb: number | null;
  maxTouchPoints: number;
  dpr: number;
  viewportWidth: number;
  viewportHeight: number;
  canvas2d: boolean;
  webGl: boolean;
  webGl2: boolean;
  webAudio: boolean;
  indexedDb: boolean;
  localStorageOk: boolean;
  webSocket: boolean;
  gamepadApi: boolean;
  mediaRecorder: boolean;
  mediaRecorderWebM: boolean;
  online: boolean;
  policyNote: string;
}

export interface CapabilityCheckItem {
  id: string;
  label: string;
  supported: boolean;
  detail: string;
  status: 'optimal' | 'ok' | 'terbatas';
}

export interface CapabilityEvaluationReport {
  score: number; // 0..100 vs Itel A70 target
  checks: CapabilityCheckItem[];
  recommendations: string[];
  recommendedTier: 'eco' | 'mid' | 'hd';
  recommendedFps: 30 | 60;
  recommendedDprCap: number;
  recommendedParticlesMax: number;
  recommendedEnemiesMax: number;
}

export function probeRuntimeCapabilities(): RuntimeCapabilitySnapshot {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      cores: 4,
      deviceMemoryGb: null,
      maxTouchPoints: 0,
      dpr: 1,
      viewportWidth: 0,
      viewportHeight: 0,
      canvas2d: true,
      webGl: false,
      webGl2: false,
      webAudio: false,
      indexedDb: false,
      localStorageOk: false,
      webSocket: false,
      gamepadApi: false,
      mediaRecorder: false,
      mediaRecorderWebM: false,
      online: true,
      policyNote: 'Policy Target: Itel A70 Eco 30 FPS / <=35 Draw Calls / 2 MB Vault (Node headless)'
    };
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
  const deviceMemoryGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;
  const maxTouchPoints = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;

  let canvas2d = false;
  let webGl = false;
  let webGl2 = false;
  try {
    const probeCanvas = document.createElement('canvas');
    canvas2d = Boolean(probeCanvas.getContext('2d'));
    webGl = Boolean(probeCanvas.getContext('webgl'));
    webGl2 = Boolean(probeCanvas.getContext('webgl2'));
  } catch {
    canvas2d = false;
    webGl = false;
    webGl2 = false;
  }

  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  const webAudio = Boolean(window.AudioContext || win.webkitAudioContext);
  const indexedDb = typeof indexedDB !== 'undefined';
  let localStorageOk = false;
  try {
    localStorageOk = typeof window.localStorage !== 'undefined';
  } catch {
    localStorageOk = false;
  }
  const webSocket = typeof WebSocket !== 'undefined';
  const gamepadApi = typeof navigator.getGamepads === 'function';

  let mediaRecorder = false;
  let mediaRecorderWebM = false;
  try {
    mediaRecorder =
      typeof MediaRecorder !== 'undefined' &&
      typeof HTMLCanvasElement !== 'undefined' &&
      'captureStream' in HTMLCanvasElement.prototype;
    mediaRecorderWebM =
      mediaRecorder &&
      (MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ||
        MediaRecorder.isTypeSupported('video/webm;codecs=vp8') ||
        MediaRecorder.isTypeSupported('video/webm'));
  } catch {
    mediaRecorder = false;
    mediaRecorderWebM = false;
  }

  return {
    cores,
    deviceMemoryGb,
    maxTouchPoints,
    dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    canvas2d,
    webGl,
    webGl2,
    webAudio,
    indexedDb,
    localStorageOk,
    webSocket,
    gamepadApi,
    mediaRecorder,
    mediaRecorderWebM,
    online: navigator.onLine,
    policyNote: 'Policy Target: 30 FPS Eco / DPR <= 1.5 / <= 80 Partikel / <= 30 Musuh (Itel A70)'
  };
}

export function evaluateCapabilitiesVsItelA70(caps: RuntimeCapabilitySnapshot): CapabilityEvaluationReport {
  const checks: CapabilityCheckItem[] = [
    {
      id: 'canvas2d',
      label: 'Canvas 2D Engine',
      supported: caps.canvas2d,
      detail: caps.canvas2d ? 'Aktif (Render 2D/2.5D siap)' : 'Tidak tersedia',
      status: caps.canvas2d ? 'optimal' : 'terbatas'
    },
    {
      id: 'webaudio',
      label: 'WebAudio Synth',
      supported: caps.webAudio,
      detail: caps.webAudio ? 'Aktif (0-KB SFX + Tracker)' : 'Muted / tidak didukung',
      status: caps.webAudio ? 'optimal' : 'terbatas'
    },
    {
      id: 'mediarecorder',
      label: 'MediaRecorder WebM',
      supported: caps.mediaRecorderWebM,
      detail: caps.mediaRecorderWebM ? 'Siap rekam VP9/VP8 <= 10 dtk' : 'Gunakan Photo PNG fallback',
      status: caps.mediaRecorderWebM ? 'optimal' : 'ok'
    },
    {
      id: 'gamepad',
      label: 'Gamepad API',
      supported: caps.gamepadApi,
      detail: caps.gamepadApi ? 'Siap USB/Bluetooth Controller' : 'Gunakan Sentuh / Keyboard',
      status: caps.gamepadApi ? 'optimal' : 'ok'
    },
    {
      id: 'websocket',
      label: 'WebSocket + BroadcastChannel',
      supported: caps.webSocket,
      detail: caps.webSocket ? 'Online Room & Fallback Lokal siap' : 'Mode Lokal 2P / BroadcastChannel',
      status: caps.webSocket ? 'optimal' : 'ok'
    },
    {
      id: 'storage',
      label: 'IndexedDB / localStorage',
      supported: caps.indexedDb || caps.localStorageOk,
      detail: `${caps.indexedDb ? 'IDB' : 'No-IDB'} · ${caps.localStorageOk ? 'LocalStorage OK' : 'Mem-Only'}`,
      status: caps.indexedDb && caps.localStorageOk ? 'optimal' : 'ok'
    },
    {
      id: 'touch',
      label: 'Layar Sentuh (Touch)',
      supported: caps.maxTouchPoints > 0,
      detail: caps.maxTouchPoints > 0 ? `${caps.maxTouchPoints} titik sentuh` : 'Desktop mouse/keyboard',
      status: 'ok'
    },
    {
      id: 'webgl',
      label: 'WebGL / WebGL2 Akselerasi',
      supported: caps.webGl || caps.webGl2,
      detail: caps.webGl2 ? 'WebGL2 siap' : caps.webGl ? 'WebGL1 siap' : 'Software Canvas2D',
      status: caps.webGl2 ? 'optimal' : caps.webGl ? 'ok' : 'terbatas'
    },
    {
      id: 'dpr',
      label: 'DPR vs Batas Itel A70 (<=1.5)',
      supported: true,
      detail: caps.dpr <= 1.5 ? `${caps.dpr}x (aman langsung)` : `${caps.dpr}x (perlu clamp 1.5x)`,
      status: caps.dpr <= 1.5 ? 'optimal' : 'terbatas'
    },
    {
      id: 'cpu',
      label: 'CPU & Memori Perangkat',
      supported: caps.cores >= 2,
      detail: `${caps.cores} core · ${caps.deviceMemoryGb ? `${caps.deviceMemoryGb} GB RAM` : 'RAM tidak diungkap browser'}`,
      status: caps.cores >= 4 && (!caps.deviceMemoryGb || caps.deviceMemoryGb >= 3) ? 'optimal' : 'ok'
    }
  ];

  let score = 0;
  if (caps.canvas2d) score += 20;
  if (caps.webAudio) score += 12;
  if (caps.mediaRecorderWebM) score += 10;
  if (caps.gamepadApi) score += 10;
  if (caps.webSocket) score += 10;
  if (caps.indexedDb || caps.localStorageOk) score += 12;
  if (caps.webGl || caps.webGl2) score += 10;
  score += caps.dpr <= 1.5 ? 8 : 4;
  score += caps.cores >= 4 ? 8 : 5;
  score = Math.min(100, Math.max(0, score));

  const isLowEnd =
    caps.cores <= 4 || (caps.deviceMemoryGb !== null && caps.deviceMemoryGb <= 3) || caps.dpr > 1.5;

  const recommendations: string[] = [];
  if (caps.dpr > 1.5) {
    recommendations.push(`Turunkan DPR dari ${caps.dpr}x ke <= 1.5x agar GPU low-entry tidak panas.`);
  }
  recommendations.push('Target 30 FPS stabil & batasi partikel <= 80 agar frame time < 33ms di Itel A70.');
  recommendations.push('Batasi musuh aktif <= 30 dan aktifkan Eco Power Saver saat baterai rendah.');
  if (!caps.mediaRecorderWebM) {
    recommendations.push('Browser belum mendukung rekam WebM — pakai tombol Kamera Photo PNG.');
  }

  return {
    score,
    checks,
    recommendations,
    recommendedTier: isLowEnd ? 'eco' : 'mid',
    recommendedFps: 30,
    recommendedDprCap: 1.5,
    recommendedParticlesMax: 60,
    recommendedEnemiesMax: 30
  };
}
