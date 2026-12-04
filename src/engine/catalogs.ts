import { AssetCatalogItem, EngineReferencePattern, GenreTemplate, RepoCredit } from './types';

export interface SandboxSku {
  id: string;
  title: string;
  price: string;
  coins: number;
  potions: number;
  desc: string;
}

export interface RepoMatrixEntry {
  name: string;
  license: string;
  what: string;
  adapt: string;
}

export interface GeneratorGroupEntry {
  title: string;
  repos: [string, string, string][];
}

export const ENGINE_REFERENCE_PATTERNS: EngineReferencePattern[] = [
  {
    id: 'godot',
    name: 'Mungil SceneTree',
    chipLabel: 'SceneTree',
    specialty: '2D/2.5D Platformer & Signals',
    architecture: 'Node hierarchy keep-world math, pause-aware ticks & WHEN -> THEN signal bus',
    defaultGenreId: 'platformer',
    recommendedRenderMode: '2.5D',
    recommendedStyleId: 'pixel',
    recommendedPhysicsMode: 'Arcade',
    mobileBudgetNote: '<= 22 draw calls · 30/60 FPS coyote + jump buffer',
    samplePrompt: 'Action Platformer Petualangan Desa Fajar dengan Dash Parry'
  },
  {
    id: 'unity',
    name: 'Mungil SoA ECS',
    chipLabel: 'SoA ECS',
    specialty: 'Modular ECS & Component Pool',
    architecture: 'Zero-GC Structure-of-Arrays (1024 slots), FixedUpdate step & prefab spawner',
    defaultGenreId: 'shooter',
    recommendedRenderMode: '2.5D',
    recommendedStyleId: 'cyberpunk',
    recommendedPhysicsMode: 'Zero-G',
    mobileBudgetNote: 'Zero heap allocs/frame · <= 24 MB Eco footprint',
    samplePrompt: 'Cyber Space Shooter Gelombang Laser Zero-G'
  },
  {
    id: 'unreal',
    name: 'Mungil Raycast 3D',
    chipLabel: 'Raycast 3D',
    specialty: 'Boss AI, Telegraph & Lighting',
    architecture: 'Behavior Tree FSM, radial attack telegraph, camera lookAt & distance fog',
    defaultGenreId: 'roguelike',
    recommendedRenderMode: '3D-Stack',
    recommendedStyleId: 'lowpoly',
    recommendedPhysicsMode: 'Arcade',
    mobileBudgetNote: 'Ray-cull 35m · 3-LOD <= 800 tris hero rig',
    samplePrompt: 'Dark Crypt Raycast Dungeon Boss Kala 3-Phase'
  },
  {
    id: 'rpgmaker',
    name: 'Mungil Event Map',
    chipLabel: 'Event RPG',
    specialty: 'Top-Down Village, Switches & Quests',
    architecture: 'Grid collision switches, party companion AI, item pickup & quest flags',
    defaultGenreId: 'rpg',
    recommendedRenderMode: '2.5D',
    recommendedStyleId: 'isometric',
    recommendedPhysicsMode: 'Arcade',
    mobileBudgetNote: 'Tile cull 12x8 · 15Hz companion pathing',
    samplePrompt: 'Top-Down Isometric Kuil Cahaya & Saklar Misteri'
  },
  {
    id: 'mugen',
    name: 'Mungil Frame Duel',
    chipLabel: 'Frame Duel',
    specialty: '1v1 Arena Duel, Hitbox & Parry',
    architecture: 'Startup/active/recovery frames, hitstop freeze, dash parry & knockback impulse',
    defaultGenreId: 'fighting',
    recommendedRenderMode: '2.5D',
    recommendedStyleId: 'anime',
    recommendedPhysicsMode: 'Arcade',
    mobileBudgetNote: 'Deterministic 60Hz input buffer · Tight Box/Circle hitboxes',
    samplePrompt: '1v1 Duel Pendekar Bayangan Anime dengan Dash Parry Burst'
  },
  {
    id: 'renpy',
    name: 'Mungil Story Graph',
    chipLabel: 'Story Graph',
    specialty: 'Visual Novel & Branching Story',
    architecture: 'Label/choice narrative graph, live character pose rig & timed subtitle SRT/VTT',
    defaultGenreId: 'visual_novel',
    recommendedRenderMode: '2.5D',
    recommendedStyleId: 'watercolor',
    recommendedPhysicsMode: 'Arcade',
    mobileBudgetNote: 'Ultra-light < 14 draw calls · Minimal battery drain',
    samplePrompt: 'Visual Novel Misteri Hutan Lentera dengan Pilihan Cabang'
  },
  {
    id: 'love2d',
    name: 'Mungil Fixed Loop',
    chipLabel: 'Fixed Loop',
    specialty: 'Ultra-Fast 2D Arcade & Mode-7',
    architecture: 'dt <= 0.05s accumulator clamp, immediate Canvas primitives & Mode-7 horizon',
    defaultGenreId: 'racing',
    recommendedRenderMode: '2D',
    recommendedStyleId: 'retro',
    recommendedPhysicsMode: 'Arcade',
    mobileBudgetNote: 'Instant boot < 100ms · Locked 30 FPS on Itel A70',
    samplePrompt: 'Mode-7 Retro Turbo Runner Kejar Cincin Cahaya'
  },
  {
    id: 'cocos',
    name: 'Mungil Mobile Batch',
    chipLabel: 'Mobile Batch',
    specialty: 'Touch Strategy, Defense & Auto-Batch',
    architecture: 'Aspect-fit mobile canvas resolution policy, auto-batching & thumb D-pad',
    defaultGenreId: 'tower_defense',
    recommendedRenderMode: '2.5D',
    recommendedStyleId: 'chibi',
    recommendedPhysicsMode: 'Arcade',
    mobileBudgetNote: 'Adaptive DPR <= 1.25 · Native touch >= 48px targets',
    samplePrompt: 'Defense Benteng Lentera Gelombang Musuh Malam Hujan'
  }
];

