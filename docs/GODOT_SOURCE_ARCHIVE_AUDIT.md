# Godot source archive audit and MUNGIL adoption plan

## Decision

**Do not vendor or compile this archive as a Godot engine.** Treat it as an architectural reference only. MUNGIL is a React + TypeScript + Vite browser engine; the archive is a partial native C++ engine source tree and cannot be dropped into that runtime without a separate native/WASM port, complete upstream provenance, dependency closure, and a supported build pipeline.

## Archive identity and integrity

- Uploaded file: `Compressedfile.zip`
- SHA-256: `575c14bd2e684150769523d71845df1789e7e126aa67417625d272599077938d`
- Entries: 1,868 files; uncompressed payload: 28,502,493 bytes (~27.2 MiB)
- File mix: 810 `.h`, 692 `.cpp`, 105 `.glsl`, 101 `.svg`, 71 `.inc`, 10 `.py`, plus small data/resource files.
- Only top-level directories: `core/`, `scene/`, `servers/`.
- Godot copyright and MIT license notices appear in source headers. No root-level upstream manifest, Git metadata, release tag, commit hash, or complete license/attribution bundle was present in the archive.
- Exact Godot version and source revision are therefore **unverified**.

## Completeness and build blockers

The archive omits essential upstream build and dependency roots, including:

- `SConstruct` and other repository-level build/configuration files
- `modules/`, `platform/`, `drivers/`, and `thirdparty/`
- `editor/`, `main/`, `tests/`, `doc/`, and `misc/`
- generated header `core/version_generated.gen.h`, included by `core/version.h`

Consequently, this archive cannot be configured, compiled, linked, or tested as a standalone Godot checkout. A successful C++ build must not be claimed.

## Relevant architecture mapped to existing MUNGIL modules

| Godot source area | Architectural idea | Existing MUNGIL integration point | Adoption decision |
|---|---|---|---|
| `core/object`, `core/templates`, `core/math` | Explicit object ownership, bounded data structures, reusable math primitives | `src/engine/qolbuCore.ts`, `architecture12Layers.ts` | Reuse concepts; keep TypeScript types and bounded pools |
| `scene/main`, `scene/2d/node_2d`, `scene/main/canvas_item` | Parent-child scene graph, local/world transforms, visibility propagation | `src/engine/sceneHierarchy.ts` | Adopt recursive transform propagation and cycle protection |
| `scene/2d`, `scene/3d`, `scene/resources` | Scene resources and renderer-independent scene data | `src/engine/gameSimulation.ts`, `src/canvas/gameCanvasRenderers.ts` | Keep simulation data independent from Canvas 2D drawing |
| `servers/rendering` | Rendering service boundary and backend separation | `src/canvas/gameCanvasRenderers.ts` | Preserve Canvas 2D compatibility path; do not claim a production GPU backend |
| `servers/physics_2d`, `servers/physics_3d` | Physics service, collider lifecycle, broad-phase/narrow-phase separation | `src/engine/sceneHierarchy.ts`, `qolbuCore.ts` | Keep current lightweight physics model; stage broad-phase improvements behind tests |
| `servers/audio` | Audio service lifecycle and resource cleanup | `src/engine/soundEngine.ts` | Preserve explicit suspend/cleanup and bounded generated inputs |
| `servers/navigation_2d`, `servers/navigation_3d` | Navigation as a separate service | Current simulation AI | No direct port; profile before adding pathfinding cost |

## Applied change

The existing `SceneHierarchy.updateEntityTransform` only propagated a transform to direct children. A nested child could therefore retain stale world coordinates when an ancestor moved, scaled, or rotated. The implementation on this branch now:

1. Builds a parent-to-children adjacency index once per edit.
2. Propagates world transforms recursively through descendants.
3. Preserves local position, scale, and rotation values.
4. Guards malformed cyclic parent links with a visited set.
5. Ignores non-finite inspector values by retaining the previous valid value.
6. Keeps the existing world-position and root-scale clamps.

This is a small MUNGIL-native adaptation of scene-graph transform semantics; no Godot C++ source was copied.

## Deliberately not imported

- No Godot C++ files, generated headers, shaders, or binary assets.
- No native renderer or physics backend claims.
- No new runtime dependency or package.
- No automatic conversion of Godot APIs into TypeScript.
- No changes to the existing UI, constructors, editor layout, or save format.

## Validation and release gates

- Add regression tests for nested transform propagation and non-finite input handling.
- Run the repository CI workflow: locked dependency install, TypeScript validation, engine unit tests, production Vite build, service-worker syntax, and manifest JSON validation.
- Review the PR diff and CI result before merge.
- Physical Android/itel A70 profiling remains a separate release gate; browser CI does not establish device FPS, memory, heat, battery, or ANR performance.

## Reproducibility

The archive hash above identifies the exact uploaded bytes. Before any future native/WASM integration, obtain a complete upstream Godot checkout or source archive with a verified release tag/commit and its complete license/third-party notices, then run dependency and build validation in an isolated branch.
