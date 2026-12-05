import { preflightGltfOrGlb } from './assetVault';
import { BytecodeVm } from './bytecodeVm';
import { ENGINE_REFERENCE_PATTERNS } from './catalogs';
import { simKindForGenre } from './gameSimulationData';
import { Space3DConstants } from './qolbuSpace3D';
import { generateWorldVariation, promptExcludesRole } from './proceduralWorld';
import { createRacingContract, type RacingContract } from './racingContracts';
import {
  AiPlayMode,
  ArtStyleId,
  BlueprintPrefabSpec,
  Camera3DPresetId,
  EnginePatternId,
  GeneratedGameBlueprintSpec,
  GeneratedMesh3DSpec,
  HybridRender5Mode,
  Mesh3DTriangle,
  Mesh3DVertex,
  PerspectiveConnectorId,
  PhysicsMode,
  RenderMode
} from './types';

function hasPositiveKeyword(text: string, keyword: string): boolean {
  let searchFrom = 0;
  while (searchFrom < text.length) {
    const index = text.indexOf(keyword, searchFrom);
    if (index < 0) return false;
    searchFrom = index + keyword.length;

    const previous = index > 0 ? text[index - 1] : '';
    if (previous && /[\p{L}\p{N}_]/u.test(previous)) continue;

    const clauseStart = Math.max(
      text.lastIndexOf('.', index), text.lastIndexOf(',', index),
      text.lastIndexOf(';', index), text.lastIndexOf(':', index),
      text.lastIndexOf('!', index), text.lastIndexOf('?', index),
      text.lastIndexOf('\n', index)
    ) + 1;
    let before = text.slice(Math.max(clauseStart, index - 64), index);
    const contrast = /\b(?:but|however|instead|rather|yet|tetapi|melainkan|namun|sebaliknya)\b/gi;
    let contrastIndex = -1;
    let match: RegExpExecArray | null;
    while ((match = contrast.exec(before)) !== null) contrastIndex = match.index + match[0].length;
    if (contrastIndex >= 0) before = before.slice(contrastIndex);

    if (/\bnot\s+only\s*$/i.test(before)) continue;
    const prefixNegation = /\b(?:no|not|without|avoid|avoids|avoiding|exclude|excluded|excluding|disable|disabled|do\s+not\s+use|don't\s+use|bukan|tidak|tanpa|jangan|hindari|dilarang)\b(?:[\s-]+[\p{L}\p{N}_-]+){0,3}\s*$/iu.test(before);
    const after = text.slice(index + keyword.length, index + keyword.length + 40);
    const postfixNegation = /^\s*(?:[\p{L}\p{N}_-]+\s+){0,2}(?:(?:is|are|was|were|be|being|isn't|aren't|should\s+be|must\s+be)\s+)?(?:not|never|unnecessary|unneeded|excluded|disabled|dilarang|tidak|bukan)\b/iu.test(after);
    if (!prefixNegation && !postfixNegation) return true;
  }
  return false;
}

function createRacingContractFromPrompt(seed: number, prompt: string): RacingContract {
  const q = prompt.toLowerCase();
  const pick = <T extends string>(choices: Array<[string, T]>, fallback: T): T =>
    choices.find(([keyword]) => hasPositiveKeyword(q, keyword))?.[1] ?? fallback;

  const vehicleClass = pick<RacingContract['vehicleClass']>([
    ['motorcycle', 'motorcycle'], ['motorbike', 'motorcycle'],
    ['truck', 'truck'], ['truk', 'truck'], ['suv', 'suv'], ['off-road', 'offroad'], ['offroad', 'offroad'], ['jeep', 'offroad']
  ], 'car');
  const resolvedVehicleClass = /\b(?:motor|sepeda motor)\b/i.test(q) && hasPositiveKeyword(q, 'motor')
    ? 'motorcycle'
    : vehicleClass;
  const handling = pick<RacingContract['handling']>([
    ['simulation', 'simulation'], ['simulator', 'simulation'], ['simulasi', 'simulation'], ['realistic', 'simulation'],
    ['drift', 'drift'], ['drifting', 'drift'], ['arcade', 'arcade']
  ], 'arcade');
  const event = pick<RacingContract['event']>([
    ['time trial', 'time-trial'], ['time-trial', 'time-trial'], ['uji waktu', 'time-trial'], ['street race', 'street'], ['balap jalanan', 'street'],
    ['off-road', 'offroad'], ['offroad', 'offroad'], ['free roam', 'free-roam'],
    ['free-roam', 'free-roam'], ['jelajah bebas', 'free-roam'], ['drift challenge', 'drift-challenge'], ['tantangan drift', 'drift-challenge'], ['drift competition', 'drift-challenge']
  ], 'circuit');
  const camera = pick<RacingContract['camera']>([
    ['cockpit', 'cockpit'], ['kokpit', 'cockpit'], ['hood camera', 'hood'], ['hood view', 'hood'], ['kamera kap', 'hood'],
    ['replay camera', 'replay'], ['chase camera', 'chase'], ['third person', 'chase']
  ], 'chase');
  const controls = pick<RacingContract['controls']>([
    ['gamepad', 'gamepad'], ['controller', 'gamepad'], ['keyboard', 'keyboard'],
    ['touchscreen', 'touch'], ['touch control', 'touch'], ['layar sentuh', 'touch'], ['kontrol sentuh', 'touch'], ['stik', 'gamepad']
  ], 'hybrid');
  const biome = pick<RacingContract['route']['biome']>([
    ['city', 'city'], ['urban', 'city'], ['kota', 'city'], ['highway', 'highway'], ['motorway', 'highway'], ['jalan tol', 'highway'], ['mountain', 'mountain'], ['pegunungan', 'mountain'], ['gunung', 'mountain'],
    ['coast', 'coast'], ['coastal', 'coast'], ['beach', 'coast'], ['pantai', 'coast'], ['desert', 'desert'], ['gurun', 'desert'],
    ['forest', 'forest'], ['jungle', 'forest'], ['hutan', 'forest'], ['circuit', 'circuit'], ['race track', 'circuit']
  ], 'circuit');

  const distanceMatch = q.match(/\b(\d+(?:\.\d+)?)\s*(km|kilomet(?:er|re)s?|m|meters?|metres?)\b/i);
  const distanceValue = distanceMatch ? Number(distanceMatch[1]) * (/^k/i.test(distanceMatch[2]) ? 1000 : 1) : 1_200;
  const lengthM = Number.isFinite(distanceValue) ? Math.min(20_000, Math.max(200, distanceValue)) : 1_200;
  const lapMatch = q.match(/\b(\d{1,2})\s*(?:laps?|putaran)\b/i);
  const laps = lapMatch ? Math.min(99, Math.max(1, Number(lapMatch[1]))) : 3;
  const rivalMatch = q.match(/\b(\d{1,2})\s*(?:ai\s*)?(?:rivals?|opponents?|lawan)\b/i);
  const aiRivals = rivalMatch ? Math.min(7, Math.max(0, Number(rivalMatch[1]))) : 3;
  const onlineRequested = hasPositiveKeyword(q, 'online') || hasPositiveKeyword(q, 'multiplayer');

  return createRacingContract(seed, {
    vehicleClass: resolvedVehicleClass, handling, event, camera, controls, laps, aiRivals, onlineRequested,
    sourcePrompt: prompt,
    route: { seed, biome, lengthM }
  });
}

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

function createBlueprintRng(seed: number, scope: string): () => number {
  const scopedSeed = (seed ^ hashString(`blueprint-v2:${scope}`)) >>> 0;
  return BytecodeVm.createSeedRng(scopedSeed);
}

function pickSeeded<T>(rng: () => number, options: readonly T[]): T {
  return options[Math.min(options.length - 1, Math.floor(rng() * options.length))];
}

export function detectEnginePatternFromPrompt(
  prompt: string,
  explicit?: EnginePatternId
): EnginePatternId {
  if (explicit) return explicit;
  const q = prompt.toLowerCase();
  if (hasPositiveKeyword(q, 'mugen') || hasPositiveKeyword(q, 'duel') || hasPositiveKeyword(q, '1v1') || hasPositiveKeyword(q, 'fighting') || hasPositiveKeyword(q, 'pendekar')) {
    return 'mugen';
  }
  if (hasPositiveKeyword(q, "ren'py") || hasPositiveKeyword(q, 'renpy') || hasPositiveKeyword(q, 'visual novel') || hasPositiveKeyword(q, 'novel') || hasPositiveKeyword(q, 'cerita') || hasPositiveKeyword(q, 'story')) {
    return 'renpy';
  }
  if (hasPositiveKeyword(q, 'rpg maker') || hasPositiveKeyword(q, 'rpgmaker') || hasPositiveKeyword(q, 'rpg') || hasPositiveKeyword(q, 'isometric') || hasPositiveKeyword(q, 'desa')) {
    return 'rpgmaker';
  }
  if (hasPositiveKeyword(q, 'unreal') || hasPositiveKeyword(q, 'raycast') || hasPositiveKeyword(q, 'boss') || hasPositiveKeyword(q, 'crypt') || hasPositiveKeyword(q, 'dungeon')) {
    return 'unreal';
  }
  if (hasPositiveKeyword(q, 'unity') || hasPositiveKeyword(q, 'shooter') || hasPositiveKeyword(q, 'space') || hasPositiveKeyword(q, 'danmaku') || hasPositiveKeyword(q, 'laser')) {
    return 'unity';
  }
  if (hasPositiveKeyword(q, 'cocos') || hasPositiveKeyword(q, 'defense') || hasPositiveKeyword(q, 'tower') || hasPositiveKeyword(q, 'benteng') || hasPositiveKeyword(q, 'bastion')) {
    return 'cocos';
  }
  if (hasPositiveKeyword(q, 'love2d') || hasPositiveKeyword(q, 'löve') || hasPositiveKeyword(q, 'mode-7') || hasPositiveKeyword(q, 'race') || hasPositiveKeyword(q, 'racing') || hasPositiveKeyword(q, 'racer') || hasPositiveKeyword(q, 'balap') || hasPositiveKeyword(q, 'kart') || hasPositiveKeyword(q, 'turbo') || hasPositiveKeyword(q, 'runner')) {
    return 'love2d';
  }
  return 'godot';
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeBase64(bytes: Uint8Array): string {
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const hasB = i + 1 < bytes.length;
    const hasC = i + 2 < bytes.length;
    const b = hasB ? bytes[i + 1] : 0;
    const c = hasC ? bytes[i + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    output += BASE64_ALPHABET[(triple >> 18) & 63];
    output += BASE64_ALPHABET[(triple >> 12) & 63];
    output += hasB ? BASE64_ALPHABET[(triple >> 6) & 63] : '=';
    output += hasC ? BASE64_ALPHABET[triple & 63] : '=';
  }
  return output;
}

export const MeshAndBlueprintGenerators = {
  detectEnginePatternFromPrompt,
  createRacingContractFromPrompt,

  generateMesh3DFromPrompt(
    seed: number,
    prompt: string,
    category = 'character',
    sourceRepoId = 'gh_tripo_sr',
    boxOnly = false
  ): GeneratedMesh3DSpec {
    const vertices: Mesh3DVertex[] = [];
    const triangles: Mesh3DTriangle[] = [];

    if (boxOnly) {
      const s = 0.65;
      vertices.push(
        { x: -s, y: -s, z: -s }, { x: s, y: -s, z: -s }, { x: s, y: s, z: -s }, { x: -s, y: s, z: -s },
        { x: -s, y: -s, z: s }, { x: s, y: -s, z: s }, { x: s, y: s, z: s }, { x: -s, y: s, z: s }
      );
      const faces = [
        [0, 1, 2], [0, 2, 3],
        [4, 6, 5], [4, 7, 6],
        [0, 4, 5], [0, 5, 1],
        [3, 2, 6], [3, 6, 7],
        [0, 3, 7], [0, 7, 4],
        [1, 5, 6], [1, 6, 2]
      ];
      faces.forEach((f, idx) => {
        triangles.push({ a: f[0], b: f[1], c: f[2], color: idx % 2 === 0 ? '#38bdf8' : '#0284c7' });
      });
    } else if (category === 'sunda_house' || /\b(sunda|rumah adat|pendopo|julang)\b/i.test(prompt)) {
      // Procedural Julang Ngapak Sundanese stilt house: stone base, timber stilts, gabled roof
      vertices.push(
        // Stone plinth (0..7)
        { x: -0.95, y: -0.9, z: -0.75 }, { x: 0.95, y: -0.9, z: -0.75 },
        { x: 0.95, y: -0.55, z: -0.75 }, { x: -0.95, y: -0.55, z: -0.75 },
        { x: -0.95, y: -0.9, z: 0.75 }, { x: 0.95, y: -0.9, z: 0.75 },
        { x: 0.95, y: -0.55, z: 0.75 }, { x: -0.95, y: -0.55, z: 0.75 },
        // Bamboo-bilik cabin walls (8..15)
        { x: -0.8, y: -0.55, z: -0.6 }, { x: 0.8, y: -0.55, z: -0.6 },
        { x: 0.8, y: 0.25, z: -0.6 }, { x: -0.8, y: 0.25, z: -0.6 },
        { x: -0.8, y: -0.55, z: 0.6 }, { x: 0.8, y: -0.55, z: 0.6 },
        { x: 0.8, y: 0.25, z: 0.6 }, { x: -0.8, y: 0.25, z: 0.6 },
        // Julang Ngapak flared roof eaves & ridge (16..21)
        { x: -1.15, y: 0.2, z: -0.85 }, { x: 1.15, y: 0.2, z: -0.85 },
        { x: 0.0, y: 0.92, z: -0.55 },
        { x: -1.15, y: 0.2, z: 0.85 }, { x: 1.15, y: 0.2, z: 0.85 },
        { x: 0.0, y: 0.92, z: 0.55 }
      );
      const boxFaces = (base: number, c1: string, c2: string) => {
        const f = [
          [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
          [0, 4, 5], [0, 5, 1], [3, 2, 6], [3, 6, 7],
          [0, 3, 7], [0, 7, 4], [1, 5, 6], [1, 6, 2]
        ];
        f.forEach((tri, idx) =>
          triangles.push({ a: base + tri[0], b: base + tri[1], c: base + tri[2], color: idx % 2 === 0 ? c1 : c2 })
        );
      };
      boxFaces(0, '#57534e', '#44403c'); // batu candi plinth
      boxFaces(8, '#b45309', '#92400e'); // bamboo bilik & timber walls
      // Gabled Julang Ngapak roof slopes
      const roof = [
        [16, 17, 18], [19, 21, 20],
        [16, 18, 21], [16, 21, 19],
        [17, 20, 21], [17, 21, 18],
        [16, 19, 20], [16, 20, 17]
      ];
      roof.forEach((tri, idx) =>
        triangles.push({ a: tri[0], b: tri[1], c: tri[2], color: idx % 2 === 0 ? '#78350f' : '#451a03' })
      );
    } else {
      const rings = category === 'character' ? 7 : 5;
      const segs = category === 'character' ? 10 : 8;
      const rng = BytecodeVm.createSeedRng(seed + hashString(prompt));
      for (let r = 0; r <= rings; r++) {
        const y = -0.9 + (r / rings) * 1.8;
        let radius: number;
        if (category === 'character' && r === rings) radius = 0.16;
        else if (category === 'character' && r >= rings - 2) radius = 0.34;
        else if (category === 'character' && r >= 2 && r <= 4) radius = 0.48 + rng() * 0.08;
        else radius = 0.28 + Math.sin((r / rings) * Math.PI) * 0.42;
        for (let s = 0; s < segs; s++) {
          const theta = (s / segs) * 2 * Math.PI;
          vertices.push({ x: Math.cos(theta) * radius, y, z: Math.sin(theta) * radius });
        }
      }
      for (let r = 0; r < rings; r++) {
        for (let s = 0; s < segs; s++) {
          const nextS = (s + 1) % segs;
          const i0 = r * segs + s;
          const i1 = r * segs + nextS;
          const i2 = (r + 1) * segs + s;
          const i3 = (r + 1) * segs + nextS;
          const color = r >= rings - 2 ? '#fde047' : r % 2 === 0 ? '#38bdf8' : '#34d399';
          triangles.push({ a: i0, b: i1, c: i3, color });
          triangles.push({ a: i0, b: i3, c: i2, color });
        }
      }
    }

    const lines = [`# Mungil Engine V7 Low-Poly Mesh (${prompt})`];
    vertices.forEach((v) => lines.push(`v ${v.x.toFixed(3)} ${v.y.toFixed(3)} ${v.z.toFixed(3)}`));
    triangles.forEach((t) => lines.push(`f ${t.a + 1} ${t.b + 1} ${t.c + 1}`));

    // Build a valid self-contained glTF 2.0 mesh (POSITION accessor + triangle indices).
    const positions = new Float32Array(vertices.length * 3);
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < vertices.length; i++) {
      const vertex = vertices[i];
      const offset = i * 3;
      positions[offset] = vertex.x;
      positions[offset + 1] = vertex.y;
      positions[offset + 2] = vertex.z;
      minX = Math.min(minX, vertex.x);
      minY = Math.min(minY, vertex.y);
      minZ = Math.min(minZ, vertex.z);
      maxX = Math.max(maxX, vertex.x);
      maxY = Math.max(maxY, vertex.y);
      maxZ = Math.max(maxZ, vertex.z);
    }
    const normals = new Float32Array(vertices.length * 3);
    const indices = vertices.length > 65_535
      ? new Uint32Array(triangles.length * 3)
      : new Uint16Array(triangles.length * 3);
    for (let i = 0; i < triangles.length; i++) {
      const triangle = triangles[i];
      const ia = triangle.a;
      const ib = triangle.b;
      const ic = triangle.c;
      indices[i * 3] = ia;
      indices[i * 3 + 1] = ib;
      indices[i * 3 + 2] = ic;
      const a = vertices[ia];
      const b = vertices[ib];
      const c = vertices[ic];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abz = b.z - a.z;
      const acx = c.x - a.x;
      const acy = c.y - a.y;
      const acz = c.z - a.z;
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      for (const vertexIndex of [ia, ib, ic]) {
        const offset = vertexIndex * 3;
        normals[offset] += nx;
        normals[offset + 1] += ny;
        normals[offset + 2] += nz;
      }
    }
    for (let i = 0; i < vertices.length; i++) {
      const offset = i * 3;
      const length = Math.hypot(normals[offset], normals[offset + 1], normals[offset + 2]) || 1;
      normals[offset] /= length;
      normals[offset + 1] /= length;
      normals[offset + 2] /= length;
    }
    const positionBytes = new Uint8Array(positions.buffer);
    const normalBytes = new Uint8Array(normals.buffer);
    const indexBytes = new Uint8Array(indices.buffer);
    const indexOffset = positionBytes.byteLength + normalBytes.byteLength;
    const geometryBytes = new Uint8Array(indexOffset + indexBytes.byteLength);
    geometryBytes.set(positionBytes, 0);
    geometryBytes.set(normalBytes, positionBytes.byteLength);
    geometryBytes.set(indexBytes, indexOffset);

    const gltfJson = JSON.stringify(
      {
        asset: { version: '2.0', generator: 'Mungil-Engine-V7' },
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [{ mesh: 0, name: prompt.slice(0, 24) || 'Mungil Procedural Mesh' }],
        meshes: [{
          name: category,
          primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0, mode: 4 }]
        }],
        materials: [{
          name: 'Mungil Procedural Material',
          pbrMetallicRoughness: {
            baseColorFactor: [0.2, 0.65, 0.85, 1],
            metallicFactor: 0,
            roughnessFactor: 0.8
          }
        }],
        buffers: [{
          byteLength: geometryBytes.byteLength,
          uri: `data:application/octet-stream;base64,${encodeBase64(geometryBytes)}`
        }],
        bufferViews: [
          { buffer: 0, byteOffset: 0, byteLength: positionBytes.byteLength, target: 34962 },
          { buffer: 0, byteOffset: positionBytes.byteLength, byteLength: normalBytes.byteLength, target: 34962 },
          { buffer: 0, byteOffset: indexOffset, byteLength: indexBytes.byteLength, target: 34963 }
        ],
        accessors: [
          {
            bufferView: 0, byteOffset: 0, componentType: 5126, count: vertices.length,
            type: 'VEC3', min: [minX, minY, minZ], max: [maxX, maxY, maxZ]
          },
          { bufferView: 1, byteOffset: 0, componentType: 5126, count: vertices.length, type: 'VEC3' },
          {
            bufferView: 2, byteOffset: 0, componentType: indices instanceof Uint32Array ? 5125 : 5123,
            count: indices.length, type: 'SCALAR', min: [0], max: [Math.max(0, vertices.length - 1)]
          }
        ]
      },
      null,
      2
    );

    const t0 = triangles.length;
    const preflight = preflightGltfOrGlb(gltfJson);
    return {
      seed,
      prompt,
      category,
      sourceRepo: sourceRepoId,
      vertices,
      triangles,
      lodCounts: [t0, Math.max(8, Math.floor(t0 * 0.6)), Math.max(4, Math.floor(t0 * 0.3))],
      objText: `${lines.join('\n')}\n`,
      gltfJson,
      budgetOk: t0 <= Space3DConstants.CHAR_TRIS_LIMIT && preflight.valid
    };
  },

  generateCompleteGameBlueprint(
    seed: number,
    prompt: string,
    activeRepoId = 'gh_axmol',
    explicitEngine?: EnginePatternId
  ): GeneratedGameBlueprintSpec {
    const q = prompt.toLowerCase();
    const enginePattern = detectEnginePatternFromPrompt(prompt, explicitEngine);
    const patternSpec =
      ENGINE_REFERENCE_PATTERNS.find((p) => p.id === enginePattern) ?? ENGINE_REFERENCE_PATTERNS[0];

    const cameraPreset: Camera3DPresetId =
      hasPositiveKeyword(q, 'raycast') || hasPositiveKeyword(q, 'fps')
        ? 'fps_raycast'
        : hasPositiveKeyword(q, 'isometric') || hasPositiveKeyword(q, 'iso') || hasPositiveKeyword(q, 'hex') || enginePattern === 'rpgmaker'
          ? 'iso_fixed'
          : 'follow_3_4';
    const hybridMode: HybridRender5Mode =
      hasPositiveKeyword(q, 'raycast') || hasPositiveKeyword(q, 'fps')
        ? 'raycast_pseudo3d'
        : hasPositiveKeyword(q, 'mode-7') || hasPositiveKeyword(q, 'race') || hasPositiveKeyword(q, 'racing') || hasPositiveKeyword(q, 'racer') || hasPositiveKeyword(q, 'balap') || hasPositiveKeyword(q, 'kart') || hasPositiveKeyword(q, 'turbo')
          ? 'mode7_voxel'
          : hasPositiveKeyword(q, 'isometric') || hasPositiveKeyword(q, 'iso') || enginePattern === 'rpgmaker'
            ? 'isometric_painter'
            : hasPositiveKeyword(q, '3d') || enginePattern === 'unreal'
              ? 'real_3d_lowpoly'
              : 'hybrid_2_5d_billboard';

    let perspective: PerspectiveConnectorId = '2_5d_parallax';
    if (hybridMode === 'raycast_pseudo3d') perspective = 'fake_3d_raycast';
    else if (hybridMode === 'isometric_painter') perspective = 'isometric';
    else if (hybridMode === 'mode7_voxel') perspective = '2_5d_parallax';
    else if (hybridMode === 'real_3d_lowpoly') perspective = 'third_person';

    const aiMode: AiPlayMode = hasPositiveKeyword(q, 'autopilot') ? 'autopilot' : hasPositiveKeyword(q, 'solo') ? 'off' : 'coop';

    const genreId =
      hasPositiveKeyword(q, 'visual novel') || hasPositiveKeyword(q, 'renpy') || hasPositiveKeyword(q, "ren'py") || hasPositiveKeyword(q, 'cerita') || hasPositiveKeyword(q, 'dialog')
        ? 'visual_novel'
        : hasPositiveKeyword(q, 'mugen') || hasPositiveKeyword(q, 'duel') || hasPositiveKeyword(q, '1v1') || hasPositiveKeyword(q, 'fighting') || hasPositiveKeyword(q, 'pendekar')
          ? 'fighting'
          : hasPositiveKeyword(q, 'rhythm') || hasPositiveKeyword(q, 'beat')
            ? 'rhythm'
            : hasPositiveKeyword(q, 'race') || hasPositiveKeyword(q, 'racing') || hasPositiveKeyword(q, 'racer') || hasPositiveKeyword(q, 'balap') || hasPositiveKeyword(q, 'kart') || hasPositiveKeyword(q, 'mode-7') || hasPositiveKeyword(q, 'turbo')
              ? 'racing'
              : hasPositiveKeyword(q, 'danmaku') || hasPositiveKeyword(q, 'space') || hasPositiveKeyword(q, 'shooter') || hasPositiveKeyword(q, 'laser')
                ? 'shooter'
                : hasPositiveKeyword(q, 'hex') || hasPositiveKeyword(q, 'bastion') || hasPositiveKeyword(q, 'defense') || hasPositiveKeyword(q, 'tower') || hasPositiveKeyword(q, 'benteng')
                  ? 'tower_defense'
                  : hasPositiveKeyword(q, 'crypt') || hasPositiveKeyword(q, 'roguelike') || hasPositiveKeyword(q, 'dungeon')
                    ? 'roguelike'
                    : hasPositiveKeyword(q, 'isometric') || hasPositiveKeyword(q, 'rpg') || hasPositiveKeyword(q, 'desa')
                      ? 'rpg'
                      : explicitEngine
                        ? patternSpec.defaultGenreId
                        : 'platformer';

    const styleId: ArtStyleId =
      hasPositiveKeyword(q, 'cyber') || hasPositiveKeyword(q, 'neon')
        ? 'cyberpunk'
        : hasPositiveKeyword(q, 'voxel')
          ? 'voxel'
          : hasPositiveKeyword(q, 'watercolor') || hasPositiveKeyword(q, 'renpy') || hasPositiveKeyword(q, "ren'py")
            ? 'watercolor'
            : hasPositiveKeyword(q, 'anime') || hasPositiveKeyword(q, 'mugen')
              ? 'anime'
              : hasPositiveKeyword(q, 'retro') || hasPositiveKeyword(q, 'mode-7')
                ? 'retro'
                : hasPositiveKeyword(q, 'chibi')
                  ? 'chibi'
                  : hasPositiveKeyword(q, 'lowpoly')
                    ? 'lowpoly'
                    : hasPositiveKeyword(q, 'isometric') || hasPositiveKeyword(q, 'iso')
                      ? 'isometric'
                      : explicitEngine
                        ? patternSpec.recommendedStyleId
                        : 'pixel';

    const renderMode: RenderMode = hasPositiveKeyword(q, '2.5d')
      ? '2.5D'
      : hasPositiveKeyword(q, '3d')
        ? '3D-Stack'
        : hasPositiveKeyword(q, '2d')
          ? '2D'
          : explicitEngine
            ? patternSpec.recommendedRenderMode
            : '2.5D';

    if (renderMode === '2D' && hybridMode === 'hybrid_2_5d_billboard') {
      perspective = '2d_side_h';
    }

    const physicsMode: PhysicsMode =
      hasPositiveKeyword(q, 'zero-g') || hasPositiveKeyword(q, 'space') || genreId === 'shooter'
        ? 'Zero-G'
        : hasPositiveKeyword(q, 'realistic') || hasPositiveKeyword(q, 'berat') || hasPositiveKeyword(q, 'heavy')
          ? 'Realistic'
          : patternSpec.recommendedPhysicsMode;

    const weather =
      hasPositiveKeyword(q, 'storm') || hasPositiveKeyword(q, 'badai') || hasPositiveKeyword(q, 'rain') || hasPositiveKeyword(q, 'hujan') || hasPositiveKeyword(q, 'malam')
        ? 'Hujan'
        : hasPositiveKeyword(q, 'snow') || hasPositiveKeyword(q, 'salju') || hasPositiveKeyword(q, 'winter')
          ? 'Salju'
          : 'Cerah';

    const excludesEnemies = promptExcludesRole(prompt, 'enemy');
    const excludesPickups = promptExcludesRole(prompt, 'pickup');
    const playerArchetype = hasPositiveKeyword(q, 'bowo')
      ? 'Bowo Guardian'
      : pickSeeded(createBlueprintRng(seed, 'player-archetype'), [
          'Lumen Vanguard', 'Rift Runner', 'Ember Monk', 'Tide Warden', 'Aether Scout'
        ]);
    const enemyArchetype = pickSeeded(createBlueprintRng(seed, 'enemy-archetype'), [
      'Shade Wisp', 'Iron Stalker', 'Moss Brute', 'Void Archer', 'Storm Hound'
    ]);
    const pickupArchetype = pickSeeded(createBlueprintRng(seed, 'pickup-archetype'), [
      'Pulse Shard', 'Echo Relic', 'Solar Sigil', 'Arc Cell', 'Moon Token'
    ]);
    const prefabs: BlueprintPrefabSpec[] = [
      {
        name: playerArchetype,
        role: 'player',
        meshCategory: 'character',
        triCount: 104 + Math.floor(createBlueprintRng(seed, 'player-mesh-budget')() * 49),
        collider: 'Capsule/Box'
      },
      {
        name: enemyArchetype,
        role: 'enemy',
        meshCategory: 'prop',
        triCount: 48 + Math.floor(createBlueprintRng(seed, 'enemy-mesh-budget')() * 33),
        collider: 'Circle'
      },
      {
        name: pickupArchetype,
        role: 'pickup',
        meshCategory: 'prop',
        triCount: 16 + Math.floor(createBlueprintRng(seed, 'pickup-mesh-budget')() * 17),
        collider: 'Trigger'
      }
    ].filter((prefab) =>
      !(excludesEnemies && prefab.role === 'enemy') &&
      !(excludesPickups && prefab.role === 'pickup')
    );
    const worldVariation = generateWorldVariation(seed, prompt, renderMode);

    const questVariants: Record<string, string[][]> = {
      visual_novel: [
        ['Scene 1: Surat dari Menara Senja', 'Scene 2: Rahasia di Balik Lentera', 'Scene 3: Pilihan Penjaga Fajar'],
        ['Scene 1: Tamu di Desa Hujan', 'Scene 2: Janji di Jembatan Tua', 'Scene 3: Dua Akhir Sang Pengembara']
      ],
      fighting: [
        ['Round 1: Uji Guard dan Parry', 'Round 2: Counter Rush Sentinel', 'Final Round: Duel Kala'],
        ['Round 1: Arena Retak', 'Round 2: Baca Feint dan Punish', 'Final Round: Last Stand Champion']
      ],
      racing: [
        ['Lap 1: Kuasai Racing Line', 'Lap 2: Hindari Hazard dan Draft', 'Final Lap: Sprint Finish'],
        ['Stage 1: Neon Harbor', 'Stage 2: Tunnel Drift', 'Final Stage: Skyline Circuit']
      ],
      shooter: [
        ['Wave 1: Clear the Outer Ring', 'Wave 2: Survive Crossfire', 'Final Wave: Disable the Core'],
        ['Sector 1: Scout Drones', 'Sector 2: Break the Shield', 'Final Sector: Defeat the Carrier']
      ],
      tower_defense: [
        ['Wave 1: Secure the Gate', 'Wave 2: Reinforce the Crossing', 'Final Wave: Hold the Core'],
        ['Stage 1: Build the First Line', 'Stage 2: Counter Armored Units', 'Final Stage: Protect the Citadel']
      ],
      default: [
        ['Chapter 1: Find the First Relic', 'Chapter 2: Open the Ancient Route', 'Chapter 3: Face the Final Guardian'],
        ['Chapter 1: Escape the Forgotten Ruins', 'Chapter 2: Restore the Beacon', 'Chapter 3: Break the Last Seal'],
        ['Chapter 1: Explore the Wild Frontier', 'Chapter 2: Master the Trial', 'Chapter 3: Defend the Homeward Gate']
      ]
    };
    const baseLevelQuests = pickSeeded(
      createBlueprintRng(seed, 'level-quest-variant'),
      questVariants[genreId] ?? questVariants.default
    );
    const levelQuests = baseLevelQuests.filter((quest) =>
      !(excludesPickups && /collect|shard|pickup|loot|relic/i.test(quest)) &&
      !(excludesEnemies && /enemy|enemies|defeat|boss|duel|guard|sentinel|foe/i.test(quest))
    );
    if (levelQuests.length === 0) levelQuests.push('Explore the world and reach the final landmark');

    const ruleVariants: Array<Array<{ condition: string; action: string }>> = [
      [
        { condition: 'shard_collect', action: 'score_100' },
        { condition: 'enemy_defeated', action: 'heal_10' }
      ],
      [
        { condition: 'enemy_defeated', action: 'bonus_coin' },
        { condition: 'shard_collect', action: 'heal_10' }
      ],
      [
        { condition: 'shard_collect', action: 'bonus_coin' },
        { condition: 'enemy_defeated', action: 'score_100' }
      ],
      [
        { condition: 'enemy_defeated', action: 'score_100' },
        { condition: 'shard_collect', action: 'heal_10' }
      ]
    ];
    const rules = pickSeeded(
      createBlueprintRng(seed, 'event-rule-variant'),
      ruleVariants
    )
      .filter((rule) =>
        !(excludesPickups && rule.condition === 'shard_collect') &&
        !(excludesEnemies && rule.condition === 'enemy_defeated')
      )
      .map((rule, index) => ({ id: `bp_${index + 1}`, ...rule, enabled: true }));

    const mapLayoutId = pickSeeded(createBlueprintRng(seed, 'map-layout'), [
      'sunken_causeway', 'floating_islands', 'lantern_village', 'broken_citadel', 'storm_harbor'
    ]);
    const tileSetId = pickSeeded(createBlueprintRng(seed, 'tile-set'), [
      'moss_stone_16px', 'dawn_wood_16px', 'storm_iron_16px', 'moon_sand_16px', 'neon_circuit_16px'
    ]);
    const musicMoodId = pickSeeded(createBlueprintRng(seed, 'music-mood'), [
      'ambient_dawn', 'percussive_chase', 'mystic_strings', 'retro_arcade', 'minimal_tension'
    ]);
    const hudPresetId = pickSeeded(createBlueprintRng(seed, 'hud-preset'), [
      'compact_edge', 'diegetic_minimal', 'arcade_scorebar', 'radial_mobile', 'story_dialogue'
    ]);
    const controlPresetId = pickSeeded(createBlueprintRng(seed, 'control-preset'), [
      'left_stick_action', 'tap_swipe', 'twin_stick_compact', 'single_button_context', 'racing_steer'
    ]);
    const mechanicProfileId = pickSeeded(createBlueprintRng(seed, 'mechanic-profile'), [
      'momentum_platforming', 'parry_counter', 'route_exploration', 'resource_risk_reward', 'timed_combo'
    ]);

    return {
      seed,
      title: prompt.trim() || 'Mungil Quest Forge',
      prompt,
      enginePattern,
      genreId,
      simKind: simKindForGenre(genreId),
      perspective,
      cameraPreset,
      hybridMode,
      physicsMode,
      renderMode,
      styleId,
      weather,
      aiMode,
      repoStack: [activeRepoId, `pattern_${enginePattern}`, 'gh_axmol', 'gh_mcp_game_deck'],
      prefabs,
      levelQuests,
      worldVariation,
      ...(genreId === 'racing' ? { racingContract: createRacingContractFromPrompt(seed, prompt) } : {}),
      rules,
      mapLayoutId,
      tileSetId,
      musicMoodId,
      hudPresetId,
      controlPresetId,
      mechanicProfileId,
      budgetReport: {
        targetFps: 30,
        drawCallsEst: enginePattern === 'renpy' || enginePattern === 'love2d' ? 14 : 18,
        trisEst: 208,
        heapMbEst: enginePattern === 'renpy' ? 16.4 : 21.5,
        passesA70: true
      }
    };
  }
};
