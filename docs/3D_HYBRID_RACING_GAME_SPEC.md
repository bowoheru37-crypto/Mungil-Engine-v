# Hybrid 3D Racing — Product & Integration Specification

Date: 3 December 2026  
Project: Hybrid 3D Racing  
Target: responsive browser game, mobile-first, desktop-compatible  
Workspace: MUNGIL Engine V7  
Repository baseline: `bowoheru37-crypto/Mungil-Engine-v` / `main`  
Integration branch: `feature/hybrid-3d-racing-spec-20261203`

## 1. Product definition

Build an original hybrid racing game that combines four racing experiences behind one consistent garage, vehicle profile, progression and input system:

1. Street racing — traffic-aware city routes, checkpoints, drift sections and boost zones.
2. Open-world driving — free exploration, discoverable routes and optional events.
3. Circuit racing — lap-based events, time trials, championships and clean-lap scoring.
4. Off-road racing — variable grip, rough terrain, elevation changes and vehicle-class restrictions.

The player can switch driving feel between Arcade, Simulation and Drift. These are explicit handling profiles over one shared vehicle state model; they must not be three unrelated control implementations.

## 2. Vehicle catalogue and customization

Vehicle classes:
- Cars: sport, supercar, hypercar and muscle.
- Motorcycles.
- Trucks and SUVs.
- Off-road vehicles.

Garage customization:
- Visual: paint, livery, body kit, wheel/rim design and permitted cosmetic accessories.
- Mechanical: engine, tires, suspension and gearing/tuning presets.
- Each upgrade must declare its gameplay effect, cost, compatibility and bounded stat delta.
- Vehicle class compatibility and upgrade prerequisites must be validated before applying a part.
- Cosmetic choices must not silently change handling. Mechanical upgrades must show before/after values.

Use original vehicle designs and licensed assets only. Prefer optimized glTF 2.0 assets with level-of-detail variants and compressed textures where the runtime supports them. Keep a low-poly fallback for Eco devices.

## 3. Driving, camera and controls

Driving profiles:
- Arcade: forgiving steering, stable traction recovery and readable boost feedback.
- Simulation: configurable steering response, braking, traction, suspension and gear behavior. Do not claim real-world vehicle simulation fidelity without measured validation.
- Drift: controlled slip angle, drift scoring, combo decay and recovery.

Controls:
- Mobile touch: steer left/right, throttle, brake/reverse, handbrake/drift, nitro/boost, pause.
- Optional tilt steering, disabled by default until calibration and permission UX are provided.
- Desktop: WASD/arrow keys, Space handbrake, Shift boost, Escape pause; rebindable.
- Gamepad: feature-detect Gamepad API and show a control hint only when a device is connected.
- Provide input remapping, sensitivity, dead-zone and left/right-handed layout options.
- Touch controls must use pointer capture, handle cancel/lost-pointer events and never leave throttle or steering latched after interruption.

Camera:
- Third-person chase camera is the default.
- Optional cockpit/hood and cinematic replay cameras are separate camera profiles.
- Camera smoothing, look-ahead and collision avoidance must be bounded and independent from vehicle physics.
- If a full perspective 3D renderer is unavailable, report the selected fallback explicitly; do not label a Canvas 2D/2.5D scene as full 3D.

## 4. World and event design

Environment themes:
- Metropolitan city and street grid.
- Highway.
- Professional circuit.
- Mountain roads.
- Beach/coastal route.
- Desert.
- Forest and off-road trail.

Use the existing RUN48 seeded world recipe as a source of deterministic variation: biome, layout, terrain/route pattern, bounded dimensions, landmarks and a valid start-to-goal route. Extend it with racing-specific metadata only after schema validation:
- route spline/checkpoint sequence;
- road width and surface type;
- elevation/grade envelope;
- track boundary and safe recovery zones;
- traffic spawn lanes and density budget;
- event start/finish gates and lap count;
- off-road grip zones and hazard placement.

Explicit prompt constraints always outrank procedural variation. A fixed user-specified track must remain fixed across seeds; only unspecified details may vary. Store the seed and source prompt for replay and bug reproduction.

## 5. Game modes and progression

Required modes:
- Career and championships.
- Circuit race and time trial.
- Street race.
- Off-road event.
- Free roam.
- Adaptive AI races.
- Drift challenge and score attack.

Progression:
- Garage and vehicle selection.
- Missions and event unlocks.
- Achievements and local leaderboards.
- Credits/rewards and upgrade economy.
- Best time, lap history and replay metadata.
- Save/load with explicit success/failure feedback and export/backup path.

