# Godot 4.8.0 RC archive review and MUNGIL adoption

Date: 3 December 2026
Repository: `bowoheru37-crypto/Mungil-Engine-v`
Target branch: `main`
Source attachment: `Compressedfile.zip` (Library duplicate name: `Compressedfile(1).zip`)

## Executive decision

Use the uploaded source as an architectural reference. Do not vendor it, compile it as a standalone Godot checkout, or add Godot C++/third-party dependencies to the React + TypeScript + Vite website.

This is a different archive from the earlier file reviewed in `GODOT_SOURCE_ARCHIVE_AUDIT.md`. The earlier report remains a historical audit of the earlier 1,868-file archive; it must not be reused as the inventory for this attachment.

## Archive identity and integrity

- SHA-256: `842a8f4cd789df1d35aad801c0285d5619d9a34687c7ee1ff7baf90d74fc9373`
- ZIP entries/files: 7,036
- Uncompressed file payload: 83,958,140 bytes
- Compressed file payload: 21,748,850 bytes
- ZIP CRC check: PASS (no corrupt entry reported)
- `version.py` declares Godot Engine 4.8.0, status `rc`.
- `README.md` describes Godot Engine and links to its MIT license.
- `SConstruct` is present.
- The archive has no Git metadata, verified commit SHA, or verified release tag. The version declaration is source metadata, not proof of upstream provenance.

## Completeness blockers

The archive contains these major source roots: `core/`, `drivers/`, `editor/`, `main/`, `misc/`, `modules/`, and `platform/`.

The following required roots/files were not present:

- `scene/`
- `servers/`
- `thirdparty/`
- `core/version_generated.gen.h`

The archive also does not include a root-level `LICENSE`, `COPYRIGHT.txt`, or complete third-party attribution bundle. Some individual files contain license notices, including `misc/logo/LICENSE.txt` and `modules/betsy/LICENSE.Betsy.md`; these do not replace a complete source and third-party license inventory.

Therefore, this archive is not a complete, reproducible Godot checkout. Do not claim that it can be configured, compiled, linked, or tested as the upstream engine. Do not treat the ZIP CRC pass as provenance or license verification.

## Architecture translated to MUNGIL

| Godot architectural pattern | MUNGIL target | Adoption |
|---|---|---|
| SceneTree / Node parent-child lifecycle | `src/engine/sceneHierarchy.ts` | Keep hierarchy explicit; recursively propagate transforms and guard cycles |
| Node2D local/world transform semantics | `SceneHierarchy.updateEntityTransform` | Preserve world-space child coordinates independently of viewport clipping |
| Resource ownership and reference lifecycle | `src/engine/assetVault.ts`, `storageRepository.ts` | Keep bounded ownership, pinning, eviction, cleanup and validated references |
| RenderingServer abstraction | `src/canvas/gameCanvasRenderers.ts` | Keep rendering backend behind the existing Canvas 2D compatibility boundary |
| Physics server separation | `sceneHierarchy.ts`, `qolbuCore.ts` | Keep collider and simulation contracts independent from rendering |
| Audio server lifecycle | `src/engine/soundEngine.ts` | Preserve user-gesture activation, suspend/resume and explicit release |
| Navigation server | Simulation AI | Keep optional and budgeted; do not add unprofiled pathfinding work to the default low-end path |
| Import/resource pipeline | AssetVault and generator validation | Validate type, dimensions, size, provenance and lifetime before promotion |

## Changes applied in this patch

The prior Godot-inspired scene-graph patch (PR #12) added recursive descendant propagation, non-finite inspector input rejection and cycle protection. This patch closes an additional correctness issue:

- Previously, each descendant world position was clamped to the editor viewport bounds (x 10..350, y 10..230).
- Viewport clipping is a rendering/editor concern, not a scene transform rule. The clamp could collapse distinct child positions at the edge and break local-to-world transform consistency.
- Descendant world coordinates are now allowed outside the viewport, with a finite numeric safety bound of ±1,000,000 to prevent pathological values.
- Root inspector movement retains its existing editor bounds.
- Added regression tests for off-canvas child transform preservation and malformed cyclic parent graphs.

No frontend layout, constructor, save format, dependency, or Godot source file is changed.

## Prompt-generator and runtime implications

The scene hierarchy remains an editor/runtime data structure. A generated blueprint or a Godot engine pattern label is not proof that a Godot-compatible runtime has been generated.

Keep these distinctions explicit in the generator:

- Blueprint metadata versus executable scene graph.
- Planned renderer/physics features versus connected implementations.
- Imported resource references versus validated, loaded assets.
- Scene graph transforms versus viewport clipping/culling.
- Engine compatibility profile versus actual export/runtime support.

Any new generated scene adapter must reconcile the original prompt, enforce exclusions, validate parent references and cycles, bound node/resource counts, and reject unsupported capabilities instead of silently downgrading them.

## Validation status

- Archive SHA-256 and ZIP CRC: PASS.
- Source inventory and declared version: inspected.
- TypeScript regression tests: PASS via GitHub Actions run `46940344273`.
- Full repository lint/build and PWA validation: PASS via GitHub Actions run `46940344273`.
- Browser interaction and generated-game export: not yet verified by this patch.
- Physical Android / itel A70 FPS, memory, heat, battery and ANR profiling: not performed.

## Next gates

1. CI passed on patch commit `22851d37c693615cb3dc466550b552bec82e5402` (run `46940344273`).
2. Run generated-project and editor interaction tests after CI.
3. Add scene document validation for duplicate IDs, missing parents, cycles, depth, node count and finite transform values.
4. Add resource lifecycle tests for import, reference, pin, eviction, dispose and failed-load cleanup.
5. Keep optional 3D backends behind explicit capability checks and device-tier budgets.
6. Obtain a complete upstream checkout with verified commit/tag and full license inventory before any future native/WASM experiment.

## Provenance boundary

This review is based on the uploaded ZIP bytes and repository source inspected on 3 December 2026. It does not establish upstream commit provenance, a successful Godot build, or physical-device performance.
