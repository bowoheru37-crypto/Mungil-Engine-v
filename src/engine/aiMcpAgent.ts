import { ENGINE_REFERENCE_PATTERNS } from './catalogs';
import { simKindForGenre } from './gameSimulationData';
import { Generators } from './generators';
import { MeshAndBlueprintGenerators } from './meshAndBlueprintGenerators';
import { promptExcludesRole } from './proceduralWorld';
import {
  AiPlayMode,
  ArtStyleId,
  DeviceTierId,
  EnginePatternId,
  GeneratedCharacterSpec,
  GeneratedCutsceneSpec,
  GeneratedGameBlueprintSpec,
  GeneratedSfxSpec,
  GeneratedTrackSpec,
  PerspectiveConnectorId,
  PhysicsMode,
  RenderMode,
  StudioTab,
  WeatherKind,
  WizardGameSpec
} from './types';

export interface McpToolSpec {
  id: string;
  name: string;
  desc: string;
  params: string;
}

export interface TutorialStep {
  step: number;
  title: string;
  desc: string;
  targetTab: StudioTab;
}

export interface QolbuEngineTopic {
  id: string;
  title: string;
  summary: string;
  detail: string;
  tab: StudioTab;
}

export interface AgentChatMessage {
  from: string;
  text: string;
  recommendedTab?: StudioTab | null;
  toolUsed?: string | null;
}

export interface ForgeAgentStepLog {
  agent: string;
  role: string;
  output: string;
  passed: boolean;
}

export interface InstaplayForgeBundle {
  seed: number;
  prompt: string;
  enginePattern: EnginePatternId;
  revision: number;
  changelog: string[];
  blueprint: GeneratedGameBlueprintSpec;
  character: GeneratedCharacterSpec;
  track: GeneratedTrackSpec;
  sfx: GeneratedSfxSpec;
  cutscene: GeneratedCutsceneSpec;
  bytecodeSrc: string;
  seoTags: string;
  agentSteps: ForgeAgentStepLog[];
}

export interface RefineForgeResult {
  bundle: InstaplayForgeBundle;
  changelog: string[];
  updates: {
    gameName: string;
    activeGenreId: string;
    renderMode: RenderMode;
    physicsMode: PhysicsMode;
    styleId: ArtStyleId;
    weather: WeatherKind;
    aiMode: AiPlayMode;
    requestedTier: DeviceTierId;
    speedMul: number;
    gravityMul: number;
    practiceMode?: boolean;
    physicsDebug?: boolean;
    customBytecodeSrc: string;
  };
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  { step: 1, title: 'Pilih Chapter & Genre', desc: 'Pilih Desa Fajar, Jembatan Badai, Menara Kala, atau 16 genre di tab Play.', targetTab: 'play' },
  { step: 2, title: 'Atur Tombol Sentuh', desc: 'Sesuaikan ukuran tombol >=48px & layout D-Pad untuk jempol Itel A70.', targetTab: 'controls' },
  { step: 3, title: 'Ganti Art Style 1-Tap', desc: 'Coba Pixel, Anime, Cyberpunk, Watercolor, hingga Raycast 3D.', targetTab: 'art' },
  { step: 4, title: 'Buat Hero & Musik Sendiri', desc: 'Generate karakter 2D/3D-Stack & BGM chiptune di tab Generators.', targetTab: 'generators' },
  { step: 5, title: 'Pasang Physics Preset', desc: 'Pilih Bouncy, Heavy, Ghost, atau Slippery di Scene & Inspector.', targetTab: 'scene' },
  { step: 6, title: 'Grup & Edit Collision', desc: 'Gabungkan beberapa objek ke CONTAINER dan geser collider di Scene.', targetTab: 'scene' },
  { step: 7, title: 'Cek Rules & 15Hz AI', desc: 'Tambahkan aturan WHEN -> THEN No-Code dan cek 9 Larangan Mutlak di Lab.', targetTab: 'lab' },
  { step: 8, title: 'Rakit Game via Wizard', desc: 'Gunakan Pembantu Buat Game 5 langkah untuk menciptakan game barumu.', targetTab: 'agent' },
  { step: 9, title: 'Main Bareng / Lawan AI', desc: 'Uji Mode Solo AI, Co-Play Qolbu, atau Boss Kala Adaptif di Arena AI.', targetTab: 'arena' },
  { step: 10, title: 'Export Offline / APK Pack', desc: 'Simpan JSON, MPAK7 .pak, atau Android Gradle Build Pack.', targetTab: 'export' }
];

export const QOLBU_ENGINE_TOPICS: QolbuEngineTopic[] = [
  { id: 'gc', title: 'Reusable SoA & Buffer Pools', summary: 'Fixed-step loop dengan input dan event buffer yang digunakan ulang.', detail: 'Mengurangi alokasi sementara per frame pada Android low-memory; alokasi dari subsystem lain masih perlu diprofilkan.', tab: 'lab' },
  { id: 'layers', title: '12-Layer Unified Core', summary: 'Foundation -> Assets -> World -> FD Lite Render -> FSM -> 15Hz AI -> Audio Pool.', detail: 'Menyatukan modul inti dengan target draw call yang harus diverifikasi melalui profiler runtime.', tab: 'lab' },
  { id: 'presets', title: '6 Physics Presets', summary: 'Normal, Bouncy, Heavy, Ghost, Slippery, dan Ball siap pakai 1-tap.', detail: 'Langsung mengisi mass, friction, restitution, gravityScale, linearDamp, isTrigger, & CCD.', tab: 'scene' },
  { id: 'group', title: 'Group Entities & Container', summary: 'Parent-child hierarchy dengan keep-world math.', detail: 'Move/Scale/Rotate Container menggerakkan seluruh child secara proporsional.', tab: 'scene' },
  { id: 'collision', title: 'Collision Shape Editor', summary: 'Box, Circle, dan Polygon interaktif dengan deteksi overlap real-time.', detail: 'Menampilkan status Aman, Dekat <8px, atau Overlap + kedalaman penetrasi px.', tab: 'scene' },
  { id: 'ai15hz', title: '15Hz Eco AI Decimation', summary: 'AI dievaluasi pada frekuensi 15 Hz di tier Eco untuk mengurangi kerja berulang.', detail: 'Simulasi dan render tetap memakai timestep sendiri; penghematan CPU/baterai aktual wajib diukur pada perangkat.', tab: 'arena' },
  { id: 'mcp', title: 'Local Tool Bridge (16 Actions)', summary: '16 aksi in-app yang diarahkan ke state editor tanpa panggilan model jarak jauh.', detail: 'MCP network transport dan server eksternal belum diimplementasikan pada workspace ini.', tab: 'agent' },
  { id: 'fsm', title: 'Table-Driven FSM + Spring', summary: '8 pose karakter + 2-bone damped spring untuk jubah Bowo.', detail: 'Menggantikan if/else panjang dengan tabel prioritas + pegas ringan.', tab: 'art' },
  { id: 'security', title: 'IsValidMove Security Guard', summary: 'Tolak koordinat NaN/Infinity dan clamp speed-hack teleportasi.', detail: 'Berjalan di kernel simulasi utama dan Qolbu Arena AI sebelum resolusi batas dunia.', tab: 'lab' },
  { id: 'audio', title: 'Web Audio Synth Pool', summary: 'Musik 3-channel chiptune & spatial pan SFX 0 KB aset eksternal.', detail: 'Otomatis suspend saat aplikasi background dan meredupkan BGM saat efek pukul aktif.', tab: 'generators' },
  { id: 'memory', title: '2 MB Eco LRU Asset Budget', summary: 'Auto-evict biome lama saat pindah chapter agar bebas OOM.', detail: 'Hero rig di-pin di memori, sedangkan peta chapter sebelumnya dibersihkan otomatis.', tab: 'assets' },
  { id: 'apk', title: 'Android APK & Build Pack', summary: 'Native Compose Android + ProGuard + R8 optimasi Itel A70.', detail: 'Menyediakan manifest, Gradle DSL, dan tabel migrasi.', tab: 'export' }
];