export const GENRE_TEMPLATES: GenreTemplate[] = [
  { id: 'platformer', name: '2D Action Platformer', renderMode: '2.5D', physicsMode: 'Arcade', styleId: 'pixel', weather: 'Cerah', gravityMul: 1, speedMul: 1, desc: 'Classic side-scrolling jump, parry, and Light Shard adventure.' },
  { id: 'rpg', name: 'Top-Down Action RPG', renderMode: '2.5D', physicsMode: 'Arcade', styleId: 'anime', weather: 'Cerah', gravityMul: 0, speedMul: 1.05, desc: 'Free 8-way village & shrine dungeon exploration with melee combos.' },
  { id: 'shooter', name: 'Space Shoot-Em-Up', renderMode: '2D', physicsMode: 'Zero-G', styleId: 'cyberpunk', weather: 'Cerah', gravityMul: 0, speedMul: 1.25, desc: 'Zero-gravity thruster dodging and luminous blaster waves.' },
  { id: 'racing', name: 'Mode-7 Turbo Dash', renderMode: '2.5D', physicsMode: 'Arcade', styleId: 'retro', weather: 'Cerah', gravityMul: 0, speedMul: 1.35, desc: 'Pseudo-3D horizon speed runs with boost rings and obstacles.' },
  { id: 'puzzle', name: 'Light Switch Puzzle', renderMode: '2D', physicsMode: 'Arcade', styleId: 'minimal', weather: 'Cerah', gravityMul: 0.9, speedMul: 0.9, desc: 'Precision switch routing and crystal beam alignment.' },
  { id: 'roguelike', name: 'Procedural Crypt', renderMode: '2D', physicsMode: 'Arcade', styleId: 'silhouette', weather: 'Salju', gravityMul: 1, speedMul: 1.05, desc: 'Seed-driven dungeon waves with randomized loot pickups.' },
  { id: 'rhythm', name: 'Beat Parry Quest', renderMode: '2.5D', physicsMode: 'Arcade', styleId: 'chibi', weather: 'Cerah', gravityMul: 0.95, speedMul: 1, desc: 'Timed parry & dash sync challenges with glowing hit rings.' },
  { id: 'tower_defense', name: 'Lantern Defense', renderMode: '2.5D', physicsMode: 'Arcade', styleId: 'isometric', weather: 'Hujan', gravityMul: 0, speedMul: 0.95, desc: 'Protect the Village Gate from escalating shadow patrols.' },
  { id: 'survival', name: 'Blizzard Survival', renderMode: '2.5D', physicsMode: 'Realistic', styleId: 'watercolor', weather: 'Salju', gravityMul: 1.05, speedMul: 0.9, desc: 'Heavy winter inertia, stamina conservation, and warm shrines.' },
  { id: 'fighting', name: '1v1 Boss Duel', renderMode: '2.5D', physicsMode: 'Arcade', styleId: 'anime', weather: 'Hujan', gravityMul: 1.1, speedMul: 1.15, desc: 'Tight arena combat focused on Dash Parry and Burst counters.' },
  { id: 'brawler', name: 'Street Beat-Em-Up', renderMode: '2.5D', physicsMode: 'Arcade', styleId: 'cartoon', weather: 'Cerah', gravityMul: 0, speedMul: 1.1, desc: 'Lane-based multi-enemy melee waves with knockback combos.' },
  { id: 'metroidvania', name: 'Shadow Keep', renderMode: '2D', physicsMode: 'Arcade', styleId: 'lowpoly', weather: 'Hujan', gravityMul: 1, speedMul: 1, desc: 'Interconnected shrine platforms with double-jump verticality.' },
  { id: 'simulation', name: 'Village Steward', renderMode: '2.5D', physicsMode: 'Realistic', styleId: 'voxel', weather: 'Cerah', gravityMul: 0.85, speedMul: 0.85, desc: 'Calm village patrol, resource gathering, and weather cycles.' },
  { id: 'idle', name: 'Auto-Coin Collector', renderMode: '2D', physicsMode: 'Arcade', styleId: 'chibi', weather: 'Cerah', gravityMul: 0.85, speedMul: 1.15, desc: 'Relaxed coin magnet collection and passive shrine upgrades.' },
  { id: 'visual_novel', name: 'Story Sanctuary', renderMode: '2.5D', physicsMode: 'Arcade', styleId: 'watercolor', weather: 'Cerah', gravityMul: 0.7, speedMul: 0.8, desc: 'Narrative exploration of Desa Fajar with branching choices.' },
  { id: 'ai_arena', name: 'Qolbu AI Co-Op & Autopilot', renderMode: '3D-Stack', physicsMode: 'Arcade', styleId: 'cyberpunk', weather: 'Cerah', gravityMul: 1, speedMul: 1.1, desc: '3D-Stack hero with 15Hz Luma AI Companion or full Autopilot mode.' }
];

