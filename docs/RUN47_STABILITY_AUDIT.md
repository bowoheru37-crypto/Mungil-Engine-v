# RUN47 — Workspace Reliability & Generator Variation Audit

Date: 2 December 2026
Repository: bowoheru37-crypto/Mungil-Engine-v
Base: main at 4780682038ab50f3a8e42b5be4f191c85c19c08d
Branch: chore/run47-stability-variation

## Scope

This change set targets the active React/Vite web workspace. It does not modify the separate native Android/C99 repository. No source archive from the reconstructed RUN45/RUN46 workspace is copied over this repository: the architectures differ, and the live website's current source is under src/engine.

## Findings and changes

### Generator repeatability and variation

Finding: runMultiAgentGameForge() derived its seed solely from the normalized prompt, making identical prompts reuse the same seed and therefore the same deterministic procedural path.

Change: default generation now uses a fresh browser-crypto seed and increments a session-local seed sequence for subsequent builds. The optional seed preference preserves deterministic replay for debugging, tests, and shared build reproduction. Regression tests cover repeated-prompt variation and explicit-seed replay.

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

### Bootstrap safety

The React entry point now handles a missing root node with a visible fallback rather than relying on a non-null assertion.

## Regression coverage added

- Same prompt -> distinct default seeds and different procedural blueprints.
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
- Test repeated import/export, project switching, background/foreground and tab switching while recording memory.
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