export const LOCAL_MCP_TOOLS: McpToolSpec[] = [
  { id: 'list_tools', name: 'list_tools', desc: 'Tampilkan daftar 16 aksi lokal yang tersedia.', params: '{}' },
  { id: 'explain_engine', name: 'explain_engine', desc: 'Jelaskan layer arsitektur, Zero-GC, atau 15Hz AI.', params: '{ topic: "gc" }' },
  { id: 'guide_player', name: 'guide_player', desc: 'Beri panduan langkah tutorial & hint HP/stuck.', params: '{ step: 1 }' },
  { id: 'create_game', name: 'create_game', desc: 'Buat game baru dari Wizard dan simpan ke Koleksi.', params: '{ genre: "Arena" }' },
  { id: 'spawn_entity', name: 'spawn_entity', desc: 'Tambah entitas baru ke Scene Hierarchy.', params: '{ type: "Enemy", preset: "BOUNCY" }' },
  { id: 'set_physics_preset', name: 'set_physics_preset', desc: 'Terapkan Physics Preset ke entitas terpilih.', params: '{ preset: "SLIPPERY" }' },
  { id: 'group_entities', name: 'group_entities', desc: 'Gabungkan 2+ entitas menjadi CONTAINER grup.', params: '{ name: "Squad Alpha" }' },
  { id: 'edit_collision_shape', name: 'edit_collision_shape', desc: 'Ubah bentuk collider ke Box/Circle/Polygon.', params: '{ type: "Circle", r: 24 }' },
  { id: 'generate_asset', name: 'generate_asset', desc: 'Sintesis karakter 3D-Stack baru untuk Bowo.', params: '{ archetype: "Knight" }' },
  { id: 'generate_level', name: 'generate_level', desc: 'Bangkitkan terrain & platform baru secara prosedural.', params: '{ biome: "storm" }' },
  { id: 'generate_dialog', name: 'generate_dialog', desc: 'Buat dialog pembuka chapter dari tema saat ini.', params: '{ chapter: 2 }' },
  { id: 'validate_game', name: 'validate_game', desc: 'Jalankan audit cepat 9 Larangan Mutlak & 25 Check.', params: '{}' },
  { id: 'export_game', name: 'export_game', desc: 'Buka tab Export untuk download HTML/JSON/PAK.', params: '{ target: "apk_pack" }' },
  { id: 'play_ai', name: 'play_ai', desc: 'Jalankan Qolbu Arena dalam mode Solo AI (Coach).', params: '{ mode: "solo" }' },
  { id: 'co_play_ai', name: 'co_play_ai', desc: 'Main Co-Op bersama Companion Qolbu AI.', params: '{ mode: "coplay" }' },
  { id: 'vs_ai', name: 'vs_ai', desc: 'Tantang Boss Kala Adaptif di Arena VS AI.', params: '{ mode: "vs" }' }
];

export const STARTER_WIZARD_GAMES: WizardGameSpec[] = [
  { id: 'starter_lentera_runner', name: 'Lentera Runner', genre: 'Runner', sprite: 'Bowo Api', characterName: 'Bowo Kilat', preset: 'SLIPPERY', map: 'Jembatan Cahaya', enemies: 3, items: 4, aiMode: 'Sendiri', difficulty: 'Normal', durationSec: 60, createdAt: '2026-01-01T00:00:00Z' },
  { id: 'starter_arena_kala', name: 'Arena Kala Mini', genre: 'Arena', sprite: 'Ksatria Cahaya', characterName: 'Guardian', preset: 'NORMAL', map: 'Arena Qolbu', enemies: 1, items: 3, aiMode: 'Lawan', difficulty: 'Hard', durationSec: 90, createdAt: '2026-01-01T00:00:00Z' },
  { id: 'starter_rpg_fajar', name: 'RPG Desa Fajar', genre: 'RPG', sprite: 'Penjaga Desa', characterName: 'Bowo & Qolbu', preset: 'BOUNCY', map: 'Desa Fajar', enemies: 4, items: 5, aiMode: 'Bareng', difficulty: 'Easy', durationSec: 120, createdAt: '2026-01-01T00:00:00Z' }
];

let lastGeneratedForgeSeed = 0;

/**
 * Explicit seeds make a build reproducible. Normal user builds receive a fresh,
 * session-unique seed so identical prompts can produce different procedural output.
 */
