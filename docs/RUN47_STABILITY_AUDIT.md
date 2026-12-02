# RUN47 — Workspace Reliability & Generator Variation Audit

Date: 2 December 2026
Repository: bowoheru37-crypto/Mungil-Engine-v
Base: main at 4780682038ab50f3a8e42b5be4f191c85c19c08d
Branch: chore/run47-stability-variation

## Scope

This change set targets the active React/Vite web workspace. It does not modify the separate native Android/C99 repository. No source archive from the reconstructed RUN45/RUN46 workspace is copied over this repository: the architectures differ, and the live website's current source is under src/engine.

## Findings and changes

### Generator repeatability and prompt fidelity

Findings: runMultiAgentGameForge() derived its seed solely from the normalized prompt, making identical prompts reuse the same seed. The blueprint extractor also used positive substring matches, so a negative requirement such as “not 3D” or “voxel art is not used” could still be interpreted as a positive feature.

Changes: default generation now uses a fresh browser-crypto seed and increments a session-local seed sequence for subsequent builds. The optional seed preference preserves deterministic replay. A bounded clause-aware keyword matcher now respects common English/Indonesian prefix and postfix negations, punctuation boundaries and contrast words, and explicit 2D / 2.5D / 3D selection has correct precedence. Regression tests cover repeated-prompt variation, explicit-seed replay, negative features and dimension selection.

Boundary: variation only affects properties actually derived from the seed. It does not make unsupported renderer features, assets, or gameplay systems appear automatically. Explicit user requirements must remain higher priority than random variation; future parser work must continue to pin dimensions explicitly requested by the prompt.

### Import memory safety

Finding: the shell passed a selected file directly to FileReader without checking its size first.

Change: reject empty and greater-than-512-KiB save files before reading them. The limit matches the asset quarantine's default Eco import budget. The store's own JSON/schema/checksum validation remains the authoritative acceptance gate.

### PWA cache and mobile efficiency

Finding: the previous static-asset strategy started a network refresh for every cache hit, even when it immediately returned the cached response. That creates avoidable radio/network wakeups and background work on mobile.

Change: static assets now use cache-first retrieval. Cache admission checks same-origin response URLs and a declared content length bounded by 2 MiB. Cache trimming reads metadata sequentially and retains the 32-entry / approximate 24-MiB budget. Navigation responses are cached only when they pass the same admission gate.

Boundary: Cache API quota remains browser-controlled. Approximate byte accounting is not a guarantee of actual disk usage. Offline install/update needs real browser verification.

### Multiplayer availability and ingress safety

Findings: the server had a frame-size limit and per-player input cooldown, but no global connection/room caps, Origin validation, heartbeat reclamation, or outbound backpressure control. Boolean action flags accepted truthy strings.

Changes:
- WebSocket frame cap reduced to 4 KiB.
- Production WebSocket handshakes require same-host Origin or an exact ALLOWED_WS_ORIGINS allowlist entry.
- Maximum 64 concurrent peers and 16 active rooms.
- Per-connection token bucket allows a burst of 120 frames and refills at 120 frames/second.
- 30-second ping/pong heartbeat terminates stale peers.
- Outbound buffers above 128 KiB close slow consumers with code 1013.
- Room simulation timer sleeps when there are no active rooms.
- Non-boolean attack / dash values are treated as false.
- Room transition cleanup clears the old session membership even if the new room is full.

Boundary: this multiplayer prototype still has no user authentication or authorization. Room codes are not secrets and must not protect private data or privileged operations. Origin checks mitigate browser-origin abuse but are not a substitute for authentication, TLS, or server-side authorization. Deploy behind HTTPS and configure the exact origin allowlist.

### Save integrity and storage failure reporting

Finding: save version 7.0 used a checksum over only a subset of the save fields, the loader returned checksum-invalid data, and saveSlotLocal reported success even when localStorage.setItem failed or storage was unavailable.

Changes:
- New saves use version 7.1.0 and a canonical, key-order-independent checksum over the complete payload (including world state, style, kills and consumables).
- Valid 7.0 saves are migrated to 7.1; legacy checksum compatibility is retained only for that migration path.
- Invalid checksum saves are rejected by loadSlotLocal and importSaveJson.
- localStorage writes return actual success/failure; invalid save-slot identifiers and quota/security errors no longer report false success.
- Save imports remap their checksum to the target format through the version migration path before persistence.

