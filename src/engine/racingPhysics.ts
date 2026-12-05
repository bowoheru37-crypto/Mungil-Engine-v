export type RacingPhysicsHandling = 'arcade' | 'simulation' | 'drift';
export type RacingPhysicsSurface = 'asphalt' | 'wet-asphalt' | 'gravel' | 'sand' | 'dirt' | 'snow';

export interface RacingVehicleState {
  x: number;
  z: number;
  headingRad: number;
  speedMps: number;
  lateralSpeedMps: number;
}

export interface RacingVehicleInput {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
  boost?: boolean;
}

export interface RacingVehicleTuning {
  maxForwardSpeedMps: number;
  maxReverseSpeedMps: number;
  accelerationMps2: number;
  brakingMps2: number;
  rollingDrag: number;
  steeringResponse: number;
}

export const RACING_FIXED_DT = 1 / 60;
const MAX_ABS_WORLD_POSITION = 1_000_000;
const MAX_ABS_SPEED = 120;

export const DEFAULT_RACING_TUNING: Readonly<RacingVehicleTuning> = Object.freeze({
  maxForwardSpeedMps: 72,
  maxReverseSpeedMps: 12,
  accelerationMps2: 8.5,
  brakingMps2: 18,
  rollingDrag: 0.018,
  steeringResponse: 1.7
});

const SURFACE_GRIP: Record<RacingPhysicsSurface, number> = {
  asphalt: 1,
  'wet-asphalt': 0.72,
  gravel: 0.62,
  sand: 0.48,
  dirt: 0.58,
  snow: 0.36
};

function clamp(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : 0;
}

function normalizeAngle(angle: number): number {
  const wrapped = (angle + Math.PI) % (Math.PI * 2);
  return (wrapped < 0 ? wrapped + Math.PI * 2 : wrapped) - Math.PI;
}

export function createRacingVehicleState(x = 0, z = 0, headingRad = 0): RacingVehicleState {
  return {
    x: clamp(x, -MAX_ABS_WORLD_POSITION, MAX_ABS_WORLD_POSITION),
    z: clamp(z, -MAX_ABS_WORLD_POSITION, MAX_ABS_WORLD_POSITION),
    headingRad: normalizeAngle(clamp(headingRad, -Math.PI * 1024, Math.PI * 1024)),
    speedMps: 0,
    lateralSpeedMps: 0
  };
}

/**
 * Advances one deterministic 60 Hz simulation step in place.
 * Callers with variable frame times must accumulate time and invoke exact fixed steps.
 */
export function stepRacingVehicle(
  state: RacingVehicleState,
  input: RacingVehicleInput,
  handling: RacingPhysicsHandling = 'arcade',
  surface: RacingPhysicsSurface = 'asphalt',
  tuning: Readonly<RacingVehicleTuning> = DEFAULT_RACING_TUNING
): void {
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const steer = clamp(input.steer, -1, 1);
  const handbrake = input.handbrake === true;
  const boosting = input.boost === true && throttle > 0.1;
  const grip = SURFACE_GRIP[surface] ?? SURFACE_GRIP.asphalt;
  const driftFactor = handling === 'drift' ? 0.42 : handling === 'simulation' ? 0.88 : 1;
  const lateralGrip = grip * driftFactor * (handbrake ? 0.22 : 1);
  const acceleration = clamp(tuning.accelerationMps2 * (boosting ? 1.25 : 1), 0, 32);
  const braking = clamp(tuning.brakingMps2, 0, 40);
  const maxForward = clamp(tuning.maxForwardSpeedMps * (boosting ? 1.18 : 1), 1, MAX_ABS_SPEED);
  const maxReverse = clamp(tuning.maxReverseSpeedMps, 0, 30);
  const drag = clamp(tuning.rollingDrag, 0, 2);
  const steeringResponse = clamp(tuning.steeringResponse, 0, 5);

  let speed = clamp(state.speedMps, -maxReverse, maxForward);
  let lateral = clamp(state.lateralSpeedMps, -MAX_ABS_SPEED, MAX_ABS_SPEED);
  let heading = normalizeAngle(state.headingRad);

  if (throttle > 0) {
    speed += throttle * acceleration * RACING_FIXED_DT;
  }
  if (brake > 0) {
    const brakeDelta = braking * brake * RACING_FIXED_DT;
    speed = speed > 0 ? Math.max(0, speed - brakeDelta) : Math.min(0, speed + brakeDelta);
  }
  if (throttle === 0 && brake === 0) {
    speed *= Math.max(0, 1 - drag * RACING_FIXED_DT);
    if (Math.abs(speed) < 0.015) speed = 0;
  }

  const speedRatio = Math.min(1, Math.abs(speed) / Math.max(1, maxForward));
  const reverseSign = speed < -0.1 ? -1 : 1;
  const yawRate = steer * steeringResponse * speedRatio * 1.53 * grip * reverseSign;
  heading = normalizeAngle(heading + yawRate * RACING_FIXED_DT);

  const lateralTarget = -steer * Math.abs(speed) * (handbrake ? 0.62 : handling === 'drift' ? 0.34 : 0.12);
  const lateralBlend = Math.min(1, lateralGrip * RACING_FIXED_DT * (handling === 'simulation' ? 7 : 10));
  lateral += (lateralTarget - lateral) * lateralBlend;

  const forwardX = Math.sin(heading);
  const forwardZ = Math.cos(heading);
  const rightX = Math.cos(heading);
  const rightZ = -Math.sin(heading);
  const dx = (forwardX * speed + rightX * lateral) * RACING_FIXED_DT;
  const dz = (forwardZ * speed + rightZ * lateral) * RACING_FIXED_DT;

  state.x = clamp(clamp(state.x, -MAX_ABS_WORLD_POSITION, MAX_ABS_WORLD_POSITION) + dx, -MAX_ABS_WORLD_POSITION, MAX_ABS_WORLD_POSITION);
  state.z = clamp(clamp(state.z, -MAX_ABS_WORLD_POSITION, MAX_ABS_WORLD_POSITION) + dz, -MAX_ABS_WORLD_POSITION, MAX_ABS_WORLD_POSITION);
  state.headingRad = heading;
  state.speedMps = clamp(speed, -maxReverse, maxForward);
  state.lateralSpeedMps = clamp(lateral, -MAX_ABS_SPEED, MAX_ABS_SPEED);
}

export function resetRacingVehicleState(state: RacingVehicleState, x = 0, z = 0, headingRad = 0): void {
  state.x = clamp(x, -MAX_ABS_WORLD_POSITION, MAX_ABS_WORLD_POSITION);
  state.z = clamp(z, -MAX_ABS_WORLD_POSITION, MAX_ABS_WORLD_POSITION);
  state.headingRad = normalizeAngle(clamp(headingRad, -Math.PI * 1024, Math.PI * 1024));
  state.speedMps = 0;
  state.lateralSpeedMps = 0;
}