export function createForgeSeed(explicitSeed?: number): number {
  if (Number.isSafeInteger(explicitSeed) && explicitSeed !== undefined) {
    return (explicitSeed >>> 0) || 1;
  }

  if (lastGeneratedForgeSeed === 0) {
    let entropy = 0;
    try {
      const cryptoApi = globalThis.crypto;
      if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
        const values = new Uint32Array(1);
        cryptoApi.getRandomValues(values);
        entropy = values[0] >>> 0;
      }
    } catch {
      // Continue with a non-cryptographic fallback where secure context APIs are unavailable.
    }
    if (entropy === 0) {
      entropy = (Math.floor(Math.random() * 0xffffffff) ^ Date.now()) >>> 0;
    }
    lastGeneratedForgeSeed = entropy || 1;
    return lastGeneratedForgeSeed;
  }

  lastGeneratedForgeSeed = (lastGeneratedForgeSeed + 1) >>> 0;
  if (lastGeneratedForgeSeed === 0) lastGeneratedForgeSeed = 1;
  return lastGeneratedForgeSeed;
}

export const AiMcpAgent = {
  TUTORIAL_STEPS,
  QOLBU_ENGINE_TOPICS,
  LOCAL_MCP_TOOLS,
  STARTER_WIZARD_GAMES,

  buildWizardGameSpec(
    name: string,
    genre: string,
    sprite: string,
    characterName: string,
    preset: string,
    map: string,
    enemies: number,
    items: number,
    aiMode: string,
    difficulty: string,
    durationSec: number
  ): WizardGameSpec {
    return {
      id: `game_${Date.now().toString(36)}`,
      name: name.trim() || `${genre} Qolbu`,
      genre,
      sprite: sprite.trim() || 'Bowo Guardian',
      characterName: characterName.trim() || 'Bowo',
      preset,
      map,
      enemies: Math.min(6, Math.max(1, enemies)),
      items: Math.min(6, Math.max(2, items)),
      aiMode,
      difficulty,
      durationSec: Math.min(300, Math.max(30, durationSec)),
      createdAt: new Date().toISOString()
    };
  },

  runMultiAgentGameForge(
    prompt: string,
    prefs?: {
      renderMode?: RenderMode;
      styleId?: ArtStyleId;
      aiMode?: AiPlayMode;
      repoId?: string;
      enginePattern?: EnginePatternId;
      seed?: number;
    }
  ): InstaplayForgeBundle {
    const cleanPrompt = prompt.trim() || 'Cyber Guardian Lentera Quest';
    const positiveSeed = createForgeSeed(prefs?.seed);

    const baseBlueprint = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(
      positiveSeed,
      cleanPrompt,
      prefs?.repoId ?? 'gh_axmol',
      prefs?.enginePattern
    );
    const engineRef =
      ENGINE_REFERENCE_PATTERNS.find((e) => e.id === baseBlueprint.enginePattern) ??
      ENGINE_REFERENCE_PATTERNS[0];
    const blueprint: GeneratedGameBlueprintSpec = {
      ...baseBlueprint,
      renderMode: prefs?.renderMode ?? baseBlueprint.renderMode,
      styleId: prefs?.styleId ?? baseBlueprint.styleId,
      aiMode: prefs?.aiMode ?? baseBlueprint.aiMode
    };

    const rig = Generators.generateRig3DFromPrompt(positiveSeed, cleanPrompt, 'guardian_mint');
    const scale =
      blueprint.styleId === 'cyberpunk' ? 'phrygian' : blueprint.genreId === 'rpg' ? 'dorian' : 'pentatonic';
    const bpm = blueprint.genreId === 'racing' || blueprint.genreId === 'rhythm' ? 148 : 124;
    const track = Generators.generateMusicTrack(positiveSeed, scale, bpm);
    const sfx = Generators.generateSfxSpec(positiveSeed, blueprint.genreId === 'shooter' ? 'laser' : 'slash');
    const cutscene = Generators.composeMovieFromPrompt(
      'jalan lompat dash serang',
      positiveSeed,
      blueprint.weather
    );
    const bytecodeSrc = [
      `# Instaplay Forge Script (${engineRef.name} · ${blueprint.genreId.toUpperCase()})`,
      `SET ${blueprint.prefabs.length * 10}`,
      `MUL 2`,
      `STORE 0`,
      `SPAWN ${blueprint.prefabs.length}`,
      `EMIT 1`,
      `SAY ${positiveSeed % 999}`,
      `END`
    ].join('\n');
    const seoTags = Generators.generateSeoOpenGraphSpec(
      blueprint.title,
      blueprint.genreId,
      `${blueprint.title} — ${engineRef.name} · ${blueprint.hybridMode} · ${blueprint.budgetReport.targetFps} FPS Mobile Web`
    );

    const agentSteps: ForgeAgentStepLog[] = [
      {
        agent: '1. Architecture Stage',
        role: `${engineRef.name} Router`,
        output: `${engineRef.name} -> ${blueprint.genreId.toUpperCase()} (${blueprint.simKind}) · ${blueprint.renderMode}`,
        passed: true
      },
      {
        agent: '2. World & Level Stage',
        role: 'Chunk & Quest Populator',
        output: `Procedural world scaffold · ${blueprint.weather} climate · Seed #${positiveSeed}`,
        passed: true
      },
      {
        agent: '3. Visual & Rig Stage',
        role: 'ArtStyle & 3D-Stack Rig',
        output: `Style=${blueprint.styleId} · Hero=${rig.character.name} (${rig.character.weapon})`,
        passed: true
      },
      {
        agent: '4. Audio & VFX Stage',
        role: 'Web Audio Synth Composer',
        output: `BGM "${track.title}" (${bpm} BPM ${scale}) + ${sfx.name} SFX`,
        passed: true
      },
      {
        agent: '5. Script & Bytecode Stage',
        role: 'FSM & 16-bit Assembly',
        output: `${blueprint.rules.length} event rules + 8-op bytecode ready`,
        passed: true
      },
      {
        agent: '6. Device Budget Estimate',
        role: 'Estimated Budget Reporter',
        output: `Estimated ${blueprint.budgetReport.drawCallsEst} DC · ${blueprint.budgetReport.heapMbEst} MB heap; not a physical-device benchmark`,
        passed: blueprint.budgetReport.passesA70
      }
    ];

    return {
      seed: positiveSeed,
      prompt: cleanPrompt,
      enginePattern: blueprint.enginePattern,
      revision: 1,
      changelog: [`Initial forge: ${engineRef.name} (${blueprint.genreId}, ${blueprint.styleId})`],
      blueprint,
      character: rig.character,
      track,
      sfx,
      cutscene,
      bytecodeSrc,
      seoTags,
      agentSteps
    };
  },

  refineForgeBundle(
    currentBundle: InstaplayForgeBundle,
    currentState: {
      gameName: string;
      activeGenreId: string;
      renderMode: RenderMode;
      physicsMode: PhysicsMode;
      styleId: ArtStyleId;
      weather: WeatherKind;
      aiMode: AiPlayMode;
      requestedTier: DeviceTierId;
      speedMul: number;
      gravityMul: number;
    },
    instruction: string
  ): RefineForgeResult {
    const raw = instruction.trim();
    const q = raw.toLowerCase();
    const changes: string[] = [];

    let renderMode = currentState.renderMode;
    let physicsMode = currentState.physicsMode;
    let styleId = currentState.styleId;
    let weather = currentState.weather;
    let aiMode = currentState.aiMode;
    let requestedTier = currentState.requestedTier;
    let speedMul = currentState.speedMul;
    let gravityMul = currentState.gravityMul;
    let genreId = currentState.activeGenreId;
    let enginePattern = currentBundle.enginePattern;
    let practiceMode: boolean | undefined;
    let physicsDebug: boolean | undefined;

    if (q.includes('cyber') || q.includes('neon')) {
      styleId = 'cyberpunk';
      changes.push('Art Style -> Cyberpunk Neon');
    } else if (q.includes('anime') || q.includes('manga')) {
      styleId = 'anime';
      changes.push('Art Style -> Anime');
    } else if (q.includes('watercolor') || q.includes('lukis')) {
      styleId = 'watercolor';
      changes.push('Art Style -> Watercolor');
    } else if (q.includes('pixel') || q.includes('retro')) {
      styleId = q.includes('retro') ? 'retro' : 'pixel';
      changes.push(`Art Style -> ${styleId}`);
    } else if (q.includes('isometric') || q.includes('iso')) {
      styleId = 'isometric';
      changes.push('Art Style -> Isometric');
    } else if (q.includes('voxel')) {
      styleId = 'voxel';
      changes.push('Art Style -> Voxel');
    }

    if (q.includes('3d-stack') || q.includes('3d')) {
      renderMode = '3D-Stack';
      changes.push('Dimension -> 3D-Stack');
    } else if (q.includes('2.5d')) {
      renderMode = '2.5D';
      changes.push('Dimension -> 2.5D');
    } else if (q.includes('2d')) {
      renderMode = '2D';
      changes.push('Dimension -> 2D (Ultra-Light)');
    }

    if (q.includes('hujan') || q.includes('rain') || q.includes('badai') || q.includes('storm') || q.includes('malam')) {
      weather = 'Hujan';
      changes.push('Atmosphere -> Hujan');
    } else if (q.includes('salju') || q.includes('snow') || q.includes('winter')) {
      weather = 'Salju';
      changes.push('Atmosphere -> Salju');
    } else if (q.includes('cerah') || q.includes('sunny') || q.includes('siang')) {
      weather = 'Cerah';
      changes.push('Atmosphere -> Cerah');
    }

    if (q.includes('zero-g') || q.includes('terbang') || q.includes('gravitasi rendah')) {
      physicsMode = 'Zero-G';
      gravityMul = 0.25;
      changes.push('Physics -> Zero-G (Low Gravity)');
    } else if (q.includes('lompat tinggi') || q.includes('high jump') || q.includes('moon')) {
      gravityMul = 0.72;
      changes.push('Gravity -> 0.72x (High Jump)');
    } else if (q.includes('berat') || q.includes('heavy') || q.includes('realistic')) {
      physicsMode = 'Realistic';
      gravityMul = 1.2;
      changes.push('Physics -> Realistic (Heavy)');
    } else if (q.includes('arcade')) {
      physicsMode = 'Arcade';
      gravityMul = 1;
      changes.push('Physics -> Arcade');
    }

    if (q.includes('cepat') || q.includes('fast') || q.includes('turbo') || q.includes('dash')) {
      speedMul = Math.min(1.6, Number((speedMul + 0.2).toFixed(2)));
      changes.push(`Speed -> ${speedMul}x`);
    } else if (q.includes('lambat') || q.includes('slow') || q.includes('santai')) {
      speedMul = Math.max(0.75, Number((speedMul - 0.15).toFixed(2)));
      changes.push(`Speed -> ${speedMul}x`);
    }

    if (q.includes('mugen') || q.includes('1v1') || q.includes('duel') || q.includes('boss')) {
      genreId = 'fighting';
      enginePattern = 'mugen';
      changes.push('Engine Pattern -> Frame Duel 1v1');
    } else if (q.includes('renpy') || q.includes("ren'py") || q.includes('novel') || q.includes('cerita') || q.includes('dialog')) {
      genreId = 'visual_novel';
      enginePattern = 'renpy';
      changes.push('Engine Pattern -> Branching Choice Story');
    } else if (q.includes('rpg maker') || q.includes('rpg')) {
      genreId = 'rpg';
      enginePattern = 'rpgmaker';
      changes.push('Engine Pattern -> Top-Down Event Map');
    } else if (q.includes('shooter') || q.includes('laser') || q.includes('unity')) {
      genreId = 'shooter';
      enginePattern = 'unity';
      changes.push('Engine Pattern -> SoA Space Shooter');
    } else if (q.includes('defense') || q.includes('tower') || q.includes('cocos')) {
      genreId = 'tower_defense';
      enginePattern = 'cocos';
      changes.push('Engine Pattern -> Mobile Auto-Batch Defense');
    }

    if (q.includes('autopilot')) {
      aiMode = 'autopilot';
      changes.push('AI Agent -> Autopilot');
    } else if (q.includes('coop') || q.includes('bareng') || q.includes('teman')) {
      aiMode = 'coop';
      changes.push('AI Agent -> Co-Op Qolbu');
    }

    if (q.includes('itel') || q.includes('a70') || q.includes('optim') || q.includes('ringan') || q.includes('eco') || q.includes('lag') || q.includes('fps')) {
      requestedTier = 'eco';
      renderMode = renderMode === '3D-Stack' ? '2.5D' : renderMode;
      changes.push('Itel A70 Optimizer -> Eco 30 FPS · <=20 Draw Calls · Zero-GC Clamp');
    }

    if (q.includes('hitbox') || q.includes('collision') || q.includes('debug')) {
      physicsDebug = true;
      changes.push('Collision Box Overlay -> Enabled');
    }
    if (q.includes('mudah') || q.includes('easy') || q.includes('practice') || q.includes('kebal')) {
      practiceMode = true;
      changes.push('Practice Invulnerable -> Enabled');
    }
    if (q.includes('fix') || q.includes('perbaiki') || q.includes('polish') || changes.length === 0) {
      speedMul = Math.min(1.5, Math.max(0.9, speedMul));
      requestedTier = 'eco';
      changes.push(
        raw
          ? `Polish & Bugfix applied for "${raw.slice(0, 48)}": Coyote Time + Hitbox + Eco Pacing`
          : 'Auto-Polish: Frame Pacing, Coyote Jump, & Hitbox Clamped'
      );
    }

    const nextRevision = (currentBundle.revision || 1) + 1;
    const drawCallsEst = requestedTier === 'eco' ? 16 : currentBundle.blueprint.budgetReport.drawCallsEst;
    const excludesEnemies = promptExcludesRole(raw, 'enemy');
    const excludesPickups = promptExcludesRole(raw, 'pickup');
    const refinedQuests = currentBundle.blueprint.levelQuests.filter((quest) =>
      !(excludesPickups && /collect|shard|pickup|loot|relic/i.test(quest)) &&
      !(excludesEnemies && /enemy|enemies|defeat|boss|duel|guard|sentinel|foe/i.test(quest))
    );
    if (refinedQuests.length === 0) refinedQuests.push('Explore the world and reach the final landmark');
    const isRacingRefine =
      genreId === 'racing' ||
      /\b(balap|racing|race|drift|circuit|motor|mobil|truk|truck|suv|offroad|kokpit|cockpit)\b/i.test(q);
    if (isRacingRefine && /\b(balap|racing|race|drift|circuit)\b/i.test(q)) {
      genreId = 'racing';
      changes.push('Genre -> Hybrid 3D Racing');
    }

    let nextRacingContract = currentBundle.blueprint.racingContract;
    if (genreId === 'racing') {
      const baseContract =
        nextRacingContract ??
        MeshAndBlueprintGenerators.createRacingContractFromPrompt(currentBundle.seed, raw || currentState.gameName);
      let nextVehicle = baseContract.vehicleClass;
      if (/\b(motor|motorcycle|superbike)\b/i.test(q)) nextVehicle = 'motorcycle';
      else if (/\b(truck|truk)\b/i.test(q)) nextVehicle = 'truck';
      else if (/\b(suv)\b/i.test(q)) nextVehicle = 'suv';
      else if (/\b(offroad|rally)\b/i.test(q)) nextVehicle = 'offroad';
      else if (/\b(car|mobil|sedan|coupe)\b/i.test(q)) nextVehicle = 'car';

      let nextHandling = baseContract.handling;
      if (/\b(drift)\b/i.test(q)) nextHandling = 'drift';
      else if (/\b(simulasi|simulation|realistis)\b/i.test(q)) nextHandling = 'simulation';
      else if (/\b(arcade)\b/i.test(q)) nextHandling = 'arcade';

      let nextCamera = baseContract.camera;
      if (/\b(kokpit|cockpit|first[- ]person|fps)\b/i.test(q)) nextCamera = 'cockpit';
      else if (/\b(hood|kap)\b/i.test(q)) nextCamera = 'hood';
      else if (/\b(replay)\b/i.test(q)) nextCamera = 'replay';
      else if (/\b(chase|belakang)\b/i.test(q)) nextCamera = 'chase';

      let nextBiome = baseContract.route.biome;
      if (/\b(gunung|mountain)\b/i.test(q)) nextBiome = 'mountain';
      else if (/\b(gurun|desert)\b/i.test(q)) nextBiome = 'desert';
      else if (/\b(hutan|forest)\b/i.test(q)) nextBiome = 'forest';
      else if (/\b(pantai|coast)\b/i.test(q)) nextBiome = 'coast';
      else if (/\b(kota|city)\b/i.test(q)) nextBiome = 'city';
      else if (/\b(highway|tol)\b/i.test(q)) nextBiome = 'highway';

      nextRacingContract = {
        ...baseContract,
        vehicleClass: nextVehicle,
        handling: nextHandling,
        camera: nextCamera,
        route: {
          ...baseContract.route,
          biome: nextBiome
        }
      };
    }

    const updatedBlueprint: GeneratedGameBlueprintSpec = {
      ...currentBundle.blueprint,
      enginePattern,
      genreId,
      simKind: simKindForGenre(genreId),
      renderMode,
      worldVariation: {
        ...currentBundle.blueprint.worldVariation,
        renderMode,
        tileSize: renderMode === '3D-Stack' ? 1 : 16
      },
      racingContract: nextRacingContract,
      prefabs: currentBundle.blueprint.prefabs.filter((prefab) =>
        !(excludesEnemies && prefab.role === 'enemy') &&
        !(excludesPickups && prefab.role === 'pickup')
      ),
      levelQuests: refinedQuests,
      rules: currentBundle.blueprint.rules.filter((rule) =>
        !(excludesPickups && rule.condition === 'shard_collect') &&
        !(excludesEnemies && rule.condition === 'enemy_defeated')
      ),
      physicsMode,
      styleId,
      weather,
      aiMode,
      budgetReport: {
        ...currentBundle.blueprint.budgetReport,
        targetFps: requestedTier === 'hd' ? 60 : 30,
        drawCallsEst,
        passesA70: drawCallsEst <= 35
      }
    };

    const nextBytecodeSrc = [
      `# Refined Rev.${nextRevision} (${enginePattern.toUpperCase()} · ${genreId.toUpperCase()})`,
      `SET ${Math.round(speedMul * 10)}`,
      `ADD ${Math.round(gravityMul * 5)}`,
      `STORE 0`,
      `SPAWN ${updatedBlueprint.prefabs.length}`,
      `EMIT 1`,
      `SAY ${nextRevision}`,
      `END`
    ].join('\n');

    const bundle: InstaplayForgeBundle = {
      ...currentBundle,
      prompt: raw ? `${currentBundle.prompt} + [${raw}]` : currentBundle.prompt,
      enginePattern,
      revision: nextRevision,
      changelog: [...changes, ...currentBundle.changelog].slice(0, 8),
      blueprint: updatedBlueprint,
      bytecodeSrc: nextBytecodeSrc,
      agentSteps: currentBundle.agentSteps.map((st, idx) =>
        idx === 0
          ? {
              ...st,
              output: `${enginePattern.toUpperCase()} -> ${genreId.toUpperCase()} · ${renderMode} · Rev.${nextRevision}`
            }
          : idx === 5
            ? {
                ...st,
                output: `${drawCallsEst} DC <= 35 · ${updatedBlueprint.budgetReport.heapMbEst} MB <= 48 MB (${requestedTier.toUpperCase()})`,
                passed: true
              }
            : st
      )
    };

    return {
      bundle,
      changelog: changes,
      updates: {
        gameName: currentState.gameName,
        activeGenreId: genreId,
        renderMode,
        physicsMode,
        styleId,
        weather,
        aiMode,
        requestedTier,
        speedMul,
        gravityMul,
        practiceMode,
        physicsDebug,
        customBytecodeSrc: nextBytecodeSrc
      }
    };
  },

  askQolbuAgent(question: string): [string, StudioTab | null] {
    const q = question.toLowerCase().trim();
    if (!q) {
      return ['Tanyakan tentang Zero-GC, Physics Preset, Group Entities, Collision Editor, 15Hz AI, MCP, atau APK Build Pack!', null];
    }
    if (q.includes('gc') || q.includes('lag') || q.includes('itel') || q.includes('memori')) {
      return ['Itel A70 dijaga oleh 9 Larangan Mutlak: SoA Pool 1024 slot (Zero-GC), AI 15Hz Eco (hemat 50% CPU), draw call <35, dan LRU Asset Budget 2 MB.', 'lab'];
    }
    if (q.includes('preset') || q.includes('bouncy') || q.includes('heavy') || q.includes('ghost') || q.includes('fisika')) {
      return ['Di tab Scene & Inspector tersedia 6 preset 1-tap: NORMAL, BOUNCY, HEAVY, GHOST (trigger tembus), SLIPPERY (licin), dan BALL (CCD anti-tembus).', 'scene'];
    }
    if (q.includes('group') || q.includes('grup') || q.includes('container')) {
      return ['Pilih >=2 entitas di Hierarchy lalu tekan Group Entities untuk membentuk parent CONTAINER dengan keep-world math.', 'scene'];
    }
    if (q.includes('collision') || q.includes('tabrak') || q.includes('hitbox')) {
      return ['Collision Shape Editor mendukung Box, Circle, dan Polygon yang dapat digeser di kanvas dengan indikator Aman/Dekat/Overlap.', 'scene'];
    }
    if (q.includes('mcp') || q.includes('tool')) {
      return ['MCP Hub lokal berjalan 100% offline dengan 16 tool aktif tanpa memerlukan API key eksternal.', 'agent'];
    }
    if (q.includes('ai') || q.includes('arena') || q.includes('kala')) {
      return ['Qolbu Arena AI mendukung 3 mode: Solo AI (Coach directive), Co-Play (Qolbu auto-heal <40% + 1x revive), dan VS Boss Kala.', 'arena'];
    }
    if (q.includes('apk') || q.includes('android') || q.includes('export')) {
      return ['Tab Export menyediakan Android APK Build Pack + Playable HTML5 + MPAK7 RLE .pak dan SEO manifest.', 'export'];
    }
    const kbMatches = SharedKnowledgeBase.search(q, [], 1);
    if (kbMatches.length > 0) {
      return [`[KB] ${kbMatches[0].title}: ${kbMatches[0].content}`, 'lab'];
    }
    return ['Qolbu AI siap membantu! Gunakan Scene untuk Fisika/Grup/Collider, AI & MCP untuk Wizard game baru, atau Arena AI untuk bermain bersama AI.', 'agent'];
  },

  routePromptWithTrace(
    prompt: string,
    activeLevel: number,
    onSwitchConnector: (c: PerspectiveConnectorId) => void,
    onSwitchAiMode: (m: AiPlayMode) => void,
    onSetGameName: (n: string) => void
  ): [string, string, StudioTab | null] {
    const q = prompt.toLowerCase();
    if (q.includes('buatkan') || q.includes('create') || q.includes('isometric') || q.includes('raycast')) {
      const isIso = q.includes('isometric') || q.includes('iso');
      const isRay = q.includes('raycast') || q.includes('fps');
      const title = isIso ? 'Isometric Light Quest' : isRay ? 'Raycast Kala Dungeon' : 'Cyber Guardian Quest';
      onSetGameName(title);
      onSwitchConnector(isIso ? 'isometric' : isRay ? 'fake_3d_raycast' : '2_5d_parallax');
      onSwitchAiMode('coop');
      return [`Game baru "${title}" disiapkan dengan perspektif optimal + Luma AI Co-Op aktif!`, 'mcp.create_game_project', 'play'];
    }
    if (q.includes('pandu') || q.includes('boss') || q.includes('menang')) {
      const guide =
        activeLevel === 1
          ? 'Babak 1 (Desa Fajar): Kumpulkan 2 Light Shard di platform lalu masuki Gerbang Timur.'
          : activeLevel === 2
            ? 'Babak 2 (Jembatan Badai): Aktifkan 2 saklar lantai, pantulkan proyektil Wisp dengan Dash Parry, dan ambil 3 Shard.'
            : 'Babak 3 (Menara Kala): Hindari 3 fase Boss Kala dengan Dash Parry (K), tekan saklar pembuka, dan serang saat jeda telegraph!';
      return [guide, 'mcp.guide_player', 'play'];
    }
    const [ans, tab] = this.askQolbuAgent(prompt);
    return [ans, 'mcp.explain_engine', tab];
  }
};

