# RUN48 — Seeded World Variation & Prompt Fidelity

Date: 2 December 2026
Repository: bowoheru37-crypto/Mungil-Engine-v
Base: main at e13f813a25ea37d8db52f24262233bc9e2373164
Branch: feature/run48-seeded-world-variation

## Scope

This patch adds a deterministic world-recipe contract to the existing React/Vite generator. It does not change the frontend layout, introduce a rendering framework, add a network dependency, or modify the separate native Android/C99 project.

## Changes

- Added `GeneratedWorldVariationSpec` to the canonical blueprint type.
- Added a bounded, deterministic seeded world recipe: biome, map layout, tileset, terrain pattern, route pattern, 32–48 tile width, 20–32 tile height, dimension-aware tile size and three unique landmarks.
- Explicit biome and layout phrases take precedence over seeded creative choices. Unspecified world attributes vary with the seed.
- Integrated the world recipe into `generateCompleteGameBlueprint`.
- Added role-level prompt exclusion checks. Explicit enemy exclusions remove enemy prefabs and enemy-defeated rules; explicit collectible exclusions remove pickup prefabs and shard-collection rules.
- Added tests for deterministic replay, different-seed variation, explicit biome/layout precedence, 2D/2.5D contract preservation, and enemy/collectible exclusions.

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

## Curated technical references

### Scene, gameplay and rendering architecture
- Phaser 4 documentation: https://www.phaser.io/oss/docs
- Phaser scene lifecycle and scene isolation: https://docs.phaser.io/phaser/concepts/scenes
- MDN Page Visibility API: https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
- MDN WebGL best practices: https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices

### Asset and 3D interchange
- Khronos glTF 2.0 specification: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
- Khronos glTF registry and extension registry: https://registry.khronos.org/glTF/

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

Source and regression-test changes are committed on the feature branch. CI, browser interaction, actual playable world assembly and physical-device profiling remain pending.
