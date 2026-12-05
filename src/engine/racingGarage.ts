import {
  type RacingCameraProfile,
  type RacingEventKind,
  type RacingHandlingProfile,
  type RacingRouteRecipe,
  type RacingVehicleClass
} from './racingContracts';
import { DEFAULT_RACING_TUNING, type RacingVehicleTuning } from './racingPhysics';

export interface RacingVehicleClassSpec {
  id: RacingVehicleClass;
  label: string;
  summary: string;
  baseTuning: Readonly<RacingVehicleTuning>;
  defaultHandling: RacingHandlingProfile;
  widthM: number;
  heightM: number;
  offroadGripBonus: number;
}

export const VEHICLE_CLASS_SPECS: Record<RacingVehicleClass, RacingVehicleClassSpec> = {
  car: {
    id: 'car',
    label: 'Sport Coupe',
    summary: 'Seimbang, akselerasi tajam & stabil di aspal.',
    baseTuning: { ...DEFAULT_RACING_TUNING },
    defaultHandling: 'arcade',
    widthM: 1.9,
    heightM: 1.35,
    offroadGripBonus: 0
  },
  motorcycle: {
    id: 'motorcycle',
    label: 'Superbike / Motor',
    summary: 'Akselerasi kilat & tikungan lincah, top speed tinggi.',
    baseTuning: {
      maxForwardSpeedMps: 78,
      maxReverseSpeedMps: 6,
      accelerationMps2: 11.2,
      brakingMps2: 20,
      rollingDrag: 0.015,
      steeringResponse: 2.25
    },
    defaultHandling: 'simulation',
    widthM: 0.85,
    heightM: 1.25,
    offroadGripBonus: -0.05
  },
  suv: {
    id: 'suv',
    label: 'Rally SUV',
    summary: 'Tangguh di basah & kerikil dengan stabilitas ekstra.',
    baseTuning: {
      maxForwardSpeedMps: 64,
      maxReverseSpeedMps: 11,
      accelerationMps2: 7.8,
      brakingMps2: 17.5,
      rollingDrag: 0.02,
      steeringResponse: 1.55
    },
    defaultHandling: 'arcade',
    widthM: 2.05,
    heightM: 1.72,
    offroadGripBonus: 0.14
  },
  truck: {
    id: 'truck',
    label: 'Heavy Truck',
    summary: 'Torsi besar, rem berat, bodi lebar untuk trek kasar.',
    baseTuning: {
      maxForwardSpeedMps: 56,
      maxReverseSpeedMps: 10,
      accelerationMps2: 6.4,
      brakingMps2: 15,
      rollingDrag: 0.024,
      steeringResponse: 1.3
    },
    defaultHandling: 'simulation',
    widthM: 2.35,
    heightM: 2.4,
    offroadGripBonus: 0.18
  },
  offroad: {
    id: 'offroad',
    label: 'Baja Offroad 4x4',
    summary: 'Suspensi tinggi, ahli pasir, tanah, dan salju.',
    baseTuning: {
      maxForwardSpeedMps: 66,
      maxReverseSpeedMps: 12,
      accelerationMps2: 8.9,
      brakingMps2: 19,
      rollingDrag: 0.019,
      steeringResponse: 1.85
    },
    defaultHandling: 'drift',
    widthM: 2.1,
    heightM: 1.82,
    offroadGripBonus: 0.24
  }
};

export interface RacingPaintSpec {
  id: string;
  label: string;
  primaryHex: string;
  accentHex: string;
}

export const RACING_PAINTS: readonly RacingPaintSpec[] = [
  { id: 'cobalt', label: 'Cobalt Blue', primaryHex: '#38bdf8', accentHex: '#e0f2fe' },
  { id: 'crimson', label: 'Crimson Red', primaryHex: '#f43f5e', accentHex: '#ffe4e6' },
  { id: 'emerald', label: 'Emerald Mint', primaryHex: '#10b981', accentHex: '#d1fae5' },
  { id: 'amber', label: 'Solar Amber', primaryHex: '#f59e0b', accentHex: '#fef3c7' },
  { id: 'violet', label: 'Neon Violet', primaryHex: '#a855f7', accentHex: '#f3e8ff' },
  { id: 'obsidian', label: 'Carbon Black', primaryHex: '#334155', accentHex: '#38bdf8' }
];