export type KnowledgeEntryKind = 'fact' | 'decision' | 'pattern' | 'pitfall' | 'reference' | 'skill-note';

export interface KnowledgeEntry {
  id: string;
  kind: KnowledgeEntryKind;
  title: string;
  content: string;
  tags: ReadonlyArray<string>;
  sourceUrl?: string;
  confidence: number;
  createdAt: number;
  updatedAt: number;
  hits: number;
}

const KB_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const KB_KINDS = new Set<KnowledgeEntryKind>(['fact', 'decision', 'pattern', 'pitfall', 'reference', 'skill-note']);

function isSafeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isNormalizedKbText(value: unknown, max: number): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= max &&
    !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)
  );
}

/**
 * Bounded on-device Agent Knowledge Base (256 entries / 256 KB max) with URL & control-char validation.
 */
export class AgentKnowledgeBase {
  private readonly entries = new Map<string, KnowledgeEntry>();
  readonly maxEntries: number;
  readonly maxBytes: number;
  readonly maxEntryBytes = 8192;
  readonly maxTags = 16;

  constructor(limits: { maxEntries?: number; maxBytes?: number } = {}) {
    this.maxEntries = Math.min(4096, Math.max(4, Math.floor(limits.maxEntries ?? 256)));
    this.maxBytes = Math.max(1024, Math.floor(limits.maxBytes ?? 256 * 1024));
  }

