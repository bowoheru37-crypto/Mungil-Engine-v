# Unified MUNGIL repository integration

Status: integration scaffold proposed on a feature branch; not merged to main.
Canonical orchestrator: `bowoheru37-crypto/Mungil-Engine-v`.

## Repositories inventoried

| Repository | Pinned revision | Responsibility | Integration treatment |
|---|---|---|---|
| `Mungil-Engine-v` | `e13f813a25ea37d8db52f24262233bc9e2373164` | Web prompt generator, Studio, browser runtime, TypeScript engine, PWA and server | Canonical root |
| `MungilEngine` | `e44f478eff4e7e67db396d9de42c6bf3c442bbb5` | Android/Kotlin app, portable C99 core, native AI, save/import and mobile engine | Pinned submodule at `integrations/android-native` |
| `Mungil-engine-prompt-` | `35dcc5d92080402e0532bedfaa9b708e57395de4` | Small standalone JavaScript prompt parser, simulation, renderer and procedural audio prototype | Pinned submodule at `integrations/prompt-prototype`; reference implementation pending API and license review |

This is a single umbrella checkout with independently versioned upstream components. It deliberately preserves upstream Git history and does not pretend that submodules are copied into the parent Git history. Initialize only the modules needed:

```bash
git submodule update --init integrations/prompt-prototype
# Optional; native repository is large:
git submodule update --init integrations/android-native
```

## Why this is not a destructive flattening merge

- The Android repository is about 155 MB and contains thousands of paths, binary assets, imported archives and a separate Gradle/Android lifecycle.
- The web repository owns the browser/Studio lifecycle and has a separate TypeScript dependency graph.
- The small JavaScript prototype overlaps with the current TypeScript generator and runtime. Copying it wholesale would create competing constructors, simulation loops, rendering paths and audio owners.
- The inspected root trees do not expose a repository-wide LICENSE file for either native or prototype repository. Do not copy, redistribute or relicense their source/assets until ownership and license terms are confirmed. Embedded third-party LICENSE files apply only to their covered components.
- Submodules pin exact upstream commits, preserve attribution/history and allow staged clean-room adapters. They are not a substitute for a future license-cleared subtree migration.

## Target architecture and ownership

1. **Web product shell** — React/Vite, Studio navigation, PWA lifecycle and browser capability detection remain in the canonical root.
2. **Canonical game contract** — versioned, validated `GameProjectSpec` is the only cross-engine data contract. Prompt parsing, constraints, seed, generator decisions, asset references, scene graph, FSM, physics, input, audio, HUD, budgets and provenance must be represented here.
3. **Generation planner** — deterministic Tier-0 planner owns required/forbidden constraints, normalization, budget policy and output schema. Model suggestions are optional, bounded, schema-validated and never execute code or tools.
4. **Web runtime adapter** — maps the canonical contract to Canvas2D/WebGL/WebAudio and browser input. It must not independently reinterpret the prompt.
5. **Native adapter** — maps the same contract to Kotlin/Compose/portable C99. Platform-specific capabilities are negotiated, not silently assumed.
6. **Prototype adapter** — port only independently verified algorithms behind the canonical interfaces; do not run a second simulation or duplicate state store in production.
7. **Asset pipeline** — catalog metadata, license/provenance, dimensions, hashes, content sniffing, size budgets, deduplication and quarantine are mandatory before import.
8. **Knowledge pipeline** — references are discovered, pinned, license-reviewed, summarized, tested and versioned. Learning creates reviewable knowledge patches; it never silently rewrites production code or trusts arbitrary web content.

## Required cross-engine contract

- `schemaVersion`, `projectId`, `prompt`, `normalizedConstraints`, `seed`, `generationId`, `engineTargets`.
- `world`: dimension/projection/camera, biome, map/level graph, tile/atlas references and deterministic layout parameters.
- `actors`: stable IDs, archetypes, rig/sprite references, animation state graph, abilities and bounded attributes.
- `gameplay`: genre, core loop, objectives, progression, enemy/encounter rules, moves/combos, difficulty and win/loss states.
- `physics`: fixed timestep, collision shapes, gravity, mass, friction, restitution, CCD and explicit simulation limits.
- `controls`: touch, keyboard and gamepad action maps with accessibility settings.
- `presentation`: HUD/UI tokens, screen flow, camera, transitions, loading and localization.
- `audio`: BGM/SFX/ambience/voice cues, concurrency caps and lifecycle ownership.
- `resources`: texture/audio/mesh budgets, atlas pages, compression metadata, LOD, streaming and cache policy.
- `validation`: required/forbidden checks, compatibility report, security findings, performance budget and provenance.

