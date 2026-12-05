import { GeneratedSfxSpec, GeneratedTrackSpec } from './types';

export interface LevelTrackConfig {
  level: number;
  title: string;
  bpm: number;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  lead: number[];
  bass: number[];
  perc: number[];
}

export function sanitizeGeneratedTrackSpec(spec: GeneratedTrackSpec): LevelTrackConfig | null {
  if (!spec || typeof spec !== 'object') return null;
  const validNotes = (values: unknown): values is number[] =>
    Array.isArray(values) && values.length > 0 && values.length <= 64 &&
    values.every((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 20000);
  const validPerc = (values: unknown): values is number[] =>
    Array.isArray(values) && values.length > 0 && values.length <= 64 &&
    values.every((value) => Number.isInteger(value) && value >= 0 && value <= 2);
  if (!Number.isFinite(spec.bpm) || spec.bpm < 40 || spec.bpm > 240 ||
      !validNotes(spec.leadNotes) || !validNotes(spec.bassNotes) || !validPerc(spec.percHits)) {
    return null;
  }
  const scale = typeof spec.scale === 'string' ? spec.scale : '';
  return {
    level: 1,
    title: typeof spec.title === 'string' ? spec.title.slice(0, 80) : 'Custom Track',
    bpm: spec.bpm,
    leadWave: scale === 'phrygian' ? 'sawtooth' : scale === 'dorian' ? 'square' : 'triangle',
    bassWave: 'triangle',
    lead: spec.leadNotes.slice(),
    bass: spec.bassNotes.slice(),
    perc: spec.percHits.slice()
  };
}

export const LEVEL_TRACKS: Record<number, LevelTrackConfig> = {
  1: {
    level: 1,
    title: 'Dawn Village Breeze',
    bpm: 118,
    leadWave: 'triangle',
    bassWave: 'sine',
    lead: [261.63, 329.63, 392, 523.25, 440, 392, 329.63, 293.66, 261.63, 329.63, 392, 440, 523.25, 440, 392, 329.63],
    bass: [130.81, 0, 130.81, 164.81, 196, 0, 146.83, 164.81, 130.81, 0, 174.61, 0, 196, 0, 146.83, 0],
    perc: [1, 0, 2, 0, 1, 0, 2, 1, 1, 0, 2, 0, 1, 2, 1, 2]
  },
  2: {
    level: 2,
    title: 'Storm Bridge Pulse',
    bpm: 136,
    leadWave: 'square',
    bassWave: 'triangle',
    lead: [220, 261.63, 329.63, 440, 392, 349.23, 329.63, 293.66, 220, 293.66, 349.23, 440, 493.88, 440, 392, 329.63],
    bass: [110, 110, 0, 146.83, 164.81, 0, 130.81, 146.83, 110, 110, 0, 174.61, 196, 0, 164.81, 146.83],
    perc: [1, 2, 1, 2, 1, 0, 1, 2, 1, 2, 1, 2, 1, 2, 1, 1]
  },
  3: {
    level: 3,
    title: 'Menara Kala — Three Shadows',
    bpm: 150,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    lead: [196, 207.65, 293.66, 392, 369.99, 311.13, 293.66, 233.08, 196, 261.63, 311.13, 392, 466.16, 415.3, 392, 293.66],
    bass: [98, 98, 130.81, 98, 116.54, 98, 146.83, 130.81, 98, 98, 155.56, 130.81, 146.83, 116.54, 98, 87.31],
    perc: [1, 2, 1, 1, 1, 2, 1, 2, 1, 2, 1, 1, 1, 2, 1, 2]
  }
};

class SoundEngineService {
  private ctx: AudioContext | null = null;
  private outBus: AudioNode | null = null;
  private muted = false;
  private bgmEnabled = true;
  private bgmVolume = 0.85;
  private sfxVolume = 0.9;
  private preferredWave: OscillatorType = 'triangle';
  private suspended = false;
  private duckUntilMs = 0;
  private activeLevel = 1;
  private customTrack: LevelTrackConfig | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private lastUiHoverMs = 0;
  private activeVoices = 0;
  private maxConcurrentVoices = 8;
  private readonly pendingSfxTimers = new Set<number>();
  private static readonly MAX_PENDING_SFX_TIMERS = 64;

  readonly LEVEL_TRACKS = LEVEL_TRACKS;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        this.ctx = null;
        this.outBus = null;
        return null;
      }
      try {
        const dry = this.ctx.createGain();
        dry.gain.value = 1.0;
        dry.connect(this.ctx.destination);
        const delay = this.ctx.createDelay(0.35);
        delay.delayTime.value = 0.095;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.14;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2200;
        dry.connect(delay);
        delay.connect(lp);
        lp.connect(wet);
        wet.connect(this.ctx.destination);
        this.outBus = dry;
      } catch {
        this.outBus = this.ctx.destination;
      }
    }
    if (this.ctx.state === 'suspended') {
      try {
        void this.ctx.resume().catch(() => {});
      } catch {
        // Embedded browsers may reject resume synchronously before a user gesture.
      }
    }
    return this.ctx;
  }

  getTrackConfig(level: number): LevelTrackConfig {
    return LEVEL_TRACKS[Math.min(3, Math.max(1, level))] ?? LEVEL_TRACKS[1];
  }

  setMuted(value: boolean): void {
    this.muted = value;
    if (value) {
      this.stopTracker();
      this.clearPendingSfx();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (!enabled) this.stopTracker();
  }

  setMixConfig(opts: { bgmVolume?: number; sfxVolume?: number; preferredWave?: OscillatorType }): void {
    if (typeof opts.bgmVolume === 'number' && Number.isFinite(opts.bgmVolume)) {
      this.bgmVolume = Math.min(1, Math.max(0, opts.bgmVolume));
    }
    if (typeof opts.sfxVolume === 'number' && Number.isFinite(opts.sfxVolume)) {
      this.sfxVolume = Math.min(1, Math.max(0, opts.sfxVolume));
    }
    if (opts.preferredWave && ['sine', 'square', 'sawtooth', 'triangle'].includes(opts.preferredWave)) {
      this.preferredWave = opts.preferredWave;
    }
  }

  setMaxVoices(maxVoices: number): void {
    if (Number.isFinite(maxVoices)) {
      this.maxConcurrentVoices = Math.min(24, Math.max(4, Math.floor(maxVoices)));
    }
  }

  getActiveVoices(): number {
    return this.activeVoices;
  }

  suspend(): void {
    this.suspended = true;
    this.stopTracker();
    this.clearPendingSfx();
    if (this.ctx?.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  resume(): void {
    // Defer AudioContext.resume() until a sound is actually requested.
    this.suspended = false;
  }

  dispose(): void {
    this.stopTracker();
    this.clearPendingSfx();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cleanup failure in restricted WebViews.
      }
    }
    if (this.ctx) {
      const target = this.ctx;
      this.ctx = null;
      this.outBus = null;
      this.activeVoices = 0;
      if (target.state !== 'closed') {
        void target.close().catch(() => {});
      }
    }
  }

  speakText(text: string, langCode = 'id', pitch = 1, rate = 1): void {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (typeof text !== 'string' || text.length === 0) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.slice(0, 500));
      const safeLang = typeof langCode === 'string' && /^[a-z]{2}(-[A-Z]{2})?$/.test(langCode) ? langCode : 'id';
      utter.lang = safeLang === 'id' ? 'id-ID' : safeLang;
      utter.pitch = Number.isFinite(pitch) ? Math.min(1.6, Math.max(0.6, pitch)) : 1;
      utter.rate = Number.isFinite(rate) ? Math.min(1.6, Math.max(0.6, rate)) : 1;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis optional on restricted browsers
    }
  }

  startTracker(level: number): void {
    const clamped = Math.min(3, Math.max(1, level));
    const changed = this.activeLevel !== clamped;
    this.activeLevel = clamped;
    this.customTrack = null;
    if (this.muted || !this.bgmEnabled || this.suspended) return;
    if (changed) this.stopTracker();
    if (this.bgmTimer !== null) return;
    this.launchTrackerLoop();
  }

  playCustomTrack(spec: GeneratedTrackSpec): void {
    const safeTrack = sanitizeGeneratedTrackSpec(spec);
    if (!safeTrack) return;
    this.stopTracker();
    this.customTrack = safeTrack;
    if (!this.muted && this.bgmEnabled && !this.suspended) {
      this.launchTrackerLoop();
    }
  }

  stopTracker(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private scheduleSfx(callback: () => void, delayMs: number): void {
    if (typeof window === 'undefined' || this.muted || this.suspended ||
        this.pendingSfxTimers.size >= SoundEngineService.MAX_PENDING_SFX_TIMERS) return;
    const timer = window.setTimeout(() => {
      this.pendingSfxTimers.delete(timer);
      if (!this.muted && !this.suspended) callback();
    }, Math.max(0, Math.min(1000, delayMs)));
    this.pendingSfxTimers.add(timer);
  }

  private clearPendingSfx(): void {
    if (typeof window !== 'undefined') {
      this.pendingSfxTimers.forEach((timer) => window.clearTimeout(timer));
    }
    this.pendingSfxTimers.clear();
  }

  private launchTrackerLoop(): void {
    this.bgmStep = 0;
    const tick = () => {
      if (this.muted || !this.bgmEnabled || this.suspended) {
        this.bgmTimer = null;
        return;
      }
      const track = this.customTrack ?? this.getTrackConfig(this.activeLevel);
      const idx = this.bgmStep % track.lead.length;
      const duck = Date.now() < this.duckUntilMs ? 0.35 : 1;
      const leadFreq = track.lead[idx];
      const bassFreq = track.bass[idx % track.bass.length];
      const percCode = track.perc[idx % track.perc.length];
      this.playMixedStep(leadFreq, track.leadWave, bassFreq, track.bassWave, percCode, duck);
      this.bgmStep = (this.bgmStep + 1) % track.lead.length;
      const stepMs = Math.max(115, Math.floor((60_000 / track.bpm) / 2));
      this.bgmTimer = window.setTimeout(tick, stepMs);
    };
    tick();
  }

  private playMixedStep(
    leadFreq: number,
    leadWave: OscillatorType,
    bassFreq: number,
    bassWave: OscillatorType,
    percCode: number,
    duck: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.16;

    if (leadFreq > 0) {
      const w = this.activeLevel === 1 && !this.customTrack ? this.preferredWave : leadWave;
      this.scheduleOsc(ctx, w, leadFreq, leadFreq, dur, 0.08 * duck * this.bgmVolume, now);
    }
    if (bassFreq > 0) {
      this.scheduleOsc(ctx, bassWave, bassFreq, bassFreq, dur, 0.09 * duck * this.bgmVolume, now);
    }
    if (percCode === 1) {
      this.scheduleOsc(ctx, 'sine', 115, 42, 0.08, 0.1 * duck * this.bgmVolume, now);
    } else if (percCode === 2) {
      this.scheduleOsc(ctx, 'triangle', 980, 460, 0.04, 0.045 * duck * this.bgmVolume, now);
    }
  }

  playCustomSfx(spec: GeneratedSfxSpec): void {
    if (this.muted || this.suspended || !spec || typeof spec !== 'object') return;
    const wave = (['sine', 'square', 'sawtooth', 'triangle'].includes(spec.wave)
      ? spec.wave
      : 'triangle') as OscillatorType;
    const start = Number.isFinite(spec.freqStart) ? Math.min(12000, Math.max(40, spec.freqStart)) : 440;
    const end = Number.isFinite(spec.freqEnd) ? Math.min(12000, Math.max(35, spec.freqEnd)) : 220;
    const duration = Number.isFinite(spec.durationSec) ? Math.min(0.5, Math.max(0.03, spec.durationSec)) : 0.1;
    const volume = Number.isFinite(spec.volume) ? Math.min(0.35, Math.max(0.05, spec.volume)) : 0.1;
    this.playTone(start, end, duration, wave, volume);
  }

  playSfx(kind: string, panOffsetX = 0): void {
    if (this.muted || this.suspended) return;
    const nowMs = Date.now();
    if (kind === 'ui_hover') {
      if (nowMs - this.lastUiHoverMs < 70) return;
      this.lastUiHoverMs = nowMs;
    }
    const isUi = kind.startsWith('ui_');
    if (!isUi && kind !== 'footstep') {
      this.duckUntilMs = nowMs + 240;
    }
    const safePanOffset = Number.isFinite(panOffsetX) ? Math.max(-4800, Math.min(4800, panOffsetX)) : 0;
    const jitter = isUi ? 1 : 0.92 + Math.random() * 0.16;
    const atten = isUi ? 1 : Math.max(0.35, 1 - Math.min(1, Math.abs(safePanOffset) / 480) * 0.55);
    const pan = isUi ? 0 : Math.min(0.8, Math.max(-0.8, safePanOffset / 360));

    switch (kind) {
      case 'footstep':
        this.playTone(145 * jitter, 82 * jitter, 0.045, 'triangle', 0.09 * atten, pan);
        break;
      case 'land':
        this.playTone(135 * jitter, 58 * jitter, 0.08, 'sine', 0.14 * atten, pan);
        break;
      case 'jump':
        this.playTone(310 * jitter, 560 * jitter, 0.11, 'triangle', 0.18 * atten, pan);
        break;
      case 'dash':
        this.playTone(540 * jitter, 210 * jitter, 0.12, 'triangle', 0.16 * atten, pan);
        break;
      case 'attack':
        this.playTone(420 * jitter, 190 * jitter, 0.09, 'square', 0.14 * atten, pan);
        break;
      case 'hit':
        this.playTone(190 * jitter, 85 * jitter, 0.11, 'sawtooth', 0.2 * atten, pan);
        break;
      case 'parry':
        this.playTone(760 * jitter, 1180 * jitter, 0.16, 'triangle', 0.22 * atten, pan);
        break;
      case 'potion':
        this.playToneAtOffset(440, 880, 0.14, 'sine', 0.18, 0, 0);
        this.playToneAtOffset(660, 1180, 0.13, 'triangle', 0.14, 0, 0.05);
        break;
      case 'coin':
        this.playTone(680 * jitter, 1020 * jitter, 0.1, 'sine', 0.18 * atten, pan);
        break;
      case 'shard':
        this.playTone(520 * jitter, 1040 * jitter, 0.2, 'triangle', 0.22 * atten, pan);
        break;
      case 'switch':
        this.playTone(380 * jitter, 620 * jitter, 0.14, 'square', 0.16 * atten, pan);
        break;
      case 'gate':
        this.playTone(280 * jitter, 740 * jitter, 0.25, 'triangle', 0.22 * atten, pan);
        break;
      case 'burst':
        this.playTone(220 * jitter, 880 * jitter, 0.24, 'sawtooth', 0.22 * atten, pan);
        break;
      case 'hurt':
        this.playTone(170 * jitter, 75 * jitter, 0.16, 'sawtooth', 0.22 * atten, pan);
        break;
      case 'boss_phase':
        this.playToneAtOffset(130, 260, 0.24, 'sawtooth', 0.22, 0, 0);
        this.playToneAtOffset(196, 392, 0.2, 'square', 0.14, 0, 0.07);
        break;
      case 'level_clear':
        this.playToneAtOffset(392, 523.25, 0.13, 'triangle', 0.2, 0, 0);
        this.playToneAtOffset(523.25, 659.25, 0.15, 'triangle', 0.2, 0, 0.09);
        this.playToneAtOffset(659.25, 783.99, 0.2, 'triangle', 0.22, 0, 0.18);
        break;
      case 'victory':
        this.playToneAtOffset(523.25, 587.33, 0.13, 'triangle', 0.22, 0, 0);
        this.playToneAtOffset(659.25, 783.99, 0.14, 'triangle', 0.22, 0, 0.1);
        this.playToneAtOffset(783.99, 1046.5, 0.26, 'triangle', 0.24, 0, 0.2);
        break;
      case 'gameover':
        this.playToneAtOffset(293.66, 220, 0.16, 'sawtooth', 0.2, 0, 0);
        this.playToneAtOffset(220, 146.83, 0.2, 'sawtooth', 0.2, 0, 0.13);
        this.playToneAtOffset(146.83, 88, 0.28, 'triangle', 0.18, 0, 0.26);
        break;
      case 'ui_tab':
        this.playTone(480, 680, 0.05, 'triangle', 0.11);
        break;
      case 'ui_toggle':
        this.playTone(420, 620, 0.045, 'sine', 0.11);
        break;
      case 'ui_error':
        this.playTone(210, 140, 0.11, 'square', 0.13);
        break;
      default:
        this.playTone(620, 440, 0.04, 'sine', 0.11);
        break;
    }
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    wave: OscillatorType,
    volume: number,
    pan = 0
  ): void {
    this.playToneAtOffset(startFreq, endFreq, durationSec, wave, volume, pan, 0);
  }

  private playToneAtOffset(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    wave: OscillatorType,
    volume: number,
    pan = 0,
    offsetSec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const safeOffset = Math.max(0, Math.min(1, offsetSec));
    const scaledVol = Math.max(0.001, Math.min(0.42, volume * this.sfxVolume));
    this.scheduleOsc(ctx, wave, startFreq, endFreq, durationSec, scaledVol, ctx.currentTime + safeOffset, pan);
  }

  private scheduleOsc(
    ctx: AudioContext,
    wave: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    volume: number,
    startTime: number,
    pan = 0
  ): void {
    if (this.activeVoices >= this.maxConcurrentVoices) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const safeDur = Math.max(0.02, durationSec);
      const attackSec = Math.min(0.004, safeDur * 0.2);
      const peakGain = Math.max(0.001, Math.min(0.45, volume));
      osc.type = wave;
      osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
      osc.frequency.linearRampToValueAtTime(Math.max(20, endFreq), startTime + safeDur);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + attackSec);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + safeDur);

      const targetOut = this.outBus ?? ctx.destination;
      let panner: StereoPannerNode | null = null;
      if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
        panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(pan, startTime);
        osc.connect(gain);
        gain.connect(panner);
        panner.connect(targetOut);
      } else {
        osc.connect(gain);
        gain.connect(targetOut);
      }
      this.activeVoices++;
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        try {
          osc.onended = null;
          osc.disconnect();
          gain.disconnect();
          panner?.disconnect();
        } catch {
          // Nodes may already have been released by the browser.
        }
      };
      osc.start(startTime);
      osc.stop(startTime + safeDur + 0.01);
    } catch {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    }
  }
}

export const SoundEngine = new SoundEngineService();
