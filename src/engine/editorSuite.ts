export type EditorModuleId =
  | 'map'
  | 'character'
  | 'physics'
  | 'moves'
  | 'camera'
  | 'scene'
  | 'mode'
  | 'features'
  | 'mechanics'
  | 'screen'
  | 'audio'
  | 'io'
  | 'optimize';

export interface EditorModuleDef {
  id: EditorModuleId;
  label: string;
  shortLabel: string;
  desc: string;
}

export const EDITOR_MODULES: EditorModuleDef[] = [
  { id: 'map', label: 'Map Editor (2D/3D)', shortLabel: 'Map 2D/3D', desc: '12x8 tile grid + 3D heightmap terrain' },
  { id: 'character', label: 'Character Design (2D/3D)', shortLabel: 'Karakter', desc: '2D & 3D-Stack hero silhouette, palette & weapon' },
  { id: 'physics', label: 'Physics Editor (2D/3D)', shortLabel: 'Physics', desc: 'Gravity, speed, jump impulse, coyote & drag' },
  { id: 'moves', label: 'Moves State (2D/3D)', shortLabel: 'Moves FSM', desc: 'Frame data startup/active/recovery, parry & burst' },
  { id: 'camera', label: 'Camera Perspektif', shortLabel: 'Camera', desc: 'Perspective view, FOV, zoom, tilt & follow lag' },
  { id: 'scene', label: 'Scene Editor (2D/3D)', shortLabel: 'Scene', desc: 'Hierarchy grouping, drag canvas & colliders' },
  { id: 'mode', label: 'Mode Editor', shortLabel: 'Mode', desc: 'Campaign, 1v1 Duel, Survival, Co-Op & Online WS' },
  { id: 'features', label: 'Fitur Editor', shortLabel: 'Fitur', desc: 'Modular toggles: Parry, Boss 3-Phase, Dialogue' },
  { id: 'mechanics', label: 'Mekanik Editor', shortLabel: 'Mekanik', desc: 'No-code WHEN -> THEN rules & AI tick frequency' },
  { id: 'screen', label: 'Screen Editor', shortLabel: 'Screen HUD', desc: 'HUD layout presets, radar minimap & orientation' },
  { id: 'audio', label: 'Audio Editor', shortLabel: 'Audio', desc: 'BGM/SFX mixer, synth waveform, scale & BPM' },
  { id: 'io', label: 'IO Controller Editor', shortLabel: 'IO Control', desc: 'Touch layout, Gamepad deadzone & keybindings' },
  { id: 'optimize', label: 'Optimasi Editor', shortLabel: 'Optimasi', desc: 'Hardware tier, DPR cap, particle pool & A70 budget' }
];

export type MoveStateName = 'idle' | 'walk' | 'jump' | 'dash' | 'attack' | 'parry' | 'burst';

export const MOVE_STATE_NAMES: MoveStateName[] = [
  'idle',
  'walk',
  'jump',
  'dash',
  'attack',
  'parry',
  'burst'
];

export interface MoveStateFrameSpec {
  state: MoveStateName;
  startupFrames: number;
  activeFrames: number;
  recoveryFrames: number;
  damage: number;
  knockback: number;
  hitstopMs: number;
  iFramesMs: number;
  energyCost: number;
}

