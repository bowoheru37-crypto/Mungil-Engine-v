import { BytecodeVm } from './bytecodeVm';
import { ENGINE_REFERENCE_PATTERNS } from './catalogs';
import { simKindForGenre } from './gameSimulationData';
import { Space3DConstants } from './qolbuSpace3D';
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

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

export function detectEnginePatternFromPrompt(
  prompt: string,
  explicit?: EnginePatternId
): EnginePatternId {
  if (explicit) return explicit;
  const q = prompt.toLowerCase();
  if (q.includes('mugen') || q.includes('duel') || q.includes('1v1') || q.includes('fighting') || q.includes('pendekar')) {
    return 'mugen';
  }
  if (q.includes("ren'py") || q.includes('renpy') || q.includes('visual novel') || q.includes('novel') || q.includes('cerita') || q.includes('story')) {
    return 'renpy';
  }
  if (q.includes('rpg maker') || q.includes('rpgmaker') || q.includes('rpg') || q.includes('isometric') || q.includes('desa')) {
    return 'rpgmaker';
  }
  if (q.includes('unreal') || q.includes('raycast') || q.includes('boss') || q.includes('crypt') || q.includes('dungeon')) {
    return 'unreal';
  }
  if (q.includes('unity') || q.includes('shooter') || q.includes('space') || q.includes('danmaku') || q.includes('laser')) {
    return 'unity';
  }
  if (q.includes('cocos') || q.includes('defense') || q.includes('tower') || q.includes('benteng') || q.includes('bastion')) {
    return 'cocos';
  }
  if (q.includes('love2d') || q.includes('löve') || q.includes('mode-7') || q.includes('race') || q.includes('turbo') || q.includes('runner')) {
    return 'love2d';
  }
  return 'godot';
}