Multiplayer:
- Keep interfaces transport-agnostic and separate authoritative race state from presentation.
- Local AI and offline play are the baseline.
- Online matchmaking/races remain disabled until server authentication, authorization, input validation, anti-cheat boundaries, reconnect behavior and load testing are implemented.
- Existing room codes and Origin/rate-limit checks are not authentication. Never expose credentials or treat a room code as a secret.

## 6. Visual direction and responsive UX

Art direction: original, premium, colorful automotive identity with cinematic lighting used selectively; clear road readability and strong vehicle silhouettes take priority over decorative effects. The UI should be compact, legible, touch-first and responsive in portrait and landscape.

Screens:
1. Main menu / Play.
2. Mode and event selection.
3. Garage / vehicle customization.
4. Track and vehicle loading with progress and cancel/retry.
5. Race HUD: position, lap, timer, speed, gear, boost, drift score and event objective as applicable.
6. Pause / settings.
7. Results: rank, time, rewards, best record and replay.
8. Career / achievements / leaderboard.

Accessibility:
- Scalable text and contrast-safe HUD.
- Configurable control placement and sensitivity.
- Reduced-motion option and camera shake toggle.
- Mute/music/SFX sliders.
- No essential information communicated by color alone.

## 7. Adaptive performance policy

Honor the repository's `docs/performance-budget.md` as the source of truth:
- Eco is the default for unknown/low-end devices and 4 GB RAM class; target 30 FPS and DPR cap 1.25.
- Mid and HD tiers are opt-in/auto-selected only from measured capability and sustained frame-time evidence.
- Use fixed-step simulation with bounded catch-up; render independently.
- Use rolling frame-time EMA and hysteresis for quality changes; never oscillate resolution each frame.
- Pause simulation/audio while hidden or paused and reset the clock on resume.
- Bound entity counts, particles, traffic, draw calls, texture memory, decoded asset memory and asynchronous loading queues.
- Pool transient race effects and reuse hot-path buffers. Avoid per-frame allocations in vehicle/physics loops.
- Frustum/route-distance culling, instancing/batching and LOD must be measurable.
- Keep Canvas 2D compatibility path available. WebGL2/WebGPU are optional only after real renderer implementation and browser/device validation.
- Load vehicle/track assets lazily; release decoded resources deterministically on track changes.
- Do not claim 60 FPS, low heat, no OOM or itel A70 compatibility without repeatable physical-device profiling.

Suggested race budgets are to be measured and tuned, not assumed: Eco should begin with one local player, a small capped AI field, low-poly LOD, reduced traffic and particles, short draw distance and no expensive post-processing. Record actual CPU/GPU frame time, memory, draw calls, long tasks and thermal/battery behavior on target devices before raising limits.

## 8. MUNGIL integration boundaries

Integrate into existing systems rather than creating parallel foundations:
- Prompt/blueprint: extend existing genre and requirement contract for racing, vehicle classes, camera, control profile, event type, route, environment and exclusions.
- Seeded world: reuse RUN48 world variation contract and add validated racing route metadata.
- Generators: extend existing blueprint/mesh/terrain/asset/audio generators with explicit racing-specific output types.
- Simulation: add a dedicated vehicle dynamics module with fixed-step update, bounded inputs and deterministic state; do not overload platformer gravity or generic character movement.
- Rendering: define a renderer adapter for perspective 3D; keep gameplay state renderer-agnostic. A renderer capability flag must reflect actual tested implementation.
- Input: share the existing control mapping system; add race actions without changing existing RPG controls.
- Storage: version race saves and validate all imported JSON; use existing persistence boundaries and explicit quota errors.
- Audio: reuse the audio lifecycle; suspend on pause/background and release nodes on disposal.
- AI: separate path-following/race strategy from rendering and cap AI tick frequency by device tier.
- Online: adapter interface only until server-side auth and authoritative simulation are verified.

Preserve existing constructors, RPG/gameplay behavior, UI navigation and save compatibility. Add racing as an additive genre/mode; do not replace the current game or relabel existing 2D/2.5D output as 3D.

## 9. Delivery phases

### Phase A — contract and blueprint
- Add racing-specific prompt extraction and conflict/negation tests.
- Define typed vehicle, handling, route, event, HUD and performance contracts.
- Extend seeded world recipes with route/checkpoint metadata.
- Add deterministic same-seed replay and different-seed variation tests.
- Report each requested feature as implemented, partial, unsupported or requiring clarification.

