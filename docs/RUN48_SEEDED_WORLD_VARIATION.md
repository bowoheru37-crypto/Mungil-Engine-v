# RUN48 — Seeded World Variation & Prompt Fidelity

Date: 2 December 2026
Repository: bowoheru37-crypto/Mungil-Engine-v
Base: main at e13f813a25ea37d8db52f24262233bc9e2373164
Branch: feature/run48-seeded-world-variation

## Scope

This patch adds a deterministic world-recipe contract to the existing React/Vite generator. It does not change the frontend layout, introduce a rendering framework, add a network dependency, or modify the separate native Android/C99 project.

## Changes

- Added `GeneratedWorldVariationSpec` to the canonical blueprint type.
- Added a bounded, deterministic seeded world recipe: biome, map layout, multiple tileset variants, terrain pattern, route pattern, 32–48 tile width, 20–32 tile height, dimension-aware tile size, three unique landmarks and a compact tile-row grid.
- Tile rows include a wall boundary, floor, hazard/decor cells, spawn and goal markers, a solid-tile legend, and a guaranteed horizontal route corridor.
- Explicit biome and layout phrases take precedence over seeded creative choices. Unspecified world attributes vary with the seed.
- Integrated the world recipe into `generateCompleteGameBlueprint`.
- Added role-level prompt exclusion checks. Explicit enemy exclusions remove enemy prefabs and enemy-defeated rules; explicit collectible exclusions remove pickup prefabs and shard-collection rules.
- Added multiple seeded tileset variants per biome and bounded map/terrain/route variation.
- Added negation-aware biome/layout extraction so a negative world phrase does not become a positive requirement.
- Filtered excluded enemy/pickup roles from prefabs, matching gameplay rules and conflicting quest descriptions during initial generation and refinement.
- Kept the world-recipe dimension and tile-size metadata synchronized when a refinement changes the requested render dimension.
- Added tests for deterministic replay, different-seed variation, explicit biome/layout precedence, tile diversity, tile-grid bounds/route corridor, negative world phrases, 2D/2.5D contract preservation, and enemy/collectible exclusions, including refinement-time changes.

## Important boundary

The new world recipe is blueprint metadata, not proof that every generated tile, terrain mesh, map chunk, collision layer or level is already rendered or playable. The current playable application still needs a world-to-runtime adapter and end-to-end export tests before these properties can be described as implemented gameplay. Explicit 2D/2.5D/3D requests must continue to pass capability validation; unsupported runtime features must fail closed with a clear warning rather than silently downgrade.

The exclusion parser is deliberately bounded. Complex nested clauses, exceptions and pronoun scope still require parser expansion and contradiction tests. The source prompt remains authoritative.

## Verification plan

CI must run the repository's existing Node 22 workflow:
1. `npm ci`
2. `npm run lint`
3. `npx --yes tsx --test src/engine/*.test.ts`
4. `npm run build`
5. Service-worker syntax and web-manifest validation.

Do not claim a test/build gate passed until the workflow reports success. No physical itel A70 thermal, battery, memory or sustained-FPS result is claimed by this patch.

## Local AI knowledge governance

The safe discovery, deduplication, license-provenance, claim-extraction, capability-mapping, sandbox, validation and promotion workflow is documented in `docs/LOCAL_AI_KNOWLEDGE_GOVERNANCE.md`. It deliberately separates retrieval-based knowledge updates from model training and from unattended code modification. The current website Forge remains an offline rules pipeline; no autonomous web crawler, self-training model or remote MCP service is claimed.

## Curated technical references

### Scene, gameplay and rendering architecture
- Phaser 4 documentation: https://www.phaser.io/oss/docs
- Phaser scene lifecycle and scene isolation: https://docs.phaser.io/phaser/concepts/scenes
- MDN Page Visibility API: https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
- MDN WebGL best practices: https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices

### Asset and 3D interchange
- Khronos glTF 2.0 specification: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
- Khronos glTF registry and extension registry: https://registry.khronos.org/glTF/
- Kenney CC0 asset license FAQ: https://kenney.nl/support
- Poly Haven CC0 license: https://polyhaven.com/license
- ambientCG CC0 license: https://docs.ambientcg.com/license/
- OpenGameArt license FAQ: https://opengameart.org/content/faq
- MDN AudioContext suspend/resume/close: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/suspend

### Security, storage and network
- OWASP HTML5 Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html
- OWASP Content Security Policy Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- OWASP WebSocket Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html

### Android low-memory runtime
- Android WebView memory management and diagnosis: https://developer.android.com/develop/ui/views/layout/webapps/manage-webview-memory
- Android WebView process and renderer memory guide: https://developer.android.com/topic/performance/memory/guide/webview-memory
- Android WebView lifecycle and renderer termination handling: https://developer.android.com/develop/ui/views/layout/webapps/managing-webview

## Next engineering gates

1. Wire the world recipe into the actual map/tile/terrain builder and playable HTML export.
2. Add scene graph, tile collision, spawn validation, path connectivity and unreachable-objective tests.
3. Extend the canonical contract to character archetype/rig, animation state graph, HUD layout, input mapping, physics parameters, BGM/SFX cues and dialogue graph.
4. Add explicit parser support for negation scope, exceptions and conflicting requirements.
5. Add property/fuzz tests for prompt size, Unicode, malformed import payloads, seed edge cases and generated geometry budgets.
6. Run browser interaction, PWA offline/update, repeated import/export and memory-lifecycle tests.
7. Verify WebSocket authentication/authorization before public multiplayer use; Origin validation and rate limits are not authentication.
8. Profile both Android host and WebView renderer on the physical target device before asserting ANR/OOM/thermal improvements.

## Status

Engineering Gates 1–5 are implemented in code:
- `buildRuntimeWorldLayoutFromVariation` and `validateWorldVariationPlayability` (`src/engine/proceduralWorld.ts`) materialize `GeneratedWorldVariationSpec` into playable `GameWorld` platforms/hazards/spawn/gate/pickups with BFS start-to-goal reachability verification and prompt exclusion enforcement.
- Precomputed biome shading LUTs (`getBiomeTileShadingLut`) and cardinal auto-tile bevels (`computeCardinalAutoTileMask`) are wired into `src/canvas/gameCanvasRenderers.ts`, alongside seeded `landmarks` and `hazards` rendering.
- Standalone HTML5 export (`buildStandalonePlayableHtml`) now serializes seeded `worldVariation` layouts and dedicated playable Hybrid Racing tracks.
- 50-case property/fuzz seed tests, BFS reachability tests, and `GameSimulation` runtime integration tests cover Unicode seeds, exclusions, and racing HUD telemetry.
- Gates 7–8 (authenticated public WebSocket multiplayer and physical Itel A70 WebView/Android profiling) remain deferred until backend auth and physical-device test runs exist.
