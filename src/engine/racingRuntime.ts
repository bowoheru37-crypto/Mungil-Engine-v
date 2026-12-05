import {
  isValidRacingContract,
  type RacingCameraProfile,
  type RacingCheckpoint,
  type RacingContract,
  type RacingEventKind,
  type RacingRouteRecipe,
  type RacingVehicleClass
} from './racingContracts';
import { VEHICLE_CLASS_SPECS } from './racingGarage';
import { generateRacingTrackGeometry, projectRacingTrackPosition, type RacingTrackGeometry } from './racingTrack';
import {
  createRacingVehicleState,
  DEFAULT_RACING_TUNING,
  resetRacingVehicleState,
  RACING_FIXED_DT,
  stepRacingVehicle,
  type RacingPhysicsHandling,
  type RacingPhysicsSurface,
  type RacingVehicleInput,
  type RacingVehicleState,
  type RacingVehicleTuning
} from './racingPhysics';

export type RacingRunStatus = 'ready' | 'racing' | 'finished';

export interface RacingAiRivalState {
  readonly id: string;
  readonly name: string;
  readonly colorHex: string;
  readonly vehicleClass: RacingVehicleClass;
  readonly initialDistanceM: number;
  readonly basePaceMps: number;
  distanceOnLapM: number;
  totalDistanceM: number;
  currentLap: number;
  speedMps: number;
  lateralOffsetM: number;
}

export interface RacingRuntime {
  readonly routeLengthM: number;
  readonly track: RacingTrackGeometry;
  readonly lapsTarget: number;
  readonly checkpoints: readonly RacingCheckpoint[];
  readonly handling: RacingPhysicsHandling;
  readonly defaultSurface: RacingPhysicsSurface;
  readonly vehicleClass: RacingVehicleClass;
  readonly event: RacingEventKind;
  readonly biome: RacingRouteRecipe['biome'];
  readonly roadWidthM: number;
  camera: RacingCameraProfile;
  tuning: RacingVehicleTuning;
  readonly vehicle: RacingVehicleState;
  readonly aiRivals: RacingAiRivalState[];
  playerPosition: number;
  totalRacers: number;
  driftScore: number;
  driftCombo: number;
  nitro: number;
  boosting: boolean;
  lapStartElapsedSec: number;
  lastLapSec: number | null;
  bestLapSec: number | null;
  status: RacingRunStatus;
  currentLap: number;
  checkpointIndex: number;
  distanceOnLapM: number;
  totalDistanceM: number;
  elapsedSec: number;
  accumulatorSec: number;
  droppedTimeSec: number;
  lateralOffsetM: number;
  offTrack: boolean;
}

export const RACING_MAX_STEPS_PER_FRAME = 5;
const MAX_FRAME_DELTA_SEC = 0.25;
const MAX_ACCUMULATED_SEC = RACING_FIXED_DT * RACING_MAX_STEPS_PER_FRAME;

const RIVAL_NAMES = ['Raka', 'Sinta', 'Dito', 'Bima', 'Nadia', 'Tegar', 'Kira'] as const;
const RIVAL_COLORS = ['#f43f5e', '#fbbf24', '#a855f7', '#10b981', '#fb923c', '#e879f9', '#22d3ee'] as const;

function finiteNonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function buildAiRivals(
  contract: RacingContract,
  tuning: RacingVehicleTuning
): RacingAiRivalState[] {
  const count = Math.min(7, Math.max(0, Math.trunc(contract.aiRivals)));
  const maxGridDist = Math.max(12, contract.route.lengthM * 0.25);
  return Array.from({ length: count }, (_, idx) => {
    const startDist = Math.min(maxGridDist, 9 + idx * 9);
    const laneSpread = Math.min(contract.route.roadWidthM * 0.36, 1.9 + (idx % 3) * 0.65);
    const paceSpread = ((idx * 7 + (contract.route.seed % 5)) % 9) * 0.024;
    const basePaceMps = Math.max(24, tuning.maxForwardSpeedMps * (0.72 + paceSpread));
    return {
      id: `rival_${idx + 1}`,
      name: RIVAL_NAMES[idx % RIVAL_NAMES.length],
      colorHex: RIVAL_COLORS[idx % RIVAL_COLORS.length],
      vehicleClass: contract.vehicleClass,
      initialDistanceM: startDist,
      basePaceMps,
      distanceOnLapM: startDist,
      totalDistanceM: startDist,
      currentLap: 1,
      speedMps: 0,
      lateralOffsetM: (idx % 2 === 0 ? -1 : 1) * laneSpread
    };
  });
}