Boundary: this checksum detects accidental corruption and inconsistent data; it is not cryptographic authentication. Local storage is user-controlled and must never be treated as trusted authorization data.

### Runtime idle and allocation pressure

Finding: the game loop kept requesting animation frames while on title, pause, victory and game-over screens, and allocated temporary input/config/event arrays plus Gamepad arrays each frame.

Changes:
- Playing mode retains requestAnimationFrame; idle screens poll at 10 Hz; hidden documents stop simulation/input polling and back off to 500 ms.
- The fixed-step simulation accepts a reusable event buffer.
- Frame config, input and event buffers are reused instead of recreated per frame.
- Gamepad lookup now scans the GamepadList without Array.from allocation.

Boundary: simulation subsystems and renderers can still allocate. This is allocation reduction, not a zero-allocation or zero-GC guarantee.

### 3D mesh export validity

Finding: generated glTF JSON described a mesh but did not contain valid POSITION accessors, index buffers or buffer views, so it was not a loadable glTF 2.0 geometry asset.

Change: the mesh generator now emits a self-contained glTF 2.0 JSON asset with embedded binary data URI, POSITION and index accessors, buffer views, bounds and a PBR material. A regression test validates the structure and binary lengths.

Boundary: this fixes the mesh file structure only. It does not implement a complete real-time 3D renderer, skeletal animation, texture pipeline, or production GLB export.

### Audio and capture lifecycle

Findings: short-lived oscillator/gain/panner nodes were not explicitly disconnected after playback; the AudioContext remained running after the page moved to the background; MediaRecorder capture streams were not guaranteed to stop on unmount; photo capture used a large base64 data URL.

Changes:
- Oscillator end events disconnect oscillator, gain and optional panner nodes.
- Background visibility suspends the AudioContext; foreground playback resumes it only when a sound is requested.
- MediaRecorder tracks and timers are stopped on completion or component unmount.
- Photo capture uses Blob-backed object URLs and revokes them when replaced or unmounted.

### Bootstrap safety

The React entry point now handles a missing root node with a visible fallback rather than relying on a non-null assertion.

## Regression coverage added

- Same prompt -> distinct default seeds and different procedural blueprints.
- Explicit 2D / 2.5D / 3D and negative camera/style/weather/physics terms are parsed without turning exclusions into positive requirements.
- Generated glTF 2.0 includes a valid embedded buffer, buffer views, accessors and indexed triangle primitive.
- Save version 7.1 checksum covers the full payload; valid 7.0 saves migrate; quota failure, mismatched slot IDs and oversized payloads are rejected.
- Explicit seed -> deterministic blueprint, character, track and SFX replay.
- Movement inputs reject NaN/Infinity and clamp to the unit interval.
- Attack/dash accept only actual booleans.
- Room code and player-name normalization remain bounded.

## CI / validation status

The PR workflow runs:
1. npm ci
2. npm run lint
3. npx --yes tsx --test src/engine/*.test.ts
4. npm run build
5. Service-worker syntax and web-manifest JSON validation.

The new branch has not yet been reported as CI-green at the time this audit was written. Do not claim these checks passed until GitHub Actions reports success.

## Remaining release gates

- Run browser interaction tests and inspect console/network errors.
- Verify the PWA install/update/offline path with a real browser.
- Test repeated import/export, project switching, background/foreground, MediaRecorder interruption and tab switching while recording memory.
- Profile both WebView host and renderer process; dumpsys meminfo on the host alone is insufficient for WebView memory diagnosis.
- Test on physical itel A70 for sustained frame pacing, memory pressure, battery and thermal behavior.
- Review WebSocket authentication, room ownership, reset authorization, rate limits, and denial-of-service protections before public multiplayer deployment.
- Add a strict Content Security Policy and review all external resource origins before production deployment.
- Do not enable local LLM/WebGPU or claim production 2.5D/3D rendering until supported capability checks, fallback paths and device profiling exist.

## Reference guidance

- Android WebView memory and lifecycle diagnostics: https://developer.android.com/develop/ui/views/layout/webapps/manage-webview-memory
- Android WebView process and renderer memory diagnostics: https://developer.android.com/topic/performance/memory/guide/webview-memory
- OWASP HTML5 security: https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html
- OWASP Content Security Policy: https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- MDN WebGL best practices: https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