### Phase B — local playable vertical slice
- One original low-poly vehicle, one compact circuit, one chase camera, one AI rival.
- Working touch + keyboard controls, throttle/brake/steer/handbrake, lap checkpoints, finish condition and results.
- Fixed-step vehicle simulation, collision boundaries and pause/resume.
- Eco 30 FPS profile with bounded assets and no online dependency.

### Phase C — content and garage
- Add street, highway and off-road route recipes.
- Add additional vehicle classes, garage customization and validated stat changes.
- Add career, events, progression, local records, achievements and replay metadata.

### Phase D — 3D renderer and adaptive quality
- Implement and validate perspective 3D renderer adapter.
- Add LOD, asset streaming, batching, visibility culling and GPU timing where available.
- Keep fallback explicit and test WebGL loss/recovery and browser compatibility.

### Phase E — online
- Only after auth/authz, authoritative race rules, rate limits, reconnect, replay integrity, abuse controls and server tests are complete.

## 10. Acceptance criteria

A feature is complete only when its test and runtime evidence exists:
- Prompt fidelity: explicit modes, vehicles, controls, environments and exclusions survive parsing and refinement.
- Variation: identical prompts with fresh seeds can produce distinct unspecified routes/landmarks; explicit seed reproduces the same blueprint.
- Playability: a user can start, drive, complete laps, finish, see results and restart using touch and desktop controls.
- Input safety: pointer cancel, focus loss, pause and tab visibility cannot leave controls latched.
- Physics: fixed-step behavior is bounded under frame stalls; collision and recovery tests cover edge cases.
- Garage: incompatible parts and invalid stat ranges are rejected; cosmetic and mechanical effects are distinct.
- Persistence: corrupt/oversized imports and quota errors fail safely; successful save/load round-trips.
- Performance: tests enforce entity/asset/queue caps; physical target-device measurements are attached before performance claims.
- 3D truthfulness: perspective renderer and assets are actually connected and tested before a feature is marked implemented.
- Multiplayer truthfulness: online mode stays unavailable until server authentication and authoritative validation pass.
- Responsive UI: touch targets and HUD work at narrow mobile widths and landscape without overlap or page scroll.

## 11. Current status and non-claims

Phases A, B, C, and D are now wired in the web workspace:
- **Phase A (Contracts & Prompt Extraction)**: typed `RacingContract`, physics & track runtime modules, and prompt extraction/refinement live in `src/engine/racingContracts.ts`, `src/engine/racingPhysics.ts`, `src/engine/racingTrack.ts`, `src/engine/racingRuntime.ts`, and `src/engine/aiMcpAgent.ts`.
- **Phase B & C (Playable Vertical Slice, Garage & Local Career)**: `src/engine/racingGarage.ts` and `src/components/RacingGarageModal.tsx` provide multi-class vehicles (`car`, `motorcycle`, `suv`, `truck`, `offroad`), cosmetic paint/livery with zero stat delta, validated mechanical upgrades with before/after stats, local career credits/best-times persistence, AI rivals, drift scoring, nitro boost, and unlatchable touch/keyboard controls in `GameShellScreen.tsx`.
- **Phase D (2.5D/3D Hybrid Canvas Perspective Adapter & Adaptive LOD)**: `src/canvas/racingRenderer.ts` draws perspective curved/sloped tracks using `FastTrig` LUTs, biome scenery, camera modes (`chase`, `hood`, `cockpit`, `replay`), adaptive road slice LOD (`eco <= 24`, `mid <= 40`, `hd <= 56`), circuit minimap, and explicitly labels output as `Canvas 2D Hybrid`.
- **Non-claims & Phase E boundary**: Phase E online matchmaking remains disabled until server authentication and authoritative race state exist; no physical Itel A70 FPS, thermal, or battery claim is asserted without physical-device telemetry.

## 12. Existing repository references

- `README.md` — RUN47/RUN48 scope and capability boundaries.
- `docs/performance-budget.md` — device tiers and runtime performance policy.
- `docs/RUN48_SEEDED_WORLD_VARIATION.md` — deterministic world-recipe contract.
- `src/engine/runtimeCapabilities.ts` — capability probing and Eco recommendations.
- `src/engine/deviceProfiler.ts` — culling and dynamic-resolution support.
- `src/engine/generators.ts`, `src/engine/meshAndBlueprintGenerators.ts` — existing generator foundations.
- `src/engine/gameSimulation.ts` — existing gameplay simulation; vehicle physics should remain a separate module.
- `src/engine/multiplayerProtocol.ts` — current protocol boundary; not proof of authenticated online racing.