function recomputePlayerPosition(runtime: RacingRuntime): void {
  let ahead = 0;
  for (let i = 0; i < runtime.aiRivals.length; i++) {
    if (runtime.aiRivals[i].totalDistanceM > runtime.totalDistanceM + 0.25) {
      ahead++;
    }
  }
  runtime.playerPosition = 1 + ahead;
  runtime.totalRacers = 1 + runtime.aiRivals.length;
}

/** Creates an isolated runtime snapshot. Invalid contracts are rejected before state allocation. */
export function createRacingRuntime(
  contract: RacingContract,
  opts?: { tuning?: RacingVehicleTuning; camera?: RacingCameraProfile }
): RacingRuntime {
  if (!isValidRacingContract(contract)) {
    throw new Error('Cannot create racing runtime from an invalid racing contract.');
  }

  const track = generateRacingTrackGeometry(contract);
  const start = track.centerline[0];
  const checkpoints = contract.route.checkpoints.map((checkpoint) => ({
    id: checkpoint.id,
    distanceM: checkpoint.distanceM,
    lateralOffsetM: checkpoint.lateralOffsetM,
    surface: checkpoint.surface
  }));
  const classSpec = VEHICLE_CLASS_SPECS[contract.vehicleClass];
  const tuning = opts?.tuning
    ? { ...opts.tuning }
    : classSpec
      ? { ...classSpec.baseTuning }
      : { ...DEFAULT_RACING_TUNING };
  const aiRivals = buildAiRivals(contract, tuning);

  const runtime: RacingRuntime = {
    routeLengthM: contract.route.lengthM,
    track,
    lapsTarget: contract.laps,
    checkpoints,
    handling: contract.handling,
    defaultSurface: checkpoints[0]?.surface ?? 'asphalt',
    vehicleClass: contract.vehicleClass,
    event: contract.event,
    biome: contract.route.biome,
    roadWidthM: contract.route.roadWidthM,
    camera: opts?.camera ?? contract.camera,
    tuning,
    vehicle: createRacingVehicleState(start.x, start.z, start.headingRad),
    aiRivals,
    playerPosition: 1 + aiRivals.length,
    totalRacers: 1 + aiRivals.length,
    driftScore: 0,
    driftCombo: 0,
    nitro: 100,
    boosting: false,
    lapStartElapsedSec: 0,
    lastLapSec: null,
    bestLapSec: null,
    status: 'ready',
    currentLap: 1,
    checkpointIndex: 0,
    distanceOnLapM: 0,
    totalDistanceM: 0,
    elapsedSec: 0,
    accumulatorSec: 0,
    droppedTimeSec: 0,
    lateralOffsetM: 0,
    offTrack: false
  };
  return runtime;
}

/**
 * Applies projected route progress after one physical step. The displacement
 * bound prevents projection jumps or teleports from granting free race distance.
 */
export function advanceRacingRouteProgress(
  runtime: RacingRuntime,
  projectedDistanceM: number,
  physicalDisplacementM: number
): boolean {
  if (runtime.status === 'finished') return true;
  const distance = Number.isFinite(projectedDistanceM)
    ? Math.max(0, Math.min(runtime.routeLengthM, projectedDistanceM))
    : runtime.distanceOnLapM;
  let distanceDelta = distance - runtime.distanceOnLapM;
  let completedLap = false;
  if (distanceDelta < -runtime.routeLengthM * 0.5) {
    distanceDelta += runtime.routeLengthM;
    completedLap = true;
  } else if (distanceDelta > runtime.routeLengthM * 0.5) {
    distanceDelta -= runtime.routeLengthM;
  }

  const safeDisplacement = Number.isFinite(physicalDisplacementM)
    ? Math.max(0, Math.min(3, physicalDisplacementM))
    : 0;
  const acceptedDistance = distanceDelta > 0
    ? Math.min(distanceDelta, safeDisplacement + 0.05)
    : 0;
  runtime.totalDistanceM += acceptedDistance;
  runtime.distanceOnLapM = distance;

  if (completedLap && acceptedDistance > 0) {
    const lapTime = Math.max(0.1, runtime.elapsedSec - runtime.lapStartElapsedSec);
    runtime.lastLapSec = Number(lapTime.toFixed(2));
    if (runtime.bestLapSec === null || lapTime < runtime.bestLapSec) {
      runtime.bestLapSec = Number(lapTime.toFixed(2));
    }
    runtime.lapStartElapsedSec = runtime.elapsedSec;

    if (runtime.currentLap >= runtime.lapsTarget) {
      runtime.status = 'finished';
      runtime.distanceOnLapM = runtime.routeLengthM;
      runtime.totalDistanceM = runtime.routeLengthM * runtime.lapsTarget;
      runtime.accumulatorSec = 0;
    } else {
      runtime.currentLap++;
      runtime.checkpointIndex = 0;
    }
  }

  while (
    runtime.checkpointIndex < runtime.checkpoints.length &&
    runtime.distanceOnLapM >= runtime.checkpoints[runtime.checkpointIndex].distanceM
  ) {
    runtime.checkpointIndex++;
  }
  return runtime.status === 'finished';
}