All adapters must reject unknown schema versions, non-finite numbers, invalid references, duplicate IDs, excessive collection sizes and out-of-budget resources before allocating runtime objects.

## Variation and reproducibility policy

- An explicit seed reproduces the same project byte-for-byte after canonical serialization.
- Without an explicit seed, each generation receives a fresh cryptographically random 32-bit seed when available, with a documented fallback.
- Derive independent named sub-seeds from `(rootSeed, subsystem, stableEntityId)` so adding a sound effect does not reshuffle map generation.
- Generate meaningful variations across character silhouette/archetype/gear, world layout/biome, tiles/atlas, encounter composition, mechanics/moves, camera, HUD composition, music motifs and SFX parameters.
- Preserve every positive and negative user constraint. Randomization may only operate inside allowed option sets; it must not override explicit requirements.
- Store root seed, sub-seeds, generator version, schema version and source catalog revision in every project.

## Performance, reliability and security gates

- Fixed-step simulation with bounded catch-up; no unbounded loops, entity arrays, queues, particles, audio voices, caches or asset downloads.
- Pause RAF, audio and background work on page hide/unmount; cancel listeners, timers, workers and object URLs on disposal.
- Guard storage quota and malformed saves; validate before parse/allocate, cap payload sizes, use atomic writes/versioned migrations.
- No API secrets in browser bundles, service workers, project exports or mobile assets. No remote code evaluation or execution of model output.
- Treat prompts, imported files, MCP responses and external assets as untrusted. Validate schemas, origins, MIME/content signatures, byte limits, hashes and permissions; quarantine unknown assets.
- Use WebGL only when supported; maintain Canvas2D fallback and mobile eco budgets. Never claim FPS, RAM, thermal or battery improvements without reproducible device measurements.
- CI must run lockfile install, lint/typecheck, unit/property/fuzz tests, production build, browser smoke, submodule pin checks and Android/portable-core workflows independently.

## Current verification boundary

- Web repository main commit: `e13f813a25ea37d8db52f24262233bc9e2373164`; combined status currently exposes no commit status entries. The repository CI workflow defines npm ci, lint, focused TypeScript tests, production build, service-worker syntax and manifest JSON validation; those checks are not proven green by an empty status response.
- Native repository main commit: `e44f478eff4e7e67db396d9de42c6bf3c442bbb5`; latest visible Android check run is successful, but other historical/cancelled runs exist and Vercel status checks report build-rate-limit failures.
- Native PR #45 (RUN56) remains open, not merged. It reports JVM tests, debug APK and portable C99 sanitizer checks as passing in its PR description; release assembly and physical-device validation remain outstanding. Do not pin an unmerged branch as production.
- Prototype repository has two commits and no root LICENSE surfaced in its tree. Its README describes a 60 Hz prototype; this is not evidence of a measured 60 FPS result on target phones.
- No browser/device benchmark or full three-repository end-to-end integration was executed in this inventory pass.

## Safe migration sequence

1. Keep the canonical web app as the parent repository and pin all upstreams.
2. Add contract/schema tests and adapters in isolation; do not duplicate production runtime ownership.
3. Port only license-cleared, benchmarked algorithms from the prototype.
4. Connect native through a versioned export/import contract and compatibility tests.
5. Run cross-engine golden fixtures using identical project specs and seeds.
6. Add browser automation, Android JVM/build, portable C99 sanitizers, fuzzing and device test evidence.
7. Consider flattening any submodule only after legal review, history/provenance mapping, dependency conflict analysis and size/binary deduplication.
8. Merge to `main` only after required CI is green and all conflicts/regressions are resolved.
