import { isValidRacingContract, type RacingContract, type RacingSurface } from './racingContracts';

export interface RacingTrackPoint {
  x: number;
  z: number;
  distanceM: number;
  headingRad: number;
  surface: RacingSurface;
}

export interface RacingTrackGate {
  id: string;
  distanceM: number;
  centerX: number;
  centerZ: number;
  leftX: number;
  leftZ: number;
  rightX: number;
  rightZ: number;
  surface: RacingSurface;
}

export interface RacingTrackBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RacingTrackGeometry {
  seed: number;
  biome: RacingContract['route']['biome'];
  routeLengthM: number;
  roadWidthM: number;
  centerline: RacingTrackPoint[];
  /** Interleaved XYZ left/right road-edge vertices. */
  vertices: Float32Array;
  /** Two triangles per road segment, using 16-bit indices. */
  indices: Uint16Array;
  gates: RacingTrackGate[];
  bounds: RacingTrackBounds;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function surfaceAtDistance(contract: RacingContract, distanceM: number): RacingSurface {
  let surface = contract.route.checkpoints[0]?.surface ?? 'asphalt';
  for (let i = 0; i < contract.route.checkpoints.length; i++) {
    const checkpoint = contract.route.checkpoints[i];
    if (checkpoint.distanceM > distanceM) break;
    surface = checkpoint.surface;
  }
  return surface;
}

function sampleCenterline(points: RacingTrackPoint[], distanceM: number, routeLengthM: number): RacingTrackPoint {
  const segmentCount = points.length - 1;
  const wrappedDistance = ((distanceM % routeLengthM) + routeLengthM) % routeLengthM;
  const normalized = (wrappedDistance / routeLengthM) * segmentCount;
  const index = Math.min(segmentCount - 1, Math.floor(normalized));
  const blend = normalized - index;
  const a = points[index];
  const b = points[index + 1];
  return {
    x: a.x + (b.x - a.x) * blend,
    z: a.z + (b.z - a.z) * blend,
    distanceM: wrappedDistance,
    headingRad: Math.atan2(b.x - a.x, b.z - a.z),
    surface: a.surface
  };
}

/**
 * Generates a bounded closed low-poly road ribbon. Geometry is generated once,
 * not during the frame loop. The polyline perimeter is normalized to route length.
 */
export function generateRacingTrackGeometry(contract: RacingContract): RacingTrackGeometry {
  if (!isValidRacingContract(contract)) {
    throw new Error('Cannot generate track geometry from an invalid racing contract.');
  }
  const segments = Math.min(128, Math.max(16, Math.ceil(contract.route.lengthM / 25)));
  const random = createRng(contract.route.seed);
  const baseRadius = contract.route.lengthM / (Math.PI * 2);
  const phase1 = random() * Math.PI * 2;
  const phase2 = random() * Math.PI * 2;
  const phase3 = random() * Math.PI * 2;
  const amp2 = 0.08 + random() * 0.06;
  const amp3 = 0.04 + random() * 0.05;
  const amp4 = 0.02 + random() * 0.03;
  const raw: Array<{ x: number; z: number }> = [];

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const harmonic =
      amp2 * Math.sin(angle * 2 + phase1) +
      amp3 * Math.cos(angle * 3 + phase2) +
      amp4 * Math.sin(angle * 4 + phase3);
    const radiusX = baseRadius * (1.12 + harmonic);
    const radiusZ = baseRadius * (0.88 + amp2 * 0.7 * Math.cos(angle * 2 + phase2) - amp3 * 0.6 * Math.sin(angle * 3 + phase1));
    raw.push({ x: Math.cos(angle) * radiusX, z: Math.sin(angle) * radiusZ });
  }

  let rawLength = 0;
  for (let i = 0; i < segments; i++) {
    const current = raw[i];
    const next = raw[(i + 1) % segments];
    rawLength += Math.hypot(next.x - current.x, next.z - current.z);
  }
  const scale = contract.route.lengthM / Math.max(1e-6, rawLength);
  const centerline: RacingTrackPoint[] = [];
  let distanceM = 0;

  for (let i = 0; i <= segments; i++) {
    const current = raw[i % segments];
    const next = raw[(i + 1) % segments];
    const previous = raw[(i + segments - 1) % segments];
    const dx = (next.x - previous.x) * scale;
    const dz = (next.z - previous.z) * scale;
    const headingRad = Math.atan2(dx, dz);
    if (i > 0) {
      const prior = centerline[i - 1];
      distanceM += Math.hypot(current.x * scale - prior.x, current.z * scale - prior.z);
    }
    centerline.push({
      x: current.x * scale,
      z: current.z * scale,
      distanceM: i === segments ? contract.route.lengthM : distanceM,
      headingRad,
      surface: surfaceAtDistance(contract, i === segments ? contract.route.lengthM : distanceM)
    });
  }

  const vertexCount = (segments + 1) * 2;
  const vertices = new Float32Array(vertexCount * 3);
  const indices = new Uint16Array(segments * 6);
  const halfWidth = contract.route.roadWidthM * 0.5;
  const bounds: RacingTrackBounds = {
    minX: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    minZ: Number.POSITIVE_INFINITY,
    maxZ: Number.NEGATIVE_INFINITY
  };

