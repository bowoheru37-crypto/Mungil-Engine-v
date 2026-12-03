export type RacingVehicleClass = 'car' | 'motorcycle' | 'truck' | 'suv' | 'offroad';
export type RacingHandlingProfile = 'arcade' | 'simulation' | 'drift';
export type RacingEventKind = 'circuit' | 'time-trial' | 'street' | 'offroad' | 'free-roam' | 'drift-challenge';
export type RacingCameraProfile = 'chase' | 'hood' | 'cockpit' | 'replay';
export type RacingControlScheme = 'touch' | 'keyboard' | 'gamepad' | 'hybrid';
export type RacingSurface = 'asphalt' | 'wet-asphalt' | 'gravel' | 'sand' | 'dirt' | 'snow';

export interface RacingCheckpoint {
  id: string;
  distanceM: number;
  lateralOffsetM: number;
  surface: RacingSurface;
}

export interface RacingRouteRecipe {
  seed: number;
  biome: 'city' | 'highway' | 'circuit' | 'mountain' | 'coast' | 'desert' | 'forest';
  lengthM: number;
  roadWidthM: number;
  laneCount: number;
  maxGrade: number;
  trafficDensity: number;
  checkpoints: RacingCheckpoint[];
}

export interface RacingContract {
  schemaVersion: 1;
  vehicleClass: RacingVehicleClass;
  handling: RacingHandlingProfile;
  event: RacingEventKind;
  camera: RacingCameraProfile;
  controls: RacingControlScheme;
  route: RacingRouteRecipe;
  laps: number;
  aiRivals: number;
  onlineRequested: boolean;
  sourcePrompt: string;
}

export interface RacingContractIssue {
  code: string;
  path: string;
  message: string;
}

const MAX_PROMPT_LENGTH = 4_000;
const MAX_CHECKPOINTS = 128;
const MAX_ROUTE_LENGTH_M = 20_000;
const MAX_AI_RIVALS = 7;

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === 'string' && values.includes(value as T);
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Builds a bounded route recipe. Equal seeds replay exactly; different seeds vary only unspecified route details. */
export function createRacingContract(
  seed: number,
  overrides: Partial<Omit<RacingContract, 'schemaVersion' | 'route'>> & {
    route?: Partial<RacingRouteRecipe>;
  } = {}
): RacingContract {
  const safeSeed = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 1;
  const routeSeed = Number.isFinite(overrides.route?.seed) ? Math.trunc(overrides.route!.seed!) >>> 0 : safeSeed;
  const random = mulberry32(routeSeed);
  const biome = overrides.route?.biome ?? 'circuit';
  const lengthM = overrides.route?.lengthM ?? 1_200;
  const roadWidthM = overrides.route?.roadWidthM ?? 10;
  const laneCount = overrides.route?.laneCount ?? 2;
  const checkpoints = overrides.route?.checkpoints ?? Array.from({ length: 6 }, (_, index) => ({
    id: `cp_${index + 1}`,
    distanceM: Math.round((lengthM * (index + 1)) / 7),
    lateralOffsetM: Math.round((random() * 2 - 1) * Math.min(roadWidthM * 0.18, 1.5) * 100) / 100,
    surface: (biome === 'desert' ? 'sand' : biome === 'forest' ? 'dirt' : biome === 'mountain' ? 'gravel' : biome === 'coast' ? 'wet-asphalt' : 'asphalt') as RacingSurface
  }));

  return {
    schemaVersion: 1,
    vehicleClass: overrides.vehicleClass ?? 'car',
    handling: overrides.handling ?? 'arcade',
    event: overrides.event ?? 'circuit',
    camera: overrides.camera ?? 'chase',
    controls: overrides.controls ?? 'hybrid',
    route: {
      seed: routeSeed,
      biome,
      lengthM,
      roadWidthM,
      laneCount,
      maxGrade: overrides.route?.maxGrade ?? 0.08,
      trafficDensity: overrides.route?.trafficDensity ?? 0,
      checkpoints
    },
    laps: overrides.laps ?? 3,
    aiRivals: overrides.aiRivals ?? 3,
    onlineRequested: overrides.onlineRequested ?? false,
    sourcePrompt: typeof overrides.sourcePrompt === 'string' ? overrides.sourcePrompt.slice(0, MAX_PROMPT_LENGTH) : ''
  };
}