export interface RacingLiverySpec {
  id: string;
  label: string;
  pattern: 'solid' | 'stripes' | 'cyber' | 'rally' | 'flame';
}

export const RACING_LIVERIES: readonly RacingLiverySpec[] = [
  { id: 'solid', label: 'Clean Gloss', pattern: 'solid' },
  { id: 'racing-stripes', label: 'Twin Stripes', pattern: 'stripes' },
  { id: 'cyber-grid', label: 'Cyber Neon', pattern: 'cyber' },
  { id: 'rally-number', label: 'Rally #07', pattern: 'rally' },
  { id: 'flame', label: 'Turbo Streak', pattern: 'flame' }
];

export type RacingUpgradeSlot = 'engine' | 'tires' | 'suspension' | 'gearbox';

export interface RacingUpgradePart {
  id: string;
  slot: RacingUpgradeSlot;
  tier: 1 | 2;
  name: string;
  cost: number;
  compatibleClasses: readonly RacingVehicleClass[];
  prerequisitePartId?: string;
  summary: string;
  deltas: Partial<RacingVehicleTuning>;
}

export const RACING_UPGRADE_PARTS: readonly RacingUpgradePart[] = [
  {
    id: 'eng_t1',
    slot: 'engine',
    tier: 1,
    name: 'ECU Stage 1',
    cost: 150,
    compatibleClasses: ['car', 'motorcycle', 'suv', 'truck', 'offroad'],
    summary: '+6 m/s Top Speed · +1.4 m/s2 Accel',
    deltas: { maxForwardSpeedMps: 6, accelerationMps2: 1.4 }
  },
  {
    id: 'eng_t2',
    slot: 'engine',
    tier: 2,
    name: 'Twin-Turbo Stage 2',
    cost: 350,
    compatibleClasses: ['car', 'suv', 'offroad'],
    prerequisitePartId: 'eng_t1',
    summary: '+12 m/s Top Speed · +2.6 m/s2 Accel',
    deltas: { maxForwardSpeedMps: 12, accelerationMps2: 2.6 }
  },
  {
    id: 'moto_aero_t2',
    slot: 'engine',
    tier: 2,
    name: 'Moto Carbon Ram-Air',
    cost: 320,
    compatibleClasses: ['motorcycle'],
    prerequisitePartId: 'eng_t1',
    summary: '+14 m/s Top Speed · +3.0 m/s2 Accel (Khusus Motor)',
    deltas: { maxForwardSpeedMps: 14, accelerationMps2: 3.0 }
  },
  {
    id: 'truck_diesel_t2',
    slot: 'engine',
    tier: 2,
    name: 'Heavy Intercooler Torque',
    cost: 300,
    compatibleClasses: ['truck', 'suv', 'offroad'],
    prerequisitePartId: 'eng_t1',
    summary: '+10 m/s Top Speed · +3.2 m/s2 Accel (Heavy/SUV)',
    deltas: { maxForwardSpeedMps: 10, accelerationMps2: 3.2 }
  },
  {
    id: 'tires_t1',
    slot: 'tires',
    tier: 1,
    name: 'Sport Compound Tires',
    cost: 120,
    compatibleClasses: ['car', 'motorcycle', 'suv', 'truck', 'offroad'],
    summary: '+0.28 Steering · +2.5 m/s2 Braking',
    deltas: { steeringResponse: 0.28, brakingMps2: 2.5 }
  },
  {
    id: 'tires_t2',
    slot: 'tires',
    tier: 2,
    name: 'Semi-Slick / All-Terrain Pro',
    cost: 280,
    compatibleClasses: ['car', 'motorcycle', 'suv', 'truck', 'offroad'],
    prerequisitePartId: 'tires_t1',
    summary: '+0.52 Steering · +4.8 m/s2 Braking',
    deltas: { steeringResponse: 0.52, brakingMps2: 4.8 }
  },
  {
    id: 'susp_t1',
    slot: 'suspension',
    tier: 1,
    name: 'Coilover Tuned Kit',
    cost: 140,
    compatibleClasses: ['car', 'motorcycle', 'suv', 'truck', 'offroad'],
    summary: '+0.22 Steering · -0.002 Drag',
    deltas: { steeringResponse: 0.22, rollingDrag: -0.002 }
  },
  {
    id: 'gear_t1',
    slot: 'gearbox',
    tier: 1,
    name: 'Close-Ratio 6-Speed',
    cost: 160,
    compatibleClasses: ['car', 'motorcycle', 'suv', 'truck', 'offroad'],
    summary: '+1.8 m/s2 Accel · +3 m/s Reverse',
    deltas: { accelerationMps2: 1.8, maxReverseSpeedMps: 3 }
  }
];

