import {
  isValidRacingContract,
  type RacingCheckpoint,
  type RacingContract
} from './racingContracts';
import { generateRacingTrackGeometry, projectRacingTrackPosition, type RacingTrackGeometry } from './racingTrack';
import {
  createRacingVehicleState,
  resetRacingVehicleState,
  RACING_FIXED_DT,
  stepRacingVehicle,
  type RacingPhysicsHandling,
  type RacingPhysicsSurface,
  type RacingVehicleInput,
  type RacingVehicleState
} from './racingPhysics';

export type RacingRunStatus = 'ready' | 'racing' | 'finished';

export interface RacingRuntime {
  readonly routeLengthM: number;
  readonly track: RacingTrackGeometry;
  readonly lapsTarget: number;
  readonly checkpoints: readonly RacingCheckpoint[];
  readonly handling: RacingPhysicsHandling;
  readonly defaultSurface: RacingPhysicsSurface;
  readonly vehicle: RacingVehicleState;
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

function finiteNonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

/** Creates an isolated runtime snapshot. Invalid contracts are rejected before state allocation. */
export function createRacingRuntime(contract: RacingContract): RacingRuntime {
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

  return {
    routeLengthM: contract.route.lengthM,
    track,
    lapsTarget: contract.laps,
    checkpoints,
    handling: contract.handling,
    defaultSurface: checkpoints[0]?.surface ?? 'asphalt',
    vehicle: createRacingVehicleState(start.x, start.z, start.headingRad),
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
    stepRacingVehicle(
      runtime.vehicle,
      input,
      runtime.handling,
      previousProjection.surface ?? runtime.defaultSurface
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
      runtime.vehicle.speedMps *= 0.92;
      runtime.vehicle.lateralSpeedMps *= 0.35;
    }

    runtime.status = 'racing';
    runtime.elapsedSec += RACING_FIXED_DT;
    const physicalDisplacement = Math.hypot(
      runtime.vehicle.x - previousX,
      runtime.vehicle.z - previousZ
    );
    const raceFinished = advanceRacingRouteProgress(runtime, projection.distanceM, physicalDisplacement);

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
}
