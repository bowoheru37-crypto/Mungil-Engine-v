# Mungil Engine V7 — Bowo: Guardian of Light (React Web)

React + TypeScript + Vite + Tailwind CSS rewrite of **Mungil Engine V7**, optimized for low-entry mobile and desktop browsers (target 30–60 FPS, bounded pools and reusable fixed-step buffers (allocation reduction; not zero-GC guaranteed)).

## Features
- **3-Chapter Action RPG (`Bowo: Penjaga Cahaya`)**: Play Desa Fajar, Jembatan Badai, and Menara Kala (3-phase Boss Kala) with customizable Virtual Joystick, keyboard bindings (`WASD`/Arrows, `Space`, `J`/`K`/`L`/`H`), Dash Parry, Burst, coyote time, and 16 playable genre templates.
- **12 Studio Tabs**: Play, Scene & Physics Inspector (6 presets, drag-and-drop Box/Circle/Polygon collision editor, Keep-World grouping), AI & Local 16-Action Tool Bridge (MCP transport pending), Qolbu Arena AI (Solo Coach, Co-Play Companion, VS Boss Kala), Asset Manager (2 MB LRU + 16x16 Pixel & 12x8 Tilemap editors), Procedural Generators (Character 3D-Stack, Low-Poly 3D Mesh `.obj`/`.gltf`, Music Tracker, SFX/TTS+SRT/VTT, Cutscene, Terrain, Complete Game Forge), Touch Controls & Accessibility (Dark/Light/High Contrast, 5 languages), 12 Art Styles + Palette/Shader editor, Bytecode VM + No-Code Event Sheet + 25 Validators + 8-Stage Security Audit, AI Skills (`CLAUDE.md`, `GEMINI.md`, etc.), Offline 3-Slot+Auto Saves (`localStorage` with FNV-1a checksum & v6.1->v7.0 migration), and File Export (`JSON`, `MPAK7` RLE `.pak`, Standalone `HTML`, Android SDK target config).
- **Zero-KB Procedural Audio**: Web Audio API 3-channel chiptune tracker, stereo-panned SFX synthesizer, and Web Speech API dubbing.

## Development & Build
```bash
npm install
npm run dev
npm run lint
npm run build
```

## Game Forge scope

The current Forge is an offline rules pipeline with seeded procedural generation. Its six named stages are orchestration/reporting stages, not autonomous LLM agents, and it makes no remote model or paid API calls. The in-app 16-action tool bridge is not yet a network MCP server or MCP transport. It produces a game blueprint plus procedural asset specifications. The generated bundle can be exported as JSON. Seeded character sprites, music and SFX vary between default builds, while the explicit seed enables reproducible builds. Map/tile/runtime HUD and controller variation are not yet fully wired into a complete playable export. Complete standalone game assembly and generic website generation remain separate capabilities and must not be inferred from the blueprint alone.

## RUN48 seeded world variation

The feature branch `feature/run48-seeded-world-variation` adds a deterministic world-recipe contract to generated blueprints: biome, map layout, tileset, terrain pattern, route pattern, bounded map dimensions, unique landmarks and a compact tile-row grid with a guaranteed spawn-to-goal corridor. Explicit biome/layout requirements take priority over seeded variation. Enemy and collectible exclusions are also applied to blueprint prefabs and matching gameplay rules.

This is blueprint-level generation only. A world-to-runtime adapter, complete playable tile/terrain assembly, browser end-to-end validation and physical low-end-device profiling remain separate release gates. See `docs/RUN48_SEEDED_WORLD_VARIATION.md`.

## Verification and platform limits

The production GPU renderer, IndexedDB-backed project storage, and explicit project backup/restore workflow remain future work. Native Android compatibility and physical itel A70 benchmarks require separate validation. Canvas 2D is the compatibility renderer; WebGL2/WebGPU must not be represented as production-ready until implemented and tested.

## RUN47 reliability and variation update

- Repeated identical prompts receive fresh session-unique procedural seeds by default; pass an explicit seed to AiMcpAgent.runMultiAgentGameForge when exact replay is required. Common English/Indonesian negation and explicit 2D / 2.5D / 3D dimension selection are recognized in the bounded blueprint keyword extractor.
- Save JSON imports are rejected above 512 KiB before FileReader allocation. New save version 7.1 checksums cover the complete canonical payload; valid 7.0 saves are migrated and storage failures are reported.
- Static PWA assets use cache-first retrieval after the first successful fetch to avoid unnecessary network wakeups; cache admission and trimming remain bounded. Idle game screens poll at 10 Hz, hidden documents back off, and fixed-step input/event buffers are reused.
- Multiplayer WebSocket ingress is bounded by a 4 KiB frame limit, same-origin/explicit production Origin allowlist, 64 connections, 16 active rooms, a per-connection token bucket, a 30-second heartbeat, and a 128 KiB outbound backpressure threshold.
- The bootstrap now handles a missing root element without a null assertion. Procedural mesh exports now include embedded glTF 2.0 position/normal/index buffers and accessors instead of placeholder metadata. Audio nodes and MediaRecorder streams are explicitly released; background audio is suspended and photo previews use revocable Blob URLs.

These are code-level safeguards, not evidence of physical-device thermal, memory, or ANR measurements. The server still has no user authentication; room codes are coordination identifiers, not secrets. Configure ALLOWED_WS_ORIGINS as a comma-separated list of exact production origins when deploying behind a proxy.