export function validateRacingContract(value: unknown): RacingContractIssue[] {
  const issues: RacingContractIssue[] = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return [{ code: 'INVALID_OBJECT', path: '$', message: 'Racing contract must be an object.' }];
  }

  const contract = value as Partial<RacingContract>;
  if (contract.schemaVersion !== 1) issues.push({ code: 'UNSUPPORTED_SCHEMA', path: 'schemaVersion', message: 'Only racing contract schema version 1 is supported.' });
  if (!isOneOf(contract.vehicleClass, ['car', 'motorcycle', 'truck', 'suv', 'offroad'])) issues.push({ code: 'INVALID_VEHICLE_CLASS', path: 'vehicleClass', message: 'Vehicle class is not supported.' });
  if (!isOneOf(contract.handling, ['arcade', 'simulation', 'drift'])) issues.push({ code: 'INVALID_HANDLING', path: 'handling', message: 'Handling profile is not supported.' });
  if (!isOneOf(contract.event, ['circuit', 'time-trial', 'street', 'offroad', 'free-roam', 'drift-challenge'])) issues.push({ code: 'INVALID_EVENT', path: 'event', message: 'Event kind is not supported.' });
  if (!isOneOf(contract.camera, ['chase', 'hood', 'cockpit', 'replay'])) issues.push({ code: 'INVALID_CAMERA', path: 'camera', message: 'Camera profile is not supported.' });
  if (!isOneOf(contract.controls, ['touch', 'keyboard', 'gamepad', 'hybrid'])) issues.push({ code: 'INVALID_CONTROLS', path: 'controls', message: 'Control scheme is not supported.' });
  if (typeof contract.onlineRequested !== 'boolean') issues.push({ code: 'INVALID_ONLINE_FLAG', path: 'onlineRequested', message: 'Online request flag must be boolean.' });
  if (typeof contract.sourcePrompt !== 'string' || contract.sourcePrompt.length > MAX_PROMPT_LENGTH) issues.push({ code: 'INVALID_PROMPT', path: 'sourcePrompt', message: 'Source prompt must be a string of at most 4000 characters.' });
  if (!Number.isInteger(contract.laps) || !isFiniteInRange(contract.laps, 1, 99)) issues.push({ code: 'INVALID_LAPS', path: 'laps', message: 'Lap count must be an integer from 1 to 99.' });
  if (!Number.isInteger(contract.aiRivals) || !isFiniteInRange(contract.aiRivals, 0, MAX_AI_RIVALS)) issues.push({ code: 'INVALID_AI_COUNT', path: 'aiRivals', message: `AI rival count must be an integer from 0 to ${MAX_AI_RIVALS}.` });

  const route = contract.route;
  if (!route || typeof route !== 'object' || Array.isArray(route)) {
    issues.push({ code: 'INVALID_ROUTE', path: 'route', message: 'Route recipe must be an object.' });
    return issues;
  }
  if (!Number.isInteger(route.seed) || !isFiniteInRange(route.seed, 0, 0xFFFFFFFF)) issues.push({ code: 'INVALID_SEED', path: 'route.seed', message: 'Route seed must be an unsigned 32-bit integer.' });
  if (!isOneOf(route.biome, ['city', 'highway', 'circuit', 'mountain', 'coast', 'desert', 'forest'])) issues.push({ code: 'INVALID_BIOME', path: 'route.biome', message: 'Route biome is not supported.' });
  if (!isFiniteInRange(route.lengthM, 200, MAX_ROUTE_LENGTH_M)) issues.push({ code: 'INVALID_ROUTE_LENGTH', path: 'route.lengthM', message: `Route length must be between 200 and ${MAX_ROUTE_LENGTH_M} metres.` });
  if (!isFiniteInRange(route.roadWidthM, 3, 32)) issues.push({ code: 'INVALID_ROAD_WIDTH', path: 'route.roadWidthM', message: 'Road width must be between 3 and 32 metres.' });
  if (!Number.isInteger(route.laneCount) || !isFiniteInRange(route.laneCount, 1, 6)) issues.push({ code: 'INVALID_LANE_COUNT', path: 'route.laneCount', message: 'Lane count must be an integer from 1 to 6.' });
  if (!isFiniteInRange(route.maxGrade, 0, 0.25)) issues.push({ code: 'INVALID_GRADE', path: 'route.maxGrade', message: 'Maximum grade must be between 0 and 0.25.' });
  if (!isFiniteInRange(route.trafficDensity, 0, 0.6)) issues.push({ code: 'INVALID_TRAFFIC_DENSITY', path: 'route.trafficDensity', message: 'Traffic density must be between 0 and 0.6.' });
  if (!Array.isArray(route.checkpoints) || route.checkpoints.length < 2 || route.checkpoints.length > MAX_CHECKPOINTS) {
    issues.push({ code: 'INVALID_CHECKPOINT_COUNT', path: 'route.checkpoints', message: `Route must contain 2 to ${MAX_CHECKPOINTS} checkpoints.` });
  } else {
    const ids = new Set<string>();
    let previousDistance = -1;
    route.checkpoints.forEach((checkpoint, index) => {
      const path = `route.checkpoints[${index}]`;
      if (!checkpoint || typeof checkpoint !== 'object') {
        issues.push({ code: 'INVALID_CHECKPOINT', path, message: 'Checkpoint must be an object.' });
        return;
      }
      if (typeof checkpoint.id !== 'string' || checkpoint.id.length < 1 || checkpoint.id.length > 64 || ids.has(checkpoint.id)) {
        issues.push({ code: 'INVALID_CHECKPOINT_ID', path: `${path}.id`, message: 'Checkpoint ID must be unique and 1 to 64 characters.' });
      } else ids.add(checkpoint.id);
      if (!isFiniteInRange(checkpoint.distanceM, 0, MAX_ROUTE_LENGTH_M) || checkpoint.distanceM <= previousDistance) {
        issues.push({ code: 'INVALID_CHECKPOINT_ORDER', path: `${path}.distanceM`, message: 'Checkpoint distances must be finite, increasing and within the route bound.' });
      } else previousDistance = checkpoint.distanceM;
      if (!isFiniteInRange(checkpoint.lateralOffsetM, -16, 16)) issues.push({ code: 'INVALID_CHECKPOINT_OFFSET', path: `${path}.lateralOffsetM`, message: 'Checkpoint lateral offset must be between -16 and 16 metres.' });
      if (!isOneOf(checkpoint.surface, ['asphalt', 'wet-asphalt', 'gravel', 'sand', 'dirt', 'snow'])) issues.push({ code: 'INVALID_SURFACE', path: `${path}.surface`, message: 'Checkpoint surface is not supported.' });
    });
    if (isFiniteInRange(route.lengthM, 200, MAX_ROUTE_LENGTH_M) && previousDistance >= route.lengthM) {
      issues.push({ code: 'CHECKPOINT_OUTSIDE_ROUTE', path: 'route.checkpoints', message: 'All checkpoints must occur before the route finish.' });
    }
  }
  return issues;
}

export function isValidRacingContract(value: unknown): value is RacingContract {
  return validateRacingContract(value).length === 0;
}
