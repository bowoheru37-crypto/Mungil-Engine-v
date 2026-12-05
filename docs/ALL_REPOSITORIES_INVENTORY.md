# Full GitHub repository inventory and integration plan

Updated: 4 December 2026
Canonical umbrella repository: `bowoheru37-crypto/Mungil-Engine-v`.

## Scope & Unified Branch Integrations

The linked GitHub account search returned 15 repositories. All accessible public repositories and unmerged feature/fix branches were audited and selectively integrated into the canonical web engine (`Mungil-Engine-v` workspace), including:
- `Mungil-Engine-v` (`b0d5e78` + unmerged `feature/racing-contract-phase-a-20261203`, `feature/hybrid-3d-racing-spec-20261203`, `fix/godot-48-scene-transform-integrity-20261203`, and `feature/seeded-blueprint-variation`): deterministic Hybrid 3D racing physics/track/runtime contracts + Phases B–D playable vertical slice, multi-class garage/career, and perspective `Canvas 2D Hybrid` road renderer; Godot 4.8 off-canvas/cyclic transform bounds; and RUN48 seeded `worldVariation` runtime materialization, BFS playability validator, biome shading LUTs, and standalone HTML5 export.
- `MungilEngine` (`4c9e618` + `research/run77-npc-world-integration@29f307b` + scheduler commit `b4da011` / retreat commit `228ec27`): bounded `NpcWorldCommandQueue` (capacity `<= 128`, overflow rejection counter) and per-tick bounded NPC scheduler (`<= 64` visits) with home-anchor critical-HP retreat.
- `Mungil-engine-prompt-` (`e681adf`): Unicode whole-word prompt palette theme resolution (`getPromptPaletteTheme`) and golden-angle harmony generator.
- `LiteMber` (`a5270c5`): 4-bit cardinal auto-tile bitmask (`computeCardinalAutoTileMask`) for terrain/wall bevels.
- `SectIdle` (`05dcaeb`): sky `LinearGradient` `WeakMap` cache (`getCachedSkyGradient`) and Zero-GC compact number formatter (`formatCompactScore`).

Private or inaccessible repositories (`pocket-app-studio`, `asset-craft-studio`, `Saung-sholawat-Abah-Dahlan-`, `pijatrefleksiza`) remain isolated without anonymous access; `asset-craft-studio` and `pijatrefleksiza` remain quarantined due to tracked root `.env` files. Legacy README-only repositories (`mobiDev`, `idleSect-Web`) are reference-only.

## Inventory

| Repository | Size (GitHub units) | Domain | Decision |
|---|---:|---|---|
| Mungil-Engine-v | 1,933 | Web game prompt generator / Studio | Canonical root |
| MungilEngine | 155,646 | Kotlin Android + portable C99 engine | Optional native submodule |
| Mungil-engine-prompt- | 23 | JavaScript game prototype | Optional reference submodule |
| graphics-design-editor | 169 | Graphic/layout editor | Optional creative-studio submodule |
| pocket-app-studio | 182 | App builder | Optional creative-studio submodule |
| asset-craft-studio | 191 | Asset authoring | Quarantined submodule; tracked `.env` found |
| DevMber | 842 | Android development environment | Optional Android submodule |
| mobiDev | 0 | Legacy | README-only; reference only |
| Gengine | 8 | Engine reference | Minimal README/LICENSE repository |
| LiteMber | 6,205 | Web engine/editor | Optional engine submodule |
| T3d-Engine | 1,009 | Android 3D engine | Optional Android submodule |
| SectIdle | 5,766 | Idle game | Optional game submodule |
| idleSect-Web | 1 | Legacy | README-only; reference only |
| Saung-sholawat-Abah-Dahlan- | 10,111 | Separate private product | Private isolated submodule |
| pijatrefleksiza | 255 | Separate private booking product | Private isolated submodule; tracked `.env` found |

Repository size values are GitHub metadata units, not exact downloaded archive sizes. Revisions are pinned in `docs/repository-integration.json`.

## Security findings — action required