export const ASSET_CATALOG: AssetCatalogItem[] = [
  { id: 'bowo_hero', name: 'Bowo Guardian Rig', category: 'Character', memoryKb: 18, desc: 'Procedural animated hero with articulated limbs, cloak sway, and weapon arcs.' },
  { id: 'luma_companion', name: 'Luma Light Wisp', category: 'Companion', memoryKb: 4, desc: 'Floating companion aura sprite that tracks Bowo with spring damping.' },
  { id: 'slime_mob', name: 'Shadow Slime', category: 'Enemy', memoryKb: 6, desc: 'Bouncing patrol enemy with squash-and-stretch deformation.' },
  { id: 'wisp_ranged', name: 'Dark Wisp Shooter', category: 'Enemy', memoryKb: 8, desc: 'Hovering turret firing parry-able energy bolts.' },
  { id: 'sentinel_heavy', name: 'Obsidian Sentinel', category: 'Enemy', memoryKb: 12, desc: 'Armored shield guard with telegraph wind-up ring.' },
  { id: 'boss_kala', name: 'Boss Kala (3-Phase)', category: 'Boss', memoryKb: 24, desc: 'Menara Kala ruler with multi-orb radial bursts and phase enrages.' },
  { id: 'dawn_tiles', name: 'Dawn Village Tileset', category: 'Environment', memoryKb: 14, desc: 'Layered grass, stone brick, wooden bridges, and lantern posts.' },
  { id: 'storm_bridge', name: 'Storm Bridge Props', category: 'Environment', memoryKb: 16, desc: 'Floor pressure switches, rain streaks, and lightning clouds.' },
  { id: 'sfx_pack', name: '4-Channel Synth Audio', category: 'Audio', memoryKb: 0, desc: 'Zero-KB procedural Web Audio tracker BGM + 18 sound effects.' },
  { id: 'particle_pool', name: '160-Slot Particle Ring', category: 'VFX', memoryKb: 6, desc: 'Zero-GC particle pool for slashes, dust, sparks, and healing bursts.' },
  { id: 'sunda_house', name: 'Rumah Adat Sunda Mistis', category: 'Architecture', memoryKb: 22, desc: 'Low-poly Julang Ngapak bamboo-candi traditional house preset (<= 96 tris LOD).' }
];