function stepAiRivals(runtime: RacingRuntime): void {
  const maxRaceDist = runtime.routeLengthM * runtime.lapsTarget;
  const surfaceFactor =
    runtime.defaultSurface === 'snow'
      ? 0.72
      : runtime.defaultSurface === 'sand'
        ? 0.78
        : runtime.defaultSurface === 'gravel' || runtime.defaultSurface === 'dirt'
          ? 0.85
          : runtime.defaultSurface === 'wet-asphalt'
            ? 0.9
            : 1;

  for (let i = 0; i < runtime.aiRivals.length; i++) {
    const rival = runtime.aiRivals[i];
    if (rival.totalDistanceM >= maxRaceDist) {
      rival.speedMps *= 0.94;
      continue;
    }
    const leadDelta = rival.totalDistanceM - runtime.totalDistanceM;
    const rubberBand = leadDelta > 110 ? 0.86 : leadDelta < -90 ? 1.14 : 1;
    const weave = Math.sin(runtime.elapsedSec * 0.9 + i * 1.7) * 0.45;
    const targetPace = rival.basePaceMps * surfaceFactor * rubberBand;
    rival.speedMps += (targetPace - rival.speedMps) * Math.min(1, RACING_FIXED_DT * 1.35);
    const stepDist = Math.max(0, rival.speedMps * RACING_FIXED_DT);
    rival.totalDistanceM = Math.min(maxRaceDist, rival.totalDistanceM + stepDist);
    rival.distanceOnLapM = rival.totalDistanceM % runtime.routeLengthM;
    rival.currentLap = Math.min(
      runtime.lapsTarget,
      Math.floor(rival.totalDistanceM / runtime.routeLengthM) + 1
    );
    const maxLat = Math.max(0.5, runtime.roadWidthM * 0.34);
    rival.lateralOffsetM = Math.max(-maxLat, Math.min(maxLat, rival.lateralOffsetM + weave * RACING_FIXED_DT));
  }
}

/**
 * Advances a race with a bounded accumulator. At most five exact 60 Hz steps run
 * per rendered frame; excess frame time is dropped and measured, never backlogged.
 */