- `asset-craft-studio` has a tracked root `.env` file (413 bytes) in its public repository tree.
- `pijatrefleksiza` has a tracked root `.env` file (361 bytes) in its private repository tree.
- File contents were deliberately not copied into this report. Presence alone does not prove that the files contain live credentials; treat them as potential secret exposure until reviewed.
- Review the files in the repository's own secure environment, rotate/revoke any real tokens or credentials, replace tracked values with placeholders, remove the files from Git history if necessary, and add `.env*` ignore rules while allowing `.env.example`.
- Do not initialize or execute the quarantined asset-craft submodule in CI or local builds until the secret review is complete.
- Do not move either private product's data/assets into the public game-generator repository.
- Most repositories have no root-level LICENSE surfaced in the inspected trees. A `LICENSE` inside a nested imported folder does not license the entire repository. Confirm ownership and per-path license provenance before copying code, assets, fonts, models or media into the root project.

## Integration boundaries

- **Canonical project contract:** define one versioned `GameProjectSpec` and schema validators in the root TypeScript project. The schema is the only shared interchange boundary; it must cover prompt constraints, seed provenance, genre, dimensions, camera, world/level graph, tile/atlas references, actors/rigs/animations, mechanics/moves, physics, state machines, input, HUD/UI, audio, loading, compression, resource budgets and export targets.
- **Web runtime:** root React/Vite/PWA owns browser UI, Canvas2D/WebGL selection, WebAudio lifecycle, touch/keyboard/gamepad input and web export.
- **Native runtime:** MungilEngine owns Kotlin/Compose, Android lifecycle, portable C99 and native storage. Add a versioned adapter to the canonical spec; do not copy Kotlin constructors into TypeScript or duplicate simulation state.
- **3D and engine references:** T3d-Engine, LiteMber and Gengine remain optional references. Extract algorithms only after license review, API comparison, performance measurement and regression tests.
- **Creative tools:** graphics-design-editor, pocket-app-studio and asset-craft-studio are authoring tools, not runtime dependencies. Integrate via versioned import/export APIs and asset metadata.
- **Game references:** SectIdle is a game-specific reference, not a global engine dependency.
- **Private products:** Saung and pijatrefleksiza remain isolated. No cross-product data, secrets, user records or deployment credentials enter the public game generator.
- **Legacy:** mobiDev and idleSect-Web are retained without assuming they contain a complete buildable application.

## Generation uniqueness and correctness

1. Explicit seed + generator version + schema version + catalog revision must reproduce the same canonical output.
2. Missing seed creates a fresh secure random seed per generation.
3. Derive independent sub-seeds by stable labels (world, level, actor, tiles, animation, audio, HUD, encounter) so changing one subsystem does not reshuffle unrelated outputs.
4. User requirements and negative constraints are hard constraints. Randomness only chooses within allowed sets.
5. Variation must change meaningful structures, not merely palette or random IDs: character silhouette/kit, world topology, biome/tiles, encounter mix, mechanics, movement/combo patterns, camera, UI composition, music motifs and SFX.
6. Every generated project stores seed provenance and generation decisions; a shared project link stores the seed for deterministic replay.
7. Use property-based and golden-fixture tests to prove constraints are preserved and explicit-seed output is stable.

## Operational rules

- Keep submodules optional; do not recursively fetch the 155 MB native repository for web-only work.
- Pin exact commits. Update pins only with a reviewable PR and upstream test evidence.
- No duplicate runtime loops, constructors, stores, caches, audio managers or asset loaders without an explicit adapter boundary.
- No unbounded arrays, queues, event listeners, timers, workers, asset downloads or audio voices.
- Validate imports before allocation; enforce MIME/content sniffing, byte limits, hashes, licenses, origins and quarantine.
- Treat LLM/MCP/web results as untrusted data. Model output may suggest a validated spec patch, never execute code or invoke tools automatically.
- CI must separately verify web, Android, portable C99 and optional submodule integration. Physical-device FPS/RAM/thermal/battery claims require measured device runs.

## Checkout

```bash
git clone https://github.com/bowoheru37-crypto/Mungil-Engine-v.git
cd Mungil-Engine-v
git submodule status
# Initialize only the component required for the task:
git submodule update --init integrations/prompt-prototype
git submodule update --init integrations/android-native
```

Private submodules require a GitHub identity with access. Avoid `--recurse-submodules` on low-storage/mobile environments; fetch modules selectively.