export interface UnifiedEditorConfig {
  map: {
    dimension: '2D' | '3D';
    cols: number;
    rows: number;
    cells: number[]; // 0=empty, 1=ground, 2=platform, 3=hazard, 4=shard_spawn
    heights: number[]; // 1..4 for 3D extrusion
    seed: number;
    biome: 'dawn' | 'storm' | 'obsidian';
    customSolidEnabled: boolean;
  };
  character: {
    dimension: '2D' | '3D-Stack';
    name: string;
    archetype: 'Guardian' | 'Blader' | 'Chrono' | 'Lumina';
    weapon: 'Lantern Blade' | 'Star Staff' | 'Shadow Fang' | 'Crystal Bow';
    primaryColor: string;
    cloakColor: string;
    accentColor: string;
    scale: number;
    cloakLength: number;
  };
  physics: {
    dimension: '2D' | '3D';
    gravityScale: number;
    moveSpeedScale: number;
    jumpImpulse: number;
    coyoteMs: number;
    jumpBufferMs: number;
    airDrag: number;
    restitution: number;
  };
  moves: {
    dimension: '2D' | '3D';
    doubleJumpEnabled: boolean;
    airDashEnabled: boolean;
    states: Record<MoveStateName, MoveStateFrameSpec>;
  };
  camera: {
    zoom: number;
    fovDeg: number;
    tiltDeg: number;
    followLag: number;
    lookAheadPx: number;
    shakeScale: number;
  };
  mode: {
    rulePreset: 'campaign' | 'duel_1v1' | 'wave_survival' | 'time_attack' | 'coop_ai' | 'autopilot';
    difficulty: 'Easy' | 'Normal' | 'Hard';
    timeLimitSec: number;
    targetScore: number;
  };
  features: {
    dashParry: boolean;
    comboMultiplier: boolean;
    floorSwitches: boolean;
    healingPotions: boolean;
    weatherParticles: boolean;
    companionAutoHeal: boolean;
    bossThreePhase: boolean;
    branchingDialogue: boolean;
    autoCheckpoint: boolean;
  };
  mechanics: {
    spawnDensity: 'low' | 'balanced' | 'intense';
    aiTickHz: 15 | 30 | 60;
  };
  screen: {
    hudLayout: 'minimal' | 'standard' | 'boss_focus';
    showHpEnergy: boolean;
    showScoreCoins: boolean;
    showFpsMeter: boolean;
    showObjective: boolean;
    showMinimap: boolean;
    titleSubtitle: string;
    orientationLock: 'auto' | 'portrait' | 'landscape';
  };
  audio: {
    bgmVolume: number;
    sfxVolume: number;
    preferredWave: 'triangle' | 'square' | 'sawtooth';
    scale: 'pentatonic' | 'dorian' | 'phrygian';
    bpm: number;
  };
  io: {
    autoPollGamepad: boolean;
    gamepadDeadzone: number;
    moveLeftKey: string;
    moveRightKey: string;
    jumpKey: string;
    attackKey: string;
    dashKey: string;
    burstKey: string;
    potionKey: string;
  };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function safeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function defaultMapCells(): number[] {
  return Array.from({ length: 12 * 8 }, (_, idx) => {
    const y = Math.floor(idx / 12);
    const x = idx % 12;
    if (y === 7) return 1;
    if (y === 5 && x >= 2 && x <= 4) return 2;
    if (y === 4 && x >= 7 && x <= 9) return 2;
    if (y === 6 && x === 10) return 3;
    return 0;
  });
}

function defaultMapHeights(): number[] {
  return Array.from({ length: 12 * 8 }, (_, idx) => {
    const y = Math.floor(idx / 12);
    if (y === 7) return 1;
    if (y === 5) return 2;
    if (y === 4) return 3;
    return 1;
  });
}

export function createDefaultMoveStates(): Record<MoveStateName, MoveStateFrameSpec> {
  return {
    idle: { state: 'idle', startupFrames: 0, activeFrames: 24, recoveryFrames: 0, damage: 0, knockback: 0, hitstopMs: 0, iFramesMs: 0, energyCost: 0 },
    walk: { state: 'walk', startupFrames: 2, activeFrames: 16, recoveryFrames: 2, damage: 0, knockback: 0, hitstopMs: 0, iFramesMs: 0, energyCost: 0 },
    jump: { state: 'jump', startupFrames: 2, activeFrames: 14, recoveryFrames: 4, damage: 0, knockback: 0, hitstopMs: 0, iFramesMs: 0, energyCost: 0 },
    dash: { state: 'dash', startupFrames: 2, activeFrames: 11, recoveryFrames: 6, damage: 16, knockback: 180, hitstopMs: 25, iFramesMs: 220, energyCost: 0 },
    attack: { state: 'attack', startupFrames: 3, activeFrames: 10, recoveryFrames: 8, damage: 22, knockback: 120, hitstopMs: 35, iFramesMs: 0, energyCost: 0 },
    parry: { state: 'parry', startupFrames: 1, activeFrames: 14, recoveryFrames: 5, damage: 18, knockback: 220, hitstopMs: 45, iFramesMs: 240, energyCost: 0 },
    burst: { state: 'burst', startupFrames: 4, activeFrames: 14, recoveryFrames: 10, damage: 36, knockback: 260, hitstopMs: 55, iFramesMs: 180, energyCost: 45 }
  };
}

export function createDefaultUnifiedEditorConfig(): UnifiedEditorConfig {
  return {
    map: {
      dimension: '3D',
      cols: 12,
      rows: 8,
      cells: defaultMapCells(),
      heights: defaultMapHeights(),
      seed: 707,
      biome: 'dawn',
      customSolidEnabled: true
    },
    character: {
      dimension: '3D-Stack',
      name: 'Bowo Penjaga',
      archetype: 'Guardian',
      weapon: 'Lantern Blade',
      primaryColor: '#38bdf8',
      cloakColor: '#10b981',
      accentColor: '#fde047',
      scale: 1.0,
      cloakLength: 1.0
    },
    physics: {
      dimension: '2D',
      gravityScale: 1.0,
      moveSpeedScale: 1.0,
      jumpImpulse: 375,
      coyoteMs: 110,
      jumpBufferMs: 120,
      airDrag: 0.35,
      restitution: 0.0
    },
    moves: {
      dimension: '2D',
      doubleJumpEnabled: false,
      airDashEnabled: true,
      states: createDefaultMoveStates()
    },
    camera: {
      zoom: 1.0,
      fovDeg: 62,
      tiltDeg: 18,
      followLag: 0.16,
      lookAheadPx: 42,
      shakeScale: 1.0
    },
    mode: {
      rulePreset: 'campaign',
      difficulty: 'Normal',
      timeLimitSec: 180,
      targetScore: 1200
    },
    features: {
      dashParry: true,
      comboMultiplier: true,
      floorSwitches: true,
      healingPotions: true,
      weatherParticles: true,
      companionAutoHeal: true,
      bossThreePhase: true,
      branchingDialogue: true,
      autoCheckpoint: true
    },
    mechanics: {
      spawnDensity: 'balanced',
      aiTickHz: 15
    },
    screen: {
      hudLayout: 'standard',
      showHpEnergy: true,
      showScoreCoins: true,
      showFpsMeter: true,
      showObjective: true,
      showMinimap: true,
      titleSubtitle: 'Penjaga Cahaya Nusantara',
      orientationLock: 'auto'
    },
    audio: {
      bgmVolume: 0.85,
      sfxVolume: 0.9,
      preferredWave: 'triangle',
      scale: 'pentatonic',
      bpm: 124
    },
    io: {
      autoPollGamepad: true,
      gamepadDeadzone: 0.14,
      moveLeftKey: 'KeyA',
      moveRightKey: 'KeyD',
      jumpKey: 'Space',
      attackKey: 'KeyJ',
      dashKey: 'KeyK',
      burstKey: 'KeyL',
      potionKey: 'KeyH'
    }
  };
}

export function sanitizeUnifiedEditorConfig(
  raw: Partial<UnifiedEditorConfig> | null | undefined
): UnifiedEditorConfig {
  const def = createDefaultUnifiedEditorConfig();
  if (!raw || typeof raw !== 'object') return def;

  const cells =
    Array.isArray(raw.map?.cells) && raw.map.cells.length === 96
      ? raw.map.cells.map((c) => Math.round(clampNum(c, 0, 4, 0)))
      : def.map.cells;
  const heights =
    Array.isArray(raw.map?.heights) && raw.map.heights.length === 96
      ? raw.map.heights.map((h) => Math.round(clampNum(h, 1, 4, 1)))
      : def.map.heights;

  const states = { ...def.moves.states };
  if (raw.moves?.states) {
    for (const key of MOVE_STATE_NAMES) {
      const s = raw.moves.states[key];
      const d = def.moves.states[key];
      if (s && typeof s === 'object') {
        states[key] = {
          state: key,
          startupFrames: Math.round(clampNum(s.startupFrames, 0, 30, d.startupFrames)),
          activeFrames: Math.round(clampNum(s.activeFrames, 1, 60, d.activeFrames)),
          recoveryFrames: Math.round(clampNum(s.recoveryFrames, 0, 45, d.recoveryFrames)),
          damage: Math.round(clampNum(s.damage, 0, 120, d.damage)),
          knockback: Math.round(clampNum(s.knockback, 0, 600, d.knockback)),
          hitstopMs: Math.round(clampNum(s.hitstopMs, 0, 180, d.hitstopMs)),
          iFramesMs: Math.round(clampNum(s.iFramesMs, 0, 800, d.iFramesMs)),
          energyCost: Math.round(clampNum(s.energyCost, 0, 100, d.energyCost))
        };
      }
    }
  }

  const aiHzRaw = raw.mechanics?.aiTickHz;
  const aiTickHz: 15 | 30 | 60 = aiHzRaw === 30 || aiHzRaw === 60 ? aiHzRaw : 15;

  return {
    map: {
      dimension: raw.map?.dimension === '2D' ? '2D' : '3D',
      cols: 12,
      rows: 8,
      cells,
      heights,
      seed: Math.round(clampNum(raw.map?.seed, 1, 999999, def.map.seed)),
      biome:
        raw.map?.biome === 'storm' || raw.map?.biome === 'obsidian' ? raw.map.biome : 'dawn',
      customSolidEnabled: raw.map?.customSolidEnabled ?? def.map.customSolidEnabled
    },
    character: {
      dimension: raw.character?.dimension === '2D' ? '2D' : '3D-Stack',
      name: (typeof raw.character?.name === 'string' && raw.character.name.trim()
        ? raw.character.name.trim()
        : def.character.name
      ).slice(0, 32),
      archetype:
        raw.character?.archetype === 'Blader' ||
        raw.character?.archetype === 'Chrono' ||
        raw.character?.archetype === 'Lumina'
          ? raw.character.archetype
          : 'Guardian',
      weapon:
        raw.character?.weapon === 'Star Staff' ||
        raw.character?.weapon === 'Shadow Fang' ||
        raw.character?.weapon === 'Crystal Bow'
          ? raw.character.weapon
          : 'Lantern Blade',
      primaryColor: safeHex(raw.character?.primaryColor, def.character.primaryColor),
      cloakColor: safeHex(raw.character?.cloakColor, def.character.cloakColor),
      accentColor: safeHex(raw.character?.accentColor, def.character.accentColor),
      scale: Number(clampNum(raw.character?.scale, 0.7, 1.5, def.character.scale).toFixed(2)),
      cloakLength: Number(clampNum(raw.character?.cloakLength, 0.6, 1.6, def.character.cloakLength).toFixed(2))
    },
    physics: {
      dimension: raw.physics?.dimension === '3D' ? '3D' : '2D',
      gravityScale: Number(clampNum(raw.physics?.gravityScale, 0.1, 2.5, def.physics.gravityScale).toFixed(2)),
      moveSpeedScale: Number(clampNum(raw.physics?.moveSpeedScale, 0.5, 2.0, def.physics.moveSpeedScale).toFixed(2)),
      jumpImpulse: Math.round(clampNum(raw.physics?.jumpImpulse, 220, 560, def.physics.jumpImpulse)),
      coyoteMs: Math.round(clampNum(raw.physics?.coyoteMs, 0, 260, def.physics.coyoteMs)),
      jumpBufferMs: Math.round(clampNum(raw.physics?.jumpBufferMs, 0, 260, def.physics.jumpBufferMs)),
      airDrag: Number(clampNum(raw.physics?.airDrag, 0.08, 0.8, def.physics.airDrag).toFixed(2)),
      restitution: Number(clampNum(raw.physics?.restitution, 0, 0.85, def.physics.restitution).toFixed(2))
    },
    moves: {
      dimension: raw.moves?.dimension === '3D' ? '3D' : '2D',
      doubleJumpEnabled: Boolean(raw.moves?.doubleJumpEnabled ?? def.moves.doubleJumpEnabled),
      airDashEnabled: Boolean(raw.moves?.airDashEnabled ?? def.moves.airDashEnabled),
      states
    },
    camera: {
      zoom: Number(clampNum(raw.camera?.zoom, 0.75, 1.45, def.camera.zoom).toFixed(2)),
      fovDeg: Math.round(clampNum(raw.camera?.fovDeg, 45, 95, def.camera.fovDeg)),
      tiltDeg: Math.round(clampNum(raw.camera?.tiltDeg, 0, 45, def.camera.tiltDeg)),
      followLag: Number(clampNum(raw.camera?.followLag, 0.05, 0.4, def.camera.followLag).toFixed(2)),
      lookAheadPx: Math.round(clampNum(raw.camera?.lookAheadPx, 0, 120, def.camera.lookAheadPx)),
      shakeScale: Number(clampNum(raw.camera?.shakeScale, 0, 1.5, def.camera.shakeScale).toFixed(2))
    },
    mode: {
      rulePreset:
        raw.mode?.rulePreset === 'duel_1v1' ||
        raw.mode?.rulePreset === 'wave_survival' ||
        raw.mode?.rulePreset === 'time_attack' ||
        raw.mode?.rulePreset === 'coop_ai' ||
        raw.mode?.rulePreset === 'autopilot'
          ? raw.mode.rulePreset
          : 'campaign',
      difficulty:
        raw.mode?.difficulty === 'Easy' || raw.mode?.difficulty === 'Hard'
          ? raw.mode.difficulty
          : 'Normal',
      timeLimitSec: Math.round(clampNum(raw.mode?.timeLimitSec, 45, 600, def.mode.timeLimitSec)),
      targetScore: Math.round(clampNum(raw.mode?.targetScore, 300, 9999, def.mode.targetScore))
    },
    features: {
      ...def.features,
      ...(raw.features ?? {})
    },
    mechanics: {
      spawnDensity:
        raw.mechanics?.spawnDensity === 'low' || raw.mechanics?.spawnDensity === 'intense'
          ? raw.mechanics.spawnDensity
          : 'balanced',
      aiTickHz
    },
    screen: {
      hudLayout:
        raw.screen?.hudLayout === 'minimal' || raw.screen?.hudLayout === 'boss_focus'
          ? raw.screen.hudLayout
          : 'standard',
      showHpEnergy: raw.screen?.showHpEnergy ?? def.screen.showHpEnergy,
      showScoreCoins: raw.screen?.showScoreCoins ?? def.screen.showScoreCoins,
      showFpsMeter: raw.screen?.showFpsMeter ?? def.screen.showFpsMeter,
      showObjective: raw.screen?.showObjective ?? def.screen.showObjective,
      showMinimap: raw.screen?.showMinimap ?? def.screen.showMinimap,
      titleSubtitle: (typeof raw.screen?.titleSubtitle === 'string'
        ? raw.screen.titleSubtitle
        : def.screen.titleSubtitle
      ).slice(0, 64),
      orientationLock:
        raw.screen?.orientationLock === 'portrait' || raw.screen?.orientationLock === 'landscape'
          ? raw.screen.orientationLock
          : 'auto'
    },
    audio: {
      bgmVolume: Number(clampNum(raw.audio?.bgmVolume, 0, 1, def.audio.bgmVolume).toFixed(2)),
      sfxVolume: Number(clampNum(raw.audio?.sfxVolume, 0, 1, def.audio.sfxVolume).toFixed(2)),
      preferredWave:
        raw.audio?.preferredWave === 'square' || raw.audio?.preferredWave === 'sawtooth'
          ? raw.audio.preferredWave
          : 'triangle',
      scale:
        raw.audio?.scale === 'dorian' || raw.audio?.scale === 'phrygian'
          ? raw.audio.scale
          : 'pentatonic',
      bpm: Math.round(clampNum(raw.audio?.bpm, 80, 180, def.audio.bpm))
    },
    io: {
      autoPollGamepad: raw.io?.autoPollGamepad ?? def.io.autoPollGamepad,
      gamepadDeadzone: Number(clampNum(raw.io?.gamepadDeadzone, 0.05, 0.4, def.io.gamepadDeadzone).toFixed(2)),
      moveLeftKey: typeof raw.io?.moveLeftKey === 'string' ? raw.io.moveLeftKey : def.io.moveLeftKey,
      moveRightKey: typeof raw.io?.moveRightKey === 'string' ? raw.io.moveRightKey : def.io.moveRightKey,
      jumpKey: typeof raw.io?.jumpKey === 'string' ? raw.io.jumpKey : def.io.jumpKey,
      attackKey: typeof raw.io?.attackKey === 'string' ? raw.io.attackKey : def.io.attackKey,
      dashKey: typeof raw.io?.dashKey === 'string' ? raw.io.dashKey : def.io.dashKey,
      burstKey: typeof raw.io?.burstKey === 'string' ? raw.io.burstKey : def.io.burstKey,
      potionKey: typeof raw.io?.potionKey === 'string' ? raw.io.potionKey : def.io.potionKey
    }
  };
}

export function paintEditorMapCell(
  cfg: UnifiedEditorConfig,
  col: number,
  row: number,
  tileType: number,
  height = 2
): UnifiedEditorConfig {
  const c = Math.max(0, Math.min(cfg.map.cols - 1, Math.floor(col)));
  const r = Math.max(0, Math.min(cfg.map.rows - 1, Math.floor(row)));
  const idx = r * cfg.map.cols + c;
  const safeTile = Math.max(0, Math.min(4, Math.floor(tileType)));
  const safeH = Math.max(1, Math.min(4, Math.floor(height)));
  const nextCells = [...cfg.map.cells];
  const nextHeights = [...cfg.map.heights];
  nextCells[idx] = safeTile;
  nextHeights[idx] = safeTile === 0 ? 1 : safeH;
  return {
    ...cfg,
    map: {
      ...cfg.map,
      cells: nextCells,
      heights: nextHeights
    }
  };
}

export function generateSeededEditorMap(
  cfg: UnifiedEditorConfig,
  seed: number,
  biome: 'dawn' | 'storm' | 'obsidian' = cfg.map.biome
): UnifiedEditorConfig {
  let state = (Math.floor(seed) || 707) | 0;
  const nextRand = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  const cells = new Array<number>(96).fill(0);
  const heights = new Array<number>(96).fill(1);
  for (let c = 0; c < 12; c++) {
    cells[7 * 12 + c] = 1;
    heights[7 * 12 + c] = biome === 'obsidian' ? 2 : 1;
    if (c >= 2 && c <= 10 && nextRand() > 0.52) {
      const platRow = 3 + Math.floor(nextRand() * 3);
      cells[platRow * 12 + c] = 2;
      heights[platRow * 12 + c] = 2 + Math.floor(nextRand() * 3);
    }
    if (c >= 3 && c <= 9 && nextRand() > 0.8) {
      cells[6 * 12 + c] = 3;
      heights[6 * 12 + c] = 2;
    }
  }
  cells[2 * 12 + 5] = 4;
  cells[2 * 12 + 9] = 4;
  return {
    ...cfg,
    map: {
      ...cfg.map,
      seed: Math.abs(Math.floor(seed) || 707),
      biome,
      cells,
      heights
    }
  };
}

export function updateMoveStateSpec(
  cfg: UnifiedEditorConfig,
  stateName: MoveStateName,
  patch: Partial<MoveStateFrameSpec>
): UnifiedEditorConfig {
  const prev = cfg.moves.states[stateName];
  const merged = { ...prev, ...patch, state: stateName };
  return sanitizeUnifiedEditorConfig({
    ...cfg,
    moves: {
      ...cfg.moves,
      states: {
        ...cfg.moves.states,
        [stateName]: merged
      }
    }
  });
}

export function computeMoveTotalFrames(spec: MoveStateFrameSpec): number {
  return spec.startupFrames + spec.activeFrames + spec.recoveryFrames;
}

export function applyUnifiedConfigSummary(cfg: UnifiedEditorConfig): string {
  const solidTiles = cfg.map.cells.filter((c) => c > 0).length;
  const activeFeatures = Object.values(cfg.features).filter(Boolean).length;
  return `${cfg.character.name} (${cfg.character.dimension}) · Map ${solidTiles} tiles (${cfg.map.dimension}) · Grav ${cfg.physics.gravityScale}x · ${activeFeatures}/9 Fitur · AI ${cfg.mechanics.aiTickHz}Hz`;
}
