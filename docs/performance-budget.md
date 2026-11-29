# MUNGIL performance and portability contract

This document is an engineering policy, not a claim that every target has already been benchmarked.

## Device tiers

- **Eco (default for unknown/low-end devices and 4 GB RAM class):** target 30 FPS; DPR cap 1.25; reduced particles; no expensive blur/shadow effects.
- **Mid:** target 45 FPS in power-save mode or 60 FPS otherwise; DPR cap 1.6.
- **HD:** target 60 FPS; DPR cap 2.0. High settings must remain user-overridable.
- Hardware hints such as `navigator.deviceMemory` and `hardwareConcurrency` are coarse and may be absent. They are heuristics, not a substitute for runtime frame-time and memory measurements.

## Runtime rules

1. Use a fixed simulation timestep for physics/gameplay; render independently and cap catch-up steps to prevent a spiral of death.
2. Treat frame time as a rolling/EMA signal. Apply hysteresis to dynamic resolution; never oscillate quality every frame.
3. Pause simulation and audio work when hidden or paused. Resume with a reset clock so background time is not simulated as a huge frame.
4. Prefer object reuse, bounded pools, culling, instancing/batching and lazy asset loading over unbounded allocations.
5. Keep the first screen and core 2D experience independent of optional 3D, AI, audio and remote services.
6. Feature-detect capabilities. WebGPU is optional; WebGL2 is a progressive renderer target; Canvas 2D remains the compatibility baseline until a real GPU renderer is implemented and tested.
7. Use glTF 2.0 for interchange. Offer KTX2/Basis Universal textures only when a tested transcoder and supported GPU format are available; retain PNG/JPEG fallbacks.

## Persistence and offline

- Local saves must report actual write success; quota/security errors must not be reported as successful saves.
- Checksums detect accidental corruption/tampering but are not cryptographic authentication.
- Browser storage is best-effort by default. Export/backup is required for user-critical projects; request persistent storage only when appropriate.
- Service worker caches same-origin app shell/static assets only, uses bounded entries, never intercepts cross-origin/API requests, and must not block startup if registration fails.
- Use IndexedDB for larger project documents/assets; do not move large payloads into synchronous localStorage.

## Build and validation gates

Required on each PR: TypeScript validation, deterministic runtime unit tests, production build.
Before release: test fresh install/update/offline reload, save/load/export/import, keyboard/touch input, reduced-motion and accessibility, browser fallback, Android WebView/native shell, and real-device memory/frame pacing.

## Reference baselines

- WebGPU availability and secure-context requirements: MDN WebGPU API.
- PWA offline behavior and service worker lifecycle: MDN Offline and background operation.
- Browser storage eviction and persistence: MDN Storage quotas and eviction criteria.
- Fixed timestep and solver trade-offs: Rapier integration parameters.
- Deterministic simulation constraints: Rapier determinism guide.
- Android startup/runtime optimization: Android Baseline Profiles and performance measurement.
- Build graph and lazy-loading performance: Vite performance guide.
- ECS/data-oriented separation: Bevy ECS documentation.

## Known gaps

- The current project still needs a production GPU renderer; feature support must not be confused with implemented support.
- The web studio still needs IndexedDB-backed project storage and explicit import/export recovery UX.
- Native Android compatibility, build and physical-device benchmarks are a separate release gate.
- Install icons in the correct PNG dimensions and browser install-prompt behavior require a dedicated asset/UX pass.