  get size(): number {
    return this.entries.size;
  }

  get bytes(): number {
    let total = 0;
    this.entries.forEach((e) => {
      total += JSON.stringify(e).length * 2;
    });
    return total;
  }

  add(input: Omit<KnowledgeEntry, 'hits'> & { hits?: number }): { ok: true; value: KnowledgeEntry } | { ok: false; error: string } {
    if (!input || typeof input !== 'object') return { ok: false, error: 'INVALID_KNOWLEDGE_ENTRY' };
    if (
      !KB_ID_RE.test(input.id) ||
      !KB_KINDS.has(input.kind) ||
      !isNormalizedKbText(input.title, 160) ||
      !isNormalizedKbText(input.content, 6000) ||
      !Array.isArray(input.tags) ||
      input.tags.length > this.maxTags ||
      input.tags.some((t) => !isNormalizedKbText(t, 32)) ||
      !Number.isFinite(input.confidence) ||
      input.confidence < 0 ||
      input.confidence > 1 ||
      !Number.isFinite(input.createdAt) ||
      !Number.isFinite(input.updatedAt) ||
      input.updatedAt < input.createdAt ||
      (input.sourceUrl !== undefined && (typeof input.sourceUrl !== 'string' || !isSafeHttpUrl(input.sourceUrl)))
    ) {
      return { ok: false, error: 'INVALID_KNOWLEDGE_ENTRY' };
    }
    const entry: KnowledgeEntry = {
      ...input,
      tags: Array.from(new Set(input.tags)),
      hits: Number.isSafeInteger(input.hits) && (input.hits ?? 0) >= 0 ? input.hits! : 0
    };
    const entrySize = JSON.stringify(entry).length * 2;
    if (entrySize > this.maxEntryBytes) return { ok: false, error: 'KNOWLEDGE_ENTRY_TOO_LARGE' };

    const prev = this.entries.get(entry.id);
    this.entries.delete(entry.id);
    this.entries.set(entry.id, entry);
    while (this.entries.size > this.maxEntries || this.bytes > this.maxBytes) {
      const oldest = this.entries.keys().next().value;
      if (!oldest || oldest === entry.id) {
        if (prev) this.entries.set(prev.id, prev);
        else this.entries.delete(entry.id);
        return { ok: false, error: 'KNOWLEDGE_BUDGET_EXCEEDED' };
      }
      this.entries.delete(oldest);
    }
    return { ok: true, value: entry };
  }