export function tickRacingRuntime(
  runtime: RacingRuntime,
  frameDeltaSec: number,
  input: RacingVehicleInput
): number {
  if (runtime.status === 'finished') return 0;

  const rawFrameDelta = finiteNonNegative(frameDeltaSec);
  const frameDelta = Math.min(MAX_FRAME_DELTA_SEC, rawFrameDelta);
  runtime.droppedTimeSec += rawFrameDelta - frameDelta;
  const requested = runtime.accumulatorSec + frameDelta;
  if (requested > MAX_ACCUMULATED_SEC) {
    runtime.droppedTimeSec += requested - MAX_ACCUMULATED_SEC;
  }
  runtime.accumulatorSec = Math.min(requested, MAX_ACCUMULATED_SEC);

  let steps = 0;
  while (runtime.accumulatorSec + 1e-9 >= RACING_FIXED_DT && steps < RACING_MAX_STEPS_PER_FRAME) {
    const previousX = runtime.vehicle.x;
    const previousZ = runtime.vehicle.z;
    const previousProjection = projectRacingTrackPosition(
      runtime.track,
      runtime.vehicle.x,
      runtime.vehicle.z
    );
    const boostActive = input.boost === true && input.throttle > 0.1 && runtime.nitro > 4;
    runtime.boosting = boostActive;
    if (boostActive) {
      runtime.nitro = Math.max(0, runtime.nitro - 28 * RACING_FIXED_DT);
    } else {
      const driftBoostGain = Math.abs(runtime.vehicle.lateralSpeedMps) > 2.2 ? 12 : 3.2;
      runtime.nitro = Math.min(100, runtime.nitro + driftBoostGain * RACING_FIXED_DT);
    }

    stepRacingVehicle(
      runtime.vehicle,
      boostActive ? { ...input, boost: true } : { ...input, boost: false },
      runtime.handling,
      previousProjection.surface ?? runtime.defaultSurface,
      runtime.tuning
    );
    const projection = projectRacingTrackPosition(
      runtime.track,
      runtime.vehicle.x,
      runtime.vehicle.z
    );

    // Keep the vehicle inside the drivable ribbon. This is a deterministic
    // soft barrier, not a substitute for future rigid-body barrier collision.
    const maximumLateralOffset = Math.max(0.5, runtime.track.roadWidthM * 0.5 - 0.75);
    runtime.offTrack = Math.abs(projection.lateralOffsetM) > maximumLateralOffset;
    runtime.lateralOffsetM = Math.max(
      -maximumLateralOffset,
      Math.min(maximumLateralOffset, projection.lateralOffsetM)
    );
    if (runtime.offTrack) {
      const rightX = Math.cos(projection.headingRad);
      const rightZ = -Math.sin(projection.headingRad);
      runtime.vehicle.x = projection.x + rightX * runtime.lateralOffsetM;
      runtime.vehicle.z = projection.z + rightZ * runtime.lateralOffsetM;
      const headDiff = Math.atan2(
        Math.sin(projection.headingRad - runtime.vehicle.headingRad),
        Math.cos(projection.headingRad - runtime.vehicle.headingRad)
      );
      runtime.vehicle.headingRad += headDiff * 0.22;
      runtime.vehicle.speedMps = Math.max(
        runtime.vehicle.speedMps * 0.985,
        Math.min(runtime.vehicle.speedMps, 14)
      );
      runtime.vehicle.lateralSpeedMps *= 0.35;
    }

    // Track drifting combo & score
    const lateralMag = Math.abs(runtime.vehicle.lateralSpeedMps);
    if (!runtime.offTrack && runtime.vehicle.speedMps > 8 && (lateralMag > 2.1 || (input.handbrake && Math.abs(input.steer) > 0.2))) {
      runtime.driftCombo = Math.min(5, runtime.driftCombo + RACING_FIXED_DT * 1.6);
      runtime.driftScore += Math.round((lateralMag * 14 + runtime.vehicle.speedMps * 0.45) * (1 + runtime.driftCombo * 0.25) * RACING_FIXED_DT * 12);
    } else {
      runtime.driftCombo = Math.max(0, runtime.driftCombo - RACING_FIXED_DT * 1.4);
    }

    runtime.status = 'racing';
    runtime.elapsedSec += RACING_FIXED_DT;
    const physicalDisplacement = Math.hypot(
      runtime.vehicle.x - previousX,
      runtime.vehicle.z - previousZ
    );
    const raceFinished = advanceRacingRouteProgress(runtime, projection.distanceM, physicalDisplacement);
    stepAiRivals(runtime);
    recomputePlayerPosition(runtime);

    runtime.accumulatorSec = Math.max(0, runtime.accumulatorSec - RACING_FIXED_DT);
    steps++;
    if (raceFinished) break;
  }
  return steps;
}

export function getRacingProgress01(runtime: RacingRuntime): number {
  const totalRequired = runtime.routeLengthM * runtime.lapsTarget;
  if (runtime.status === 'finished') return 1;
  return totalRequired > 0
    ? Math.min(1, Math.max(0, runtime.totalDistanceM / totalRequired))
    : 0;
}

export function resetRacingRuntime(runtime: RacingRuntime): void {
  const start = runtime.track.centerline[0];
  resetRacingVehicleState(runtime.vehicle, start.x, start.z, start.headingRad);
  for (let i = 0; i < runtime.aiRivals.length; i++) {
    const r = runtime.aiRivals[i];
    r.distanceOnLapM = r.initialDistanceM;
    r.totalDistanceM = r.initialDistanceM;
    r.currentLap = 1;
    r.speedMps = 0;
    r.lateralOffsetM = (i % 2 === 0 ? -1 : 1) * Math.min(runtime.roadWidthM * 0.28, 1.3 + (i % 3) * 0.45);
  }
  runtime.lateralOffsetM = 0;
  runtime.offTrack = false;
  runtime.status = 'ready';
  runtime.currentLap = 1;
  runtime.checkpointIndex = 0;
  runtime.distanceOnLapM = 0;
  runtime.totalDistanceM = 0;
  runtime.elapsedSec = 0;
  runtime.accumulatorSec = 0;
  runtime.droppedTimeSec = 0;
  runtime.driftScore = 0;
  runtime.driftCombo = 0;
  runtime.nitro = 100;
  runtime.boosting = false;
  runtime.lapStartElapsedSec = 0;
  runtime.lastLapSec = null;
  runtime.bestLapSec = null;
  recomputePlayerPosition(runtime);
}