  for (let i = 0; i <= segments; i++) {
    const point = centerline[i];
    const next = centerline[Math.min(segments, i + 1)];
    const previous = centerline[Math.max(0, i - 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz) || 1;
    const rightX = dz / length;
    const rightZ = -dx / length;
    const leftX = point.x - rightX * halfWidth;
    const leftZ = point.z - rightZ * halfWidth;
    const rightEdgeX = point.x + rightX * halfWidth;
    const rightEdgeZ = point.z + rightZ * halfWidth;
    const offset = i * 6;
    vertices[offset] = leftX;
    vertices[offset + 1] = 0;
    vertices[offset + 2] = leftZ;
    vertices[offset + 3] = rightEdgeX;
    vertices[offset + 4] = 0;
    vertices[offset + 5] = rightEdgeZ;

    bounds.minX = Math.min(bounds.minX, leftX, rightEdgeX);
    bounds.maxX = Math.max(bounds.maxX, leftX, rightEdgeX);
    bounds.minZ = Math.min(bounds.minZ, leftZ, rightEdgeZ);
    bounds.maxZ = Math.max(bounds.maxZ, leftZ, rightEdgeZ);

    if (i < segments) {
      const v = i * 2;
      const indexOffset = i * 6;
      indices[indexOffset] = v;
      indices[indexOffset + 1] = v + 2;
      indices[indexOffset + 2] = v + 1;
      indices[indexOffset + 3] = v + 1;
      indices[indexOffset + 4] = v + 2;
      indices[indexOffset + 5] = v + 3;
    }
  }

  const gates: RacingTrackGate[] = contract.route.checkpoints.map((checkpoint) => {
    const point = sampleCenterline(centerline, checkpoint.distanceM, contract.route.lengthM);
    const tangentX = Math.sin(point.headingRad);
    const tangentZ = Math.cos(point.headingRad);
    const rightX = tangentZ;
    const rightZ = -tangentX;
    const centerX = point.x + rightX * checkpoint.lateralOffsetM;
    const centerZ = point.z + rightZ * checkpoint.lateralOffsetM;
    return {
      id: checkpoint.id,
      distanceM: checkpoint.distanceM,
      centerX,
      centerZ,
      leftX: centerX - rightX * halfWidth,
      leftZ: centerZ - rightZ * halfWidth,
      rightX: centerX + rightX * halfWidth,
      rightZ: centerZ + rightZ * halfWidth,
      surface: checkpoint.surface
    };
  });

  return {
    seed: contract.route.seed,
    biome: contract.route.biome,
    routeLengthM: contract.route.lengthM,
    roadWidthM: contract.route.roadWidthM,
    centerline,
    vertices,
    indices,
    gates,
    bounds
  };
}


export interface RacingTrackProjection {
  x: number;
  z: number;
  distanceM: number;
  lateralOffsetM: number;
  headingRad: number;
  surface: RacingSurface;
  segmentIndex: number;
}

/**
 * Projects a world position onto the closest centerline segment.
 * The bounded track has at most 128 segments, so this allocation-free scan is
 * predictable and suitable for the fixed-step runtime on low-end devices.
 * Positive lateral offsets are to the vehicle's right of the route direction.
 */
export function projectRacingTrackPosition(
  track: RacingTrackGeometry,
  x: number,
  z: number
): RacingTrackProjection {
  const points = track.centerline;
  let bestDistanceSq = Number.POSITIVE_INFINITY;
  let bestX = points[0].x;
  let bestZ = points[0].z;
  let bestDistanceM = 0;
  let bestLateral = 0;
  let bestHeading = points[0].headingRad;
  let bestSurface = points[0].surface;
  let bestSegment = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSq = dx * dx + dz * dz;
    if (lengthSq <= 1e-12) continue;

    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq));
    const projectedX = a.x + dx * t;
    const projectedZ = a.z + dz * t;
    const offsetX = x - projectedX;
    const offsetZ = z - projectedZ;
    const distanceSq = offsetX * offsetX + offsetZ * offsetZ;

    if (distanceSq < bestDistanceSq) {
      const segmentLength = Math.sqrt(lengthSq);
      const heading = Math.atan2(dx, dz);
      const rightX = dz / segmentLength;
      const rightZ = -dx / segmentLength;
      bestDistanceSq = distanceSq;
      bestX = projectedX;
      bestZ = projectedZ;
      bestDistanceM = a.distanceM + (b.distanceM - a.distanceM) * t;
      bestLateral = offsetX * rightX + offsetZ * rightZ;
      bestHeading = heading;
      bestSurface = a.surface;
      bestSegment = i;
    }
  }

  return {
    x: bestX,
    z: bestZ,
    distanceM: bestDistanceM,
    lateralOffsetM: bestLateral,
    headingRad: bestHeading,
    surface: bestSurface,
    segmentIndex: bestSegment
  };
}