export const MeshAndBlueprintGenerators = {
  detectEnginePatternFromPrompt,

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

    const gltfJson = JSON.stringify(
      {
        asset: { version: '2.0', generator: 'Mungil-Engine-V7' },
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [{ mesh: 0, name: prompt.slice(0, 24) }],
        meshes: [{ name: category, primitives: [{ mode: 4, triCount: triangles.length }] }]
      },
      null,
      2
    );

    const t0 = triangles.length;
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
      budgetOk: t0 <= Space3DConstants.CHAR_TRIS_LIMIT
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
      q.includes('raycast') || q.includes('fps')
        ? 'fps_raycast'
        : q.includes('isometric') || q.includes('iso') || q.includes('hex') || enginePattern === 'rpgmaker'
          ? 'iso_fixed'
          : 'follow_3_4';
    const hybridMode: HybridRender5Mode =
      q.includes('raycast') || q.includes('fps')
        ? 'raycast_pseudo3d'
        : q.includes('mode-7') || q.includes('race') || q.includes('turbo')
          ? 'mode7_voxel'
          : q.includes('isometric') || q.includes('iso') || enginePattern === 'rpgmaker'
            ? 'isometric_painter'
            : q.includes('3d') || enginePattern === 'unreal'
              ? 'real_3d_lowpoly'
              : 'hybrid_2_5d_billboard';

    let perspective: PerspectiveConnectorId = '2_5d_parallax';
    if (hybridMode === 'raycast_pseudo3d') perspective = 'fake_3d_raycast';
    else if (hybridMode === 'isometric_painter') perspective = 'isometric';
    else if (hybridMode === 'mode7_voxel') perspective = '2_5d_parallax';
    else if (hybridMode === 'real_3d_lowpoly') perspective = 'third_person';

    const aiMode: AiPlayMode = q.includes('autopilot') ? 'autopilot' : q.includes('solo') ? 'off' : 'coop';

    const genreId =
      q.includes('visual novel') || q.includes('renpy') || q.includes("ren'py") || q.includes('cerita') || q.includes('dialog')
        ? 'visual_novel'
        : q.includes('mugen') || q.includes('duel') || q.includes('1v1') || q.includes('fighting') || q.includes('pendekar')
          ? 'fighting'
          : q.includes('rhythm') || q.includes('beat')
            ? 'rhythm'
            : q.includes('race') || q.includes('mode-7') || q.includes('turbo')
              ? 'racing'
              : q.includes('danmaku') || q.includes('space') || q.includes('shooter') || q.includes('laser')
                ? 'shooter'
                : q.includes('hex') || q.includes('bastion') || q.includes('defense') || q.includes('tower') || q.includes('benteng')
                  ? 'tower_defense'
                  : q.includes('crypt') || q.includes('roguelike') || q.includes('dungeon')
                    ? 'roguelike'
                    : q.includes('isometric') || q.includes('rpg') || q.includes('desa')
                      ? 'rpg'
                      : explicitEngine
                        ? patternSpec.defaultGenreId
                        : 'platformer';

    const styleId: ArtStyleId =
      q.includes('cyber') || q.includes('neon')
        ? 'cyberpunk'
        : q.includes('voxel')
          ? 'voxel'
          : q.includes('watercolor') || q.includes('renpy') || q.includes("ren'py")
            ? 'watercolor'
            : q.includes('anime') || q.includes('mugen')
              ? 'anime'
              : q.includes('retro') || q.includes('mode-7')
                ? 'retro'
                : q.includes('chibi')
                  ? 'chibi'
                  : q.includes('lowpoly')
                    ? 'lowpoly'
                    : q.includes('isometric') || q.includes('iso')
                      ? 'isometric'
                      : explicitEngine
                        ? patternSpec.recommendedStyleId
                        : 'pixel';

    const renderMode: RenderMode = q.includes('3d')
      ? '3D-Stack'
      : q.includes('2d') && !q.includes('2.5d') && !q.includes('love2d')
        ? '2D'
        : explicitEngine
          ? patternSpec.recommendedRenderMode
          : '2.5D';

    const physicsMode: PhysicsMode =
      q.includes('zero-g') || q.includes('space') || genreId === 'shooter'
        ? 'Zero-G'
        : q.includes('realistic') || q.includes('berat') || q.includes('heavy')
          ? 'Realistic'
          : patternSpec.recommendedPhysicsMode;

    const weather =
      q.includes('storm') || q.includes('badai') || q.includes('rain') || q.includes('hujan') || q.includes('malam')
        ? 'Hujan'
        : q.includes('snow') || q.includes('salju') || q.includes('winter')
          ? 'Salju'
          : 'Cerah';

    const prefabs: BlueprintPrefabSpec[] = [
      { name: 'Hero Bowo Rig', role: 'player', meshCategory: 'character', triCount: 120, collider: 'Capsule/Box' },
      { name: 'Guardian Mob', role: 'enemy', meshCategory: 'prop', triCount: 64, collider: 'Circle' },
      { name: 'Light Relic', role: 'pickup', meshCategory: 'prop', triCount: 24, collider: 'Trigger' }
    ];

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
      levelQuests:
        enginePattern === 'renpy'
          ? [
              'Scene 1: Pertemuan di Desa Fajar',
              'Scene 2: Pilihan Cahaya vs Bayangan',
              'Scene 3: Ending Penjaga Lentera'
            ]
          : enginePattern === 'mugen'
            ? [
                'Round 1: Duel Guard Bayangan (Parry Timing)',
                'Round 2: Counter Rush Sentinel',
                'Final Round: Boss Kala Frame-Perfect Duel'
              ]
            : [
                'Ch 1: Collect Shards & Awaken Shrine',
                'Ch 2: Activate Switches & Reflect Bolts',
                'Ch 3: Defeat Boss Kala & Escape Gate'
              ],
      rules: [
        { id: 'bp_1', condition: 'shard_collect', action: 'score_100', enabled: true },
        { id: 'bp_2', condition: 'enemy_defeated', action: 'heal_10', enabled: true }
      ],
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