export const REPO_CREDITS: RepoCredit[] = [
  { tier: 'A', name: 'Mungil Event Bus', license: 'MIT', url: '', adoption: 'No-Code WHEN -> THEN Event Sheet rule engine' },
  { tier: 'A', name: 'Mungil Fixed-Step Kernel', license: 'MIT', url: '', adoption: 'Fixed-timestep dt clamp & lightweight 2D canvas loop' },
  { tier: 'A', name: 'Mungil Arcade Solver', license: 'MIT', url: '', adoption: 'Arcade AABB physics, coyote time, & jump buffering' },
  { tier: 'A', name: 'Mungil SceneTree Core', license: 'MIT', url: '', adoption: 'Node scene architecture & pause-aware processing' },
  { tier: 'A', name: 'Mungil Draw Batcher', license: 'MIT', url: '', adoption: 'High-throughput 2D draw batching & DPR resolution cap' },
  { tier: 'A', name: 'Mungil Eco Memory Pool', license: 'MIT', url: '', adoption: 'Under-2 MB memory footprint & zero-GC object pools' },
  { tier: 'A', name: 'Mungil SoA TypedArrays', license: 'MIT', url: '', adoption: 'Structure-of-Arrays (SoA) TypedArray entity memory' },
  { tier: 'A', name: 'Mungil Collider Inspector', license: 'MIT', url: '', adoption: 'Clean entity lifecycle & debug collider overlay' },
  { tier: 'A', name: 'Mungil Micro Loop', license: 'MIT', url: '', adoption: 'Compact sprite pools & tiny touch-first bundle' },
  { tier: 'A', name: 'Mungil 3D Projection Math', license: 'MIT', url: '', adoption: '2.5D depth layering & camera projection math' },
  { tier: 'B', name: 'Mungil Pixel Grid Editor', license: 'MIT', url: '', adoption: '16x16 / 32x32 indexed pixel sprite editor grid' },
  { tier: 'B', name: 'Mungil Tilemap Schema', license: 'MIT', url: '', adoption: '12x8 tilemap painting & export schema' },
  { tier: 'B', name: 'Mungil Articulated Rig', license: 'MIT', url: '', adoption: 'Procedural articulated limb & cloak animation' },
  { tier: 'B', name: 'Mungil Keyframe Curves', license: 'MIT', url: '', adoption: 'Keyframe interpolation & hitstop timing curves' },
  { tier: 'B', name: 'Mungil Synth SFX Engine', license: 'MIT', url: '', adoption: 'Micro procedural sound effect synthesis' },
  { tier: 'B', name: 'Mungil Step Tracker BGM', license: 'MIT', url: '', adoption: 'Scheduled step-sequencer tracker music timing' },
  { tier: 'B', name: 'Mungil Minimal Canvas', license: 'MIT', url: '', adoption: 'Low-overhead draw call minimization' },
  { tier: 'B', name: 'Mungil Physics Presets', license: 'MIT', url: '', adoption: 'Physics preset intuition (Arcade / Realistic / Zero-G)' },
  { tier: 'B', name: 'Mungil Virtual Joystick', license: 'MIT', url: '', adoption: 'Ergonomic virtual analog joystick deadzones' },
  { tier: 'B', name: 'Mungil Vault Storage', license: 'Apache-2.0', url: '', adoption: 'Resilient offline save-slot persistence' },
  { tier: 'B', name: 'Mungil Offline Cache', license: 'MIT', url: '', adoption: 'Offline-first caching & update lifecycle' },
  { tier: 'B', name: 'Mungil xorshift32 Seed', license: 'MIT', url: '', adoption: 'Deterministic xorshift32 procedural worlds' },
  { tier: 'B', name: 'Mungil Swept AABB', license: 'MIT', url: '', adoption: 'Swept AABB & impulse separation stability' },
  { tier: 'C', name: 'Mungil Room Sync', license: 'MIT', url: '', adoption: 'Authoritative WebSocket room snapshot pattern' },
  { tier: 'C', name: 'Mungil Cloud Contract', license: 'Apache-2.0', url: '', adoption: 'Profile, leaderboard, & sync contract' },
  { tier: 'C', name: 'Mungil i18n Dictionary', license: 'MIT', url: '', adoption: 'Multi-language reactive dictionary design' },
  { tier: 'C', name: 'Mungil Frame Probe', license: 'Apache-2.0', url: '', adoption: 'Lightweight session & frame-time telemetry' },
  { tier: 'C', name: 'Mungil 16-bit Bytecode VM', license: 'MIT', url: '', adoption: 'Register-based compact 16-bit bytecode VM' },
  { tier: 'C', name: 'Mungil MPAK7 RLE', license: 'Public Domain', url: '', adoption: 'Deterministic binary .pak compression' },
  { tier: 'C', name: 'Mungil FNV-1a Guard', license: 'Public Domain', url: '', adoption: 'Fast save-file integrity checksum verification' },
  { tier: 'C', name: 'Mungil WCAG Touch A11y', license: 'W3C', url: '', adoption: 'WCAG touch target (>=48px) & high-contrast rules' },
  { tier: 'C', name: 'Mungil Portable Web Stack', license: 'MIT', url: '', adoption: 'Portable TypeScript, React, & HTML5 Canvas rendering' }
];

