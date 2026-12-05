# Security Summary

**Reviewed Files:** `src/engine/assetVault.ts`, `src/engine/storageRepository.ts`, `src/engine/bytecodeVm.ts`, `src/engine/multiplayerProtocol.ts`, `server.ts`, `src/engine/generators.ts`, `src/engine/soundEngine.ts`, `src/components/tabs/StudioGeneratorsTab.tsx`, `src/canvas/racingRenderer.ts`, `src/canvas/generatorRenderers.ts`, `src/canvas/gameCanvasRenderers.ts`, `src/engine/qolbuSpace3D.ts`, `package.json`.

**Issues Resolved:** Fixed 6 vulnerabilities/exposure gaps across import quarantine bypasses, prototype pollution during storage parsing, RLE memory exhaustion bombs, cross-origin WebSocket hijacking, unauthorized room resets, and unvalidated CSS color injection in exported standalone HTML5 games. No critical dependency vulnerabilities were found (`npm audit --omit=dev` reported 0 issues).

### Issues Resolved

| Severity | Finding | Resolution | File |
| :--- | :--- | :--- | :--- |
| High | Zero-width homoglyph characters hid `<script>` and `<iframe>` payloads until after regex inspection | Normalize input via `stripHomoglyphsAndControl` before matching `UNSAFE_PATTERNS`, add `<script[\s>/]` and `constructor`/`prototype` checks, and re-verify serialized output | `src/engine/assetVault.ts` |
| High | Local save and editor storage loaders spread raw `JSON.parse` output onto objects | Added `prototypeSafeReviver`, `safeParseJsonObject`, and `safeParseJsonArray` to strip `__proto__`, `constructor`, and `prototype` keys before hydration | `src/engine/storageRepository.ts` |
| High | Cross-origin WebSocket connections were accepted without host checks in development | Added `isAllowedWebSocketOrigin` enforcing exact hostname matching between `Origin` and `Host` headers in both dev and production | `server.ts` |
| Medium | Any non-host room participant could reset an active multiplayer round on every packet | Added `hostId` ownership tracking, automatic host migration on leave, and 1500ms cooldown in `requestResetRound` | `src/engine/multiplayerProtocol.ts` |
| Medium | Unbounded `MPAK7` RLE unpacking allowed tiny compressed payloads to allocate multi-megabyte strings | Added two-pass decompressed byte counting in `unpackRleBytes` enforcing a 2 MB default limit before allocating output buffers | `src/engine/bytecodeVm.ts` |
| Medium | Standalone HTML5 exports embedded raw `stylePalette` strings without hex color validation | Validated every palette entry against `/^#[0-9a-fA-F]{3,8}$/` in `buildStandalonePlayableHtml` with safe defaults | `src/engine/generators.ts` |

### Safeguards Verified

| Check | Scope | Result | Source |
| :--- | :--- | :--- | :--- |
| Dependency Audit | All production packages (`npm audit --omit=dev`) | Passed (0 known vulnerabilities) | `package.json` |
| HTML / Script Sinks | React components & HTML export templates | Verified safe JSX bindings, escaped inline JSON, and hex-validated CSS colors | `src/engine/generators.ts` |
| Response & Resource Lifecycle | HTTP headers, WebAudio timers, and background intervals | Added `Cross-Origin-Resource-Policy: same-site`, `Permissions-Policy`, `SoundEngine.dispose()`, and `document.hidden` interval guards | `server.ts`, `src/engine/soundEngine.ts` |

## PoC Verification

All findings below are verified in automated tests (`npx --yes tsx --test src/engine/*.test.ts`, 111/111 passing):

1. **Zero-Width Homoglyph Quarantine Bypass (`src/engine/assetVault.ts:144-290`)**
   - *Payload*: `'{"title":"Bad\\u200B<scr\\u200Bipt>alert(1)</script>","speed":5}'` and `'{"constructor":{"prototype":{"pwned":true}},"title":"ok"}'`
   - *Trace*: `quarantineInspectV4JsonImport` normalizes with `stripHomoglyphsAndControl(rawText)` before iterating `UNSAFE_PATTERNS` (`line 173`), matching `<script[\s>/]` and `"(?:prototype|constructor)"\s*:` immediately (`accepted: false`). `quarantineValidateAssetImport` (`line 283`) applies the identical pre-check to `<i\u00ADframe src=x>`.

2. **Prototype Pollution via Corrupted Local Save JSON (`src/engine/storageRepository.ts:123-146`)**
   - *Payload*: `{"version":2,"unlockedLevel":2,"__proto__":{"polluted":true},"constructor":{"prototype":{"hacked":true}}}`
   - *Trace*: `StorageRepository.parseAndMigrateSave` parses via `safeParseJsonObject`, passing `prototypeSafeReviver` (`line 123`), which returns `undefined` for `__proto__`, `constructor`, and `prototype`. `Object.prototype` remains unmodified and `Object.prototype.hasOwnProperty.call(migrated, 'constructor')` evaluates to `false`.

3. **RLE Decompression Bomb (`src/engine/bytecodeVm.ts:514-535`)**
   - *Payload*: 45-byte `MPAK7` buffer containing 20 runs of `[255, 0x41]` expanding to 5,100 bytes against a 4,096-byte test cap (2 MB default).
   - *Trace*: Pass 1 (`lines 521-525`) accumulates `totalOut` across `[count, value]` pairs and returns `''` at `totalOut > cap` before `new Uint8Array(totalOut)` (`line 526`) executes.

4. **Cross-Origin WebSocket Rejection & Host-Only Room Reset (`server.ts:28-145, 247` & `src/engine/multiplayerProtocol.ts:188-201`)**
   - *Payload*: Spoofed upgrade `Origin: https://evil.example` targeting `Host: localhost:3000`, followed by guest reset attempt from player `p2` while `p1` is room host.
   - *Trace*: `isAllowedWebSocketOrigin('https://evil.example', 'localhost:3000', false)` returns `false`, blocking the handshake in `verifyClient`. Inside an active room (`p1` host, `p2` guest), `room.requestResetRound('p2', 1100)` fails with `ok: false`; only `p1` (or `p2` after `p1` leaves and ownership migrates) can reset, subject to the 1500ms cooldown.

5. **Palette CSS Injection Sanitization in Standalone Export (`src/engine/generators.ts:709-715`)**
   - *Payload*: `stylePalette: ['#0b1221', 'red;behavior:url(bad)', '#34d399']`
   - *Trace*: `safePalette` checks each entry against `/^#[0-9a-fA-F]{3,8}$/`, discarding `'red;behavior:url(bad)'` and substituting `'#38bdf8'`.