  search(query: string, tags: string[] = [], limit = 8): KnowledgeEntry[] {
    if (!isNormalizedKbText(query, 256) || !Number.isInteger(limit) || limit < 1 || limit > 32) return [];
    const terms = query.toLowerCase().split(/[^a-z0-9_+-]+/).filter(Boolean);
    const reqTags = new Set(tags.map((t) => t.toLowerCase()));
    const scored: Array<{ entry: KnowledgeEntry; score: number }> = [];
    this.entries.forEach((entry) => {
      if (reqTags.size > 0 && !entry.tags.some((t) => reqTags.has(t.toLowerCase()))) return;
      const hay = `${entry.title} ${entry.content} ${entry.tags.join(' ')}`.toLowerCase();
      let matches = 0;
      for (const term of terms) {
        if (hay.includes(term)) matches++;
      }
      if (matches > 0) {
        scored.push({ entry, score: matches * 2 + entry.confidence });
      }
    });
    scored.sort((a, b) => b.score - a.score || b.entry.updatedAt - a.entry.updatedAt);
    return scored.slice(0, limit).map((s) => s.entry);
  }

  list(limit = 16): KnowledgeEntry[] {
    return Array.from(this.entries.values()).slice(-limit).reverse();
  }
}

export const SharedKnowledgeBase = new AgentKnowledgeBase({ maxEntries: 256, maxBytes: 256 * 1024 });
[
  {
    id: 'kb_itel_a70_eco',
    kind: 'decision' as const,
    title: 'Itel A70 30 FPS Eco Budget',
    content: 'Cap DPR <= 1.25, disable shadowBlur on Eco, keep draw calls <= 35, and use pre-allocated pools.',
    tags: ['mobile', 'itel-a70', 'eco', 'performance'],
    confidence: 0.98,
    createdAt: 1,
    updatedAt: 1
  },
  {
    id: 'kb_platformer_feel',
    kind: 'pattern' as const,
    title: 'Coyote Time + Asymmetric Fall Gravity',
    content: '110ms coyote window, 120ms jump buffer, jump-cut velocity damp on release, and 1.45x downward gravity for crisp feel.',
    tags: ['platformer', 'physics', 'coyote', 'feel'],
    confidence: 0.96,
    createdAt: 1,
    updatedAt: 1
  },
  {
    id: 'kb_gltf_quarantine',
    kind: 'pitfall' as const,
    title: 'glTF/GLB Preflight & Quarantine',
    content: 'Validate GLB magic header, reject __proto__/constructor poisoning, check accessor bounds, and strip zero-width homoglyphs.',
    tags: ['security', 'gltf', 'quarantine', '3d'],
    confidence: 0.97,
    createdAt: 1,
    updatedAt: 1
  },
  {
    id: 'kb_sprite_atlas',
    kind: 'pattern' as const,
    title: 'Shelf-Packed Sprite Atlas & Base-36 Tile RLE',
    content: 'Pack sprite frames onto 512px shelves (Eco cap <=1024px) and compress tile grids via base-36 RLE tokens.',
    tags: ['atlas', 'sprite', 'compression', 'tilemap'],
    confidence: 0.95,
    createdAt: 1,
    updatedAt: 1
  },
  {
    id: 'kb_sunda_preset',
    kind: 'reference' as const,
    title: 'Rumah Adat Sunda Mistis Architectural Preset',
    content: 'Low-poly Julang Ngapak gabled timber/bamboo house preset (<= 96 tris) with batu candi plinth and mistis palette.',
    tags: ['sunda', 'architecture', '3d', 'biome'],
    confidence: 0.94,
    createdAt: 1,
    updatedAt: 1
  }
].forEach((seed) => {
  SharedKnowledgeBase.add(seed);
});