export const THIRD_PARTY_NOTICES_TEXT = `Mungil Engine V7 — Bowo: Guardian of Light
Cleanroom Unified Architecture Notice

All visual sprites, procedural audio tracks, bytecode VM instructions, ECS arrays,
physics integrators, 13-module editors, and game logic are cleanroom implementations
running inside Mungil Engine in TypeScript, React, & HTML5 Canvas 2D.

License: MIT / Apache-2.0 compatible cleanroom implementation.`;

export const API_REFERENCE_EXAMPLES: [string, string, string][] = [
  ['E.create(name, x, y, hp)', "E.create('Slime', 420, 300, 30)", 'Spawns a tracked entity at world coordinates.'],
  ['E.move(id, dx, dy)', "E.move('Bowo', 4, -8)", 'Applies instant displacement or impulse.'],
  ['E.on(event, action)', "E.on('shard_collect', 'score_100')", 'Registers a No-Code event rule hook.'],
  ['E.playSound(sfx)', "E.playSound('parry')", 'Triggers procedural Web Audio sound effect.'],
  ['E.setMode(mode)', "E.setMode('2.5D')", 'Switches between 2D, 2.5D, and 3D-Stack.'],
  ['E.setPhysics(mode)', "E.setPhysics('Zero-G')", 'Switches Arcade, Realistic, or Zero-G gravity.'],
  ['E.cameraShake(intensity)', 'E.cameraShake(8)', 'Triggers screen shake respecting Reduce Shake.']
];

export const SANDBOX_SKUS: SandboxSku[] = [
  { id: 'starter_pack', title: 'Lantern Starter Pack', price: 'Free Sandbox', coins: 150, potions: 2, desc: 'Adds 150 Light Coins & 2 Healing Potions offline.' },
  { id: 'guardian_relic', title: 'Guardian Relic Bundle', price: 'Demo Token', coins: 400, potions: 4, desc: 'Simulates validated in-app entitlement without billing.' },
  { id: 'kala_challenger', title: 'Menara Kala Elixir', price: 'Demo Token', coins: 250, potions: 5, desc: 'Refills emergency potions for Boss Kala Practice.' }
];