export interface RacingGarageLoadout {
  vehicleClass: RacingVehicleClass;
  handling: RacingHandlingProfile;
  event: RacingEventKind;
  camera: RacingCameraProfile;
  paintId: string;
  liveryId: string;
  installedParts: Partial<Record<RacingUpgradeSlot, string>>;
  ownedPartIds: string[];
}

export interface RacingGarageTuningResult {
  beforeTuning: RacingVehicleTuning;
  afterTuning: RacingVehicleTuning;
  deltas: RacingVehicleTuning;
  valid: boolean;
  issues: string[];
}

export interface RacingCareerRecord {
  credits: number;
  racesCompleted: number;
  wins: number;
  bestTimeByBiomeMs: Partial<Record<RacingRouteRecipe['biome'], number>>;
  bestDriftByBiome: Partial<Record<RacingRouteRecipe['biome'], number>>;
  recentReplayTags: string[];
}

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function createDefaultGarageLoadout(
  vehicleClass: RacingVehicleClass = 'car',
  handling?: RacingHandlingProfile
): RacingGarageLoadout {
  const spec = VEHICLE_CLASS_SPECS[vehicleClass] ?? VEHICLE_CLASS_SPECS.car;
  return {
    vehicleClass: spec.id,
    handling: handling ?? spec.defaultHandling,
    event: 'circuit',
    camera: 'chase',
    paintId: 'cobalt',
    liveryId: 'racing-stripes',
    installedParts: {},
    ownedPartIds: []
  };
}

export function sanitizeGarageLoadout(raw: unknown): RacingGarageLoadout {
  const base = createDefaultGarageLoadout('car');
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<RacingGarageLoadout>;
  const vehicleClass: RacingVehicleClass =
    obj.vehicleClass && obj.vehicleClass in VEHICLE_CLASS_SPECS ? obj.vehicleClass : 'car';
  const handling: RacingHandlingProfile =
    obj.handling === 'arcade' || obj.handling === 'simulation' || obj.handling === 'drift'
      ? obj.handling
      : VEHICLE_CLASS_SPECS[vehicleClass].defaultHandling;
  const event: RacingEventKind =
    obj.event === 'circuit' ||
    obj.event === 'time-trial' ||
    obj.event === 'street' ||
    obj.event === 'offroad' ||
    obj.event === 'free-roam' ||
    obj.event === 'drift-challenge'
      ? obj.event
      : 'circuit';
  const camera: RacingCameraProfile =
    obj.camera === 'chase' || obj.camera === 'hood' || obj.camera === 'cockpit' || obj.camera === 'replay'
      ? obj.camera
      : 'chase';
  const paintId = RACING_PAINTS.some((p) => p.id === obj.paintId) ? obj.paintId! : 'cobalt';
  const liveryId = RACING_LIVERIES.some((l) => l.id === obj.liveryId) ? obj.liveryId! : 'racing-stripes';
  const ownedSet = new Set<string>();
  if (Array.isArray(obj.ownedPartIds)) {
    for (const id of obj.ownedPartIds) {
      if (typeof id === 'string' && RACING_UPGRADE_PARTS.some((p) => p.id === id)) {
        ownedSet.add(id);
      }
    }
  }
  const installedParts: Partial<Record<RacingUpgradeSlot, string>> = {};
  if (obj.installedParts && typeof obj.installedParts === 'object') {
    (['engine', 'tires', 'suspension', 'gearbox'] as RacingUpgradeSlot[]).forEach((slot) => {
      const partId = obj.installedParts?.[slot];
      const part = RACING_UPGRADE_PARTS.find((p) => p.id === partId && p.slot === slot);
      if (part && part.compatibleClasses.includes(vehicleClass)) {
        installedParts[slot] = part.id;
        ownedSet.add(part.id);
      }
    });
  }
  return {
    vehicleClass,
    handling,
    event,
    camera,
    paintId,
    liveryId,
    installedParts,
    ownedPartIds: Array.from(ownedSet)
  };
}