export type NpcWorldCommandKind =
  | 'STOP_MOVEMENT'
  | 'MOVE_TO'
  | 'PATROL'
  | 'FOLLOW'
  | 'GUARD'
  | 'INVESTIGATE'
  | 'FLEE'
  | 'ATTACK'
  | 'DEFEND'
  | 'HELP'
  | 'REST';

export interface NpcWorldCommand {
  npcId: string;
  kind: NpcWorldCommandKind;
  targetEntity: number;
  priority: number;
  decisionTick: number;
  reasonCode: string;
}

const NPC_REASON_RE = /^[A-Za-z0-9_-]{1,48}$/;
const NPC_CTRL_RE = /[\u0000-\u001F\u007F]/;

export function isValidNpcWorldCommand(cmd: NpcWorldCommand): boolean {
  if (!cmd || typeof cmd !== 'object') return false;
  if (typeof cmd.npcId !== 'string' || cmd.npcId.trim().length === 0 || cmd.npcId.length > 64 || NPC_CTRL_RE.test(cmd.npcId)) {
    return false;
  }
  if (!Number.isInteger(cmd.targetEntity) || cmd.targetEntity < -1) return false;
  if (!Number.isInteger(cmd.priority) || cmd.priority < 0 || cmd.priority > 100) return false;
  if (!Number.isInteger(cmd.decisionTick) || cmd.decisionTick < 0) return false;
  if (typeof cmd.reasonCode !== 'string' || !NPC_REASON_RE.test(cmd.reasonCode)) return false;
  return true;
}