export const ENGINE_DOCS_SECTIONS: [string, string][] = [
  ['Architecture Overview', 'Mungil Engine V7 separates simulation (gameSimulation.ts), zero-GC data storage (SoAWorld & ParticlePool), procedural Canvas rendering (artStyles.ts & qolbuSpace3D.ts), and Web Audio synthesis so the entire engine runs offline with minimal memory overhead.'],
  ['Adding a New Enemy or Level', 'Add a new enemy archetype in gameSimulation.ts, give it a procedural renderer in gameCanvasRenderers.ts, and declare its spawn data in LEVEL_DEFINITIONS.'],
  ['Offline Save & Migration Security', 'All save slots store JSON in localStorage protected with an FNV-1a checksum. Legacy v6.1 saves are migrated automatically to v7.0.0 with tamper clamping on HP, coins, and shards.'],
  ['Low-Entry Mobile Optimization (Itel A70)', 'Eco tier locks 30 FPS fixed timestep, disables expensive blurs, caps particles at 45-60 slots, and keeps heap steady via ring buffers and LRU asset unloading.']
];

export const KEYWORD_TOP5_REPOS: Record<string, RepoMatrixEntry[]> = {
  fake_3d: [
    { name: 'Mungil 16x16 DDA Corridor', license: 'MIT', what: '16x16 DDA raycaster with wall slicing', adapt: 'Cleanroom DDA corridor renderer' },
    { name: 'Mungil Z-Buffer Billboard', license: 'MIT', what: 'Minimal Z-buffer billboard sprite sorting', adapt: 'Billboards + Z-buffer depth fog' },
    { name: 'Mungil LUT Integer DDA', license: 'MIT', what: 'Zero-dependency integer DDA & LUT trig', adapt: 'Low-CPU mobile trig approximation' },
    { name: 'Mungil Mode-7 Curve Road', license: 'MIT', what: 'Mode-7 segment curve projection', adapt: 'Mode-7 horizon road/ground renderer' },
    { name: 'Mungil Voxel Terrain Ray', license: 'Apache-2.0', what: 'Voxel-Space terrain column ray-marching', adapt: 'Voxel heightmap terrain generator' }
  ],
  pseudo_3d: [
    { name: 'Mungil 3D-Stack Capsule Rig', license: 'MIT', what: 'Round-cap pseudo-3D vector modeling', adapt: '3D-Stack capsule limb & cloak layering' },
    { name: 'Mungil Layered 2.5D Shadow', license: 'MIT', what: '2.5D layered sprite stacking & contact shadow', adapt: '5-slice Bowo hero depth stack' },
    { name: 'Mungil Iso Painter Sort', license: 'MIT', what: 'Isometric tile picking & painter sort', adapt: 'Isometric diamond sorting order' },
    { name: 'Mungil Scanline Floor', license: 'MIT', what: 'Scanline perspective floor casting', adapt: 'Zero-WebGL floor strip perspective' },
    { name: 'Mungil LookAt Projection', license: 'MIT', what: 'Camera projection & fog math', adapt: 'Y-Up LookAt + Perspective matrix' }
  ],
  '2_5d': [
    { name: 'Mungil Keep-World Scene Graph', license: 'MIT', what: '2.5D scene hierarchy & container transforms', adapt: 'Parent-child Scene Hierarchy + keep-world' },
    { name: 'Mungil 3-LOD Mobile Pass', license: 'MIT', what: 'Forward mobile 1-shader & LOD pipeline', adapt: '3-level LOD & <=24 draw call budget' },
    { name: 'Mungil Frustum Tile Culler', license: 'MIT', what: 'Tilemap culling & object pooling', adapt: 'Viewport frustum & circle culling' },
    { name: 'Mungil Auto-Batch Kernel', license: 'MIT', what: 'Auto-batching <35 draw calls for ARM64', adapt: '2D/2.5D batch pass counter' },
    { name: 'Mungil 35m Culling Fog', license: 'MIT', what: 'Mobile forward culling & fog', adapt: '35m cull radius & smooth fog curve' }
  ],
  web_engine: [
    { name: 'Mungil Touch 2D Loop', license: 'MIT', what: 'Zero-bloat responsive touch 2D loop', adapt: 'Customizable mobile virtual joystick' },
    { name: 'Mungil Coyote AABB Solver', license: 'MIT', what: 'Arcade AABB, coyote time & jump buffer', adapt: '110ms coyote time & 120ms jump buffer' },
    { name: 'Mungil Accumulator Clamp', license: 'MIT', what: 'Tiny sprite pool & modular loop', adapt: 'Fixed-timestep dt clamp accumulator' },
    { name: 'Mungil WHEN -> THEN Bus', license: 'MIT', what: 'No-Code WHEN -> THEN Event Sheet', adapt: 'Live editable Event Sheet rules' },
    { name: 'Mungil SoA TypedArrays', license: 'MIT', what: 'SoA TypedArray zero-GC ECS', adapt: 'Pre-allocated Float32Array/Int32Array SoAWorld' }
  ],
  mobile_engine: [
    { name: 'Mungil 2 MB LRU Budget', license: 'MIT', what: 'Ultra-compact 0-GC collection proxies', adapt: '2 MB Eco LRU AssetManager bundles' },
    { name: 'Mungil Eco 30/60Hz Stepper', license: 'MIT', what: 'Simple fixed-step mobile game loop', adapt: '30/60 Hz Eco/HD profiler' },
    { name: 'Mungil Zero-KB Synth Audio', license: 'MIT', what: 'Procedural 0-KB audio synthesizer', adapt: 'Web Audio procedural SFX & tracker' },
    { name: 'Mungil <=800 Tri Mesh Loft', license: 'MIT', what: 'Decimated <=800 tri character & glTF export', adapt: 'Procedural low-poly mesh + OBJ/glTF' },
    { name: 'Mungil 1-Prompt Forge Hub', license: 'MIT', what: 'Prompt -> playable blueprint & AI driver', adapt: '16-tool Local MCP Hub & Complete Forge' }
  ]
};