/**
 * Pure mechanical tuning evaluator. Cosmetics (paintId, liveryId) NEVER affect physics stats.
 */
export function computeGarageTuning(loadout: RacingGarageLoadout): RacingGarageTuningResult {
  const spec = VEHICLE_CLASS_SPECS[loadout.vehicleClass] ?? VEHICLE_CLASS_SPECS.car;
  const beforeTuning: RacingVehicleTuning = { ...spec.baseTuning };
  const issues: string[] = [];

  let maxForwardSpeedMps = beforeTuning.maxForwardSpeedMps;
  let maxReverseSpeedMps = beforeTuning.maxReverseSpeedMps;
  let accelerationMps2 = beforeTuning.accelerationMps2;
  let brakingMps2 = beforeTuning.brakingMps2;
  let rollingDrag = beforeTuning.rollingDrag;
  let steeringResponse = beforeTuning.steeringResponse;

  (['engine', 'tires', 'suspension', 'gearbox'] as RacingUpgradeSlot[]).forEach((slot) => {
    const partId = loadout.installedParts[slot];
    if (!partId) return;
    const part = RACING_UPGRADE_PARTS.find((p) => p.id === partId);
    if (!part) {
      issues.push(`Part '${partId}' pada slot ${slot} tidak dikenal.`);
      return;
    }
    if (part.slot !== slot) {
      issues.push(`Part '${part.name}' salah slot (${part.slot} != ${slot}).`);
      return;
    }
    if (!part.compatibleClasses.includes(loadout.vehicleClass)) {
      issues.push(`Part '${part.name}' tidak kompatibel dengan kelas ${loadout.vehicleClass}.`);
      return;
    }
    maxForwardSpeedMps += part.deltas.maxForwardSpeedMps ?? 0;
    maxReverseSpeedMps += part.deltas.maxReverseSpeedMps ?? 0;
    accelerationMps2 += part.deltas.accelerationMps2 ?? 0;
    brakingMps2 += part.deltas.brakingMps2 ?? 0;
    rollingDrag += part.deltas.rollingDrag ?? 0;
    steeringResponse += part.deltas.steeringResponse ?? 0;
  });

  const afterTuning: RacingVehicleTuning = {
    maxForwardSpeedMps: Number(clampFinite(maxForwardSpeedMps, 20, 115, beforeTuning.maxForwardSpeedMps).toFixed(2)),
    maxReverseSpeedMps: Number(clampFinite(maxReverseSpeedMps, 4, 25, beforeTuning.maxReverseSpeedMps).toFixed(2)),
    accelerationMps2: Number(clampFinite(accelerationMps2, 3, 25, beforeTuning.accelerationMps2).toFixed(2)),
    brakingMps2: Number(clampFinite(brakingMps2, 6, 35, beforeTuning.brakingMps2).toFixed(2)),
    rollingDrag: Number(clampFinite(rollingDrag, 0.008, 0.12, beforeTuning.rollingDrag).toFixed(4)),
    steeringResponse: Number(clampFinite(steeringResponse, 0.8, 4.5, beforeTuning.steeringResponse).toFixed(2))
  };

  const deltas: RacingVehicleTuning = {
    maxForwardSpeedMps: Number((afterTuning.maxForwardSpeedMps - beforeTuning.maxForwardSpeedMps).toFixed(2)),
    maxReverseSpeedMps: Number((afterTuning.maxReverseSpeedMps - beforeTuning.maxReverseSpeedMps).toFixed(2)),
    accelerationMps2: Number((afterTuning.accelerationMps2 - beforeTuning.accelerationMps2).toFixed(2)),
    brakingMps2: Number((afterTuning.brakingMps2 - beforeTuning.brakingMps2).toFixed(2)),
    rollingDrag: Number((afterTuning.rollingDrag - beforeTuning.rollingDrag).toFixed(4)),
    steeringResponse: Number((afterTuning.steeringResponse - beforeTuning.steeringResponse).toFixed(2))
  };

  return {
    beforeTuning,
    afterTuning,
    deltas,
    valid: issues.length === 0,
    issues
  };
}