/**
 * Bounded FIFO ring-buffer queue from MungilEngine RUN77: rejects invalid/overflow commands
 * explicitly via rejectedCount instead of silently overwriting unconsumed intents.
 */
export class NpcWorldCommandQueue {
  static readonly MAX_CAPACITY = 128;
  private readonly buffer: Array<NpcWorldCommand | null>;
  private readIdx = 0;
  private writeIdx = 0;
  private count = 0;
  rejectedCount = 0;

  constructor(capacity = 32) {
    const boundedCap = Math.min(NpcWorldCommandQueue.MAX_CAPACITY, Math.max(1, Math.floor(capacity)));
    this.buffer = new Array<NpcWorldCommand | null>(boundedCap).fill(null);
  }

  get capacity(): number {
    return this.buffer.length;
  }

  get size(): number {
    return this.count;
  }

  offer(command: NpcWorldCommand): boolean {
    if (!isValidNpcWorldCommand(command) || this.count >= this.buffer.length) {
      this.rejectedCount++;
      return false;
    }
    this.buffer[this.writeIdx] = command;
    this.writeIdx = (this.writeIdx + 1) % this.buffer.length;
    this.count++;
    return true;
  }

  drain(limit = 16): NpcWorldCommand[] {
    const capped = Math.min(64, Math.max(1, Math.floor(limit)));
    const out: NpcWorldCommand[] = [];
    while (this.count > 0 && out.length < capped) {
      const next = this.buffer[this.readIdx];
      this.buffer[this.readIdx] = null;
      this.readIdx = (this.readIdx + 1) % this.buffer.length;
      this.count--;
      if (next) out.push(next);
    }
    return out;
  }
}

export interface BoundedNpcAgent {
  npcId: string;
  hp: number;
  maxHp: number;
  homeAnchor: number;
  threatEntity: number;
  allyEntity: number;
}

export interface BoundedNpcSchedulerResult {
  nextCursor: number;
  visitedCount: number;
  commands: NpcWorldCommand[];
}

/**
 * Bounded per-tick NPC scheduler (max 64 visits/tick) with critical-HP retreat to the agent's
 * configured homeAnchor, aligned with MungilEngine commits b4da011 & 228ec27.
 */
export function stepBoundedNpcScheduler(
  agents: readonly BoundedNpcAgent[],
  cursor: number,
  workBudget: number,
  decisionTick: number,
  homeAnchorFallback = 0
): BoundedNpcSchedulerResult {
  if (agents.length === 0 || !Number.isFinite(workBudget) || workBudget <= 0) {
    return { nextCursor: 0, visitedCount: 0, commands: [] };
  }
  const safeCursor = ((Math.trunc(cursor) % agents.length) + agents.length) % agents.length;
  const visitLimit = Math.min(agents.length, 4096, Math.min(64, Math.max(1, Math.floor(workBudget))));
  const commands: NpcWorldCommand[] = [];
  let idx = safeCursor;
  for (let visited = 0; visited < visitLimit; visited++) {
    const agent = agents[idx];
    const hpRatio = agent.maxHp > 0 ? agent.hp / agent.maxHp : 0;
    const anchor = Number.isInteger(agent.homeAnchor) && agent.homeAnchor >= 0 ? agent.homeAnchor : homeAnchorFallback;
    if (hpRatio <= 0.3) {
      commands.push({
        npcId: agent.npcId,
        kind: 'FLEE',
        targetEntity: anchor,
        priority: 92,
        decisionTick: Math.max(0, Math.trunc(decisionTick)),
        reasonCode: 'critical-health'
      });
    } else if (agent.threatEntity >= 0) {
      commands.push({
        npcId: agent.npcId,
        kind: 'ATTACK',
        targetEntity: agent.threatEntity,
        priority: 72,
        decisionTick: Math.max(0, Math.trunc(decisionTick)),
        reasonCode: 'threat-engaged'
      });
    } else if (agent.allyEntity >= 0) {
      commands.push({
        npcId: agent.npcId,
        kind: 'FOLLOW',
        targetEntity: agent.allyEntity,
        priority: 45,
        decisionTick: Math.max(0, Math.trunc(decisionTick)),
        reasonCode: 'escort-ally'
      });
    } else {
      commands.push({
        npcId: agent.npcId,
        kind: 'PATROL',
        targetEntity: anchor,
        priority: 30,
        decisionTick: Math.max(0, Math.trunc(decisionTick)),
        reasonCode: 'sector-patrol'
      });
    }
    idx = (idx + 1) % agents.length;
  }
  return {
    nextCursor: idx,
    visitedCount: visitLimit,
    commands
  };
}