export const GENERATOR_TOP3_REPOS: GeneratorGroupEntry[] = [
  {
    title: '1. Image & Sprite Generators',
    repos: [
      ['Mungil 16x16 Pixel Grid', 'MIT', '16x16 & 32x32 indexed grid painter'],
      ['Mungil Humanoid Archetype', 'MIT', 'Layered humanoid archetype generator'],
      ['Mungil Sprite Stacker', 'MIT', 'Symmetrical pixel-to-sprite generator']
    ]
  },
  {
    title: '2. Character Rig & 3D Mesh Generators',
    repos: [
      ['Mungil Silhouette Loft 3D', 'MIT', '<=800 tri stylized silhouette mesh'],
      ['Mungil Capsule 3D-Stack', 'MIT', 'Articulated 3D-Stack vector limbs'],
      ['Mungil glTF 2.0 Exporter', 'MIT', 'Standard glTF 2.0 & Wavefront OBJ']
    ]
  },
  {
    title: '3. Audio, Tracker & Dubbing Generators',
    repos: [
      ['Mungil Wave Synth SFX', 'MIT', 'Procedural sweep & envelope SFX'],
      ['Mungil 16-Step Tracker', 'MIT', '16-step multi-scale music tracker'],
      ['Mungil WebVTT / SRT Dub', 'W3C', 'SRT / WebVTT timed dubbing subtitles']
    ]
  },
  {
    title: '4. Video, Cutscene & Terrain Generators',
    repos: [
      ['Mungil Voxel Terrain', 'Apache-2.0', '48-column voxel heightmap terrain'],
      ['Mungil Mode-7 Horizon', 'MIT', 'Mode-7 horizon parallax road'],
      ['Mungil Timeline Sequencer', 'MIT', 'Verb-driven timeline keyframe sequencer']
    ]
  },
  {
    title: '5. Full Game, FSM & Target Export',
    repos: [
      ['Mungil Event Sheet Forge', 'MIT', 'No-Code WHEN -> THEN gameplay bundle'],
      ['Mungil 1-Prompt Blueprint', 'MIT', '1-prompt Complete Game Blueprint'],
      ['Mungil Android Pack', 'Apache-2.0', 'Native Itel A70 SDK 24-36 APK target']
    ]
  }
];

export const Catalogs = {
  ENGINE_REFERENCE_PATTERNS,
  GENRE_TEMPLATES,
  ASSET_CATALOG,
  REPO_CREDITS,
  THIRD_PARTY_NOTICES_TEXT,
  API_REFERENCE_EXAMPLES,
  SANDBOX_SKUS,
  ENGINE_DOCS_SECTIONS,
  KEYWORD_TOP5_REPOS,
  GENERATOR_TOP3_REPOS
};