export function validateUpgradePurchase(params: {
  partId: string;
  loadout: RacingGarageLoadout;
  credits: number;
}): {
  ok: boolean;
  reason?: string;
  part?: RacingUpgradePart;
  nextCredits: number;
  nextLoadout: RacingGarageLoadout;
  tuningPreview?: RacingGarageTuningResult;
} {
  const safeCredits = Number.isFinite(params.credits) ? Math.max(0, Math.floor(params.credits)) : 0;
  const part = RACING_UPGRADE_PARTS.find((p) => p.id === params.partId);
  if (!part) {
    return {
      ok: false,
      reason: 'Part upgrade tidak ditemukan.',
      nextCredits: safeCredits,
      nextLoadout: params.loadout
    };
  }
  if (!part.compatibleClasses.includes(params.loadout.vehicleClass)) {
    return {
      ok: false,
      reason: `${part.name} tidak kompatibel dengan kendaraan ${VEHICLE_CLASS_SPECS[params.loadout.vehicleClass].label}.`,
      part,
      nextCredits: safeCredits,
      nextLoadout: params.loadout
    };
  }

  const alreadyOwned = params.loadout.ownedPartIds.includes(part.id);
  if (alreadyOwned) {
    const equippedLoadout: RacingGarageLoadout = {
      ...params.loadout,
      installedParts: { ...params.loadout.installedParts, [part.slot]: part.id }
    };
    return {
      ok: true,
      part,
      nextCredits: safeCredits,
      nextLoadout: equippedLoadout,
      tuningPreview: computeGarageTuning(equippedLoadout)
    };
  }

  if (part.prerequisitePartId) {
    const hasPrereq =
      params.loadout.ownedPartIds.includes(part.prerequisitePartId) ||
      params.loadout.installedParts[part.slot] === part.prerequisitePartId;
    if (!hasPrereq) {
      const reqPart = RACING_UPGRADE_PARTS.find((p) => p.id === part.prerequisitePartId);
      return {
        ok: false,
        reason: `Pasang atau miliki ${reqPart?.name ?? part.prerequisitePartId} terlebih dahulu.`,
        part,
        nextCredits: safeCredits,
        nextLoadout: params.loadout
      };
    }
  }

  if (safeCredits < part.cost) {
    return {
      ok: false,
      reason: `Kredit tidak cukup (butuh ${part.cost}, tersedia ${safeCredits}).`,
      part,
      nextCredits: safeCredits,
      nextLoadout: params.loadout
    };
  }

  const nextLoadout: RacingGarageLoadout = {
    ...params.loadout,
    ownedPartIds: [...params.loadout.ownedPartIds, part.id],
    installedParts: { ...params.loadout.installedParts, [part.slot]: part.id }
  };

  return {
    ok: true,
    part,
    nextCredits: safeCredits - part.cost,
    nextLoadout,
    tuningPreview: computeGarageTuning(nextLoadout)
  };
}

export function createDefaultRacingCareer(): RacingCareerRecord {
  return {
    credits: 400,
    racesCompleted: 0,
    wins: 0,
    bestTimeByBiomeMs: {},
    bestDriftByBiome: {},
    recentReplayTags: []
  };
}

export function sanitizeRacingCareer(raw: unknown): RacingCareerRecord {
  const base = createDefaultRacingCareer();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<RacingCareerRecord>;
  const bestTimeByBiomeMs: RacingCareerRecord['bestTimeByBiomeMs'] = {};
  if (obj.bestTimeByBiomeMs && typeof obj.bestTimeByBiomeMs === 'object') {
    (['city', 'highway', 'circuit', 'mountain', 'coast', 'desert', 'forest'] as RacingRouteRecipe['biome'][]).forEach((biome) => {
      const val = obj.bestTimeByBiomeMs?.[biome];
      if (typeof val === 'number' && Number.isFinite(val) && val > 500 && val < 3_600_000) {
        bestTimeByBiomeMs[biome] = Math.round(val);
      }
    });
  }
  const bestDriftByBiome: RacingCareerRecord['bestDriftByBiome'] = {};
  if (obj.bestDriftByBiome && typeof obj.bestDriftByBiome === 'object') {
    (['city', 'highway', 'circuit', 'mountain', 'coast', 'desert', 'forest'] as RacingRouteRecipe['biome'][]).forEach((biome) => {
      const val = obj.bestDriftByBiome?.[biome];
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 9_999_999) {
        bestDriftByBiome[biome] = Math.round(val);
      }
    });
  }
  return {
    credits: clampFinite(Number(obj.credits), 0, 9_999_999, base.credits),
    racesCompleted: clampFinite(Number(obj.racesCompleted), 0, 999_999, 0),
    wins: clampFinite(Number(obj.wins), 0, 999_999, 0),
    bestTimeByBiomeMs,
    bestDriftByBiome,
    recentReplayTags: Array.isArray(obj.recentReplayTags)
      ? obj.recentReplayTags.filter((s): s is string => typeof s === 'string').slice(0, 8)
      : []
  };
}

export function applyRaceCompletionToCareer(
  career: RacingCareerRecord,
  result: {
    biome: RacingRouteRecipe['biome'];
    position: number;
    totalRacers: number;
    elapsedSec: number;
    driftScore: number;
    vehicleClass: RacingVehicleClass;
    event: RacingEventKind;
  }
): { nextCareer: RacingCareerRecord; rewardCredits: number; isNewBestTime: boolean } {
  const safePos = Math.max(1, Math.min(result.totalRacers, Math.round(result.position)));
  const podiumBonus = safePos === 1 ? 260 : safePos === 2 ? 175 : safePos === 3 ? 120 : 80;
  const driftBonus = Math.min(180, Math.floor(Math.max(0, result.driftScore) / 25));
  const rewardCredits = podiumBonus + driftBonus;

  const elapsedMs = Math.max(1000, Math.round(Math.max(0.5, result.elapsedSec) * 1000));
  const prevBest = career.bestTimeByBiomeMs[result.biome];
  const isNewBestTime = typeof prevBest !== 'number' || elapsedMs < prevBest;
  const prevDrift = career.bestDriftByBiome[result.biome] ?? 0;

  const replayTag = `${result.biome.toUpperCase()} · ${result.vehicleClass} · P${safePos}/${result.totalRacers} · ${(elapsedMs / 1000).toFixed(1)}s`;

  return {
    nextCareer: {
      credits: Math.min(9_999_999, career.credits + rewardCredits),
      racesCompleted: career.racesCompleted + 1,
      wins: career.wins + (safePos === 1 ? 1 : 0),
      bestTimeByBiomeMs: {
        ...career.bestTimeByBiomeMs,
        [result.biome]: isNewBestTime ? elapsedMs : prevBest
      },
      bestDriftByBiome: {
        ...career.bestDriftByBiome,
        [result.biome]: Math.max(prevDrift, Math.round(result.driftScore))
      },
      recentReplayTags: [replayTag, ...career.recentReplayTags].slice(0, 8)
    },
    rewardCredits,
    isNewBestTime
  };
}
