# MUNGIL Local AI — Knowledge Curation and Safe Improvement Loop

## Objective

Keep the local game-planning core useful and current without turning web discovery into uncontrolled self-modifying production code. The current website Forge is an offline rules-based pipeline; its named stages are orchestration/reporting stages, not autonomous LLM agents or a remote MCP server.

## Knowledge lifecycle

1. **Discover** — query official engine/API documentation, standards bodies, maintained open-source repositories, asset libraries and security advisories. Prefer primary documentation and canonical repositories.
2. **Resolve identity** — canonicalize URL, repository, package, release/tag, commit, publisher and retrieval date. Treat forks and mirrors as separate records until provenance is established.
3. **Deduplicate** — compare canonical URL, repository identity and content hash. Preserve version history; do not delete duplicates until all consumers and license provenance are known.
4. **Classify** — label each record as specification, API documentation, source implementation, benchmark, tutorial, asset pack, license or advisory. Record engine version, target platform, minimum device tier and whether the information is normative or illustrative.
5. **Curate license** — source code and assets have separate license obligations. Store SPDX identifier or explicit license URL, author/creator, asset-level attribution, modification status, redistribution restrictions and commercial-use status. Unknown or ambiguous terms mean quarantine, not automatic import.
6. **Extract claims** — store concise claims with exact source anchors, version/date, applicability, confidence and known caveats. Never convert an unverified tutorial or generated answer into an implementation guarantee.
7. **Map capabilities** — connect each claim to a capability ID (scene, tilemap, camera, physics, input, animation, audio, atlas, compression, export, storage, security, accessibility, device budget). Mark each capability as planned, experimental, implemented, tested or device-verified.
8. **Prototype in isolation** — test small source samples in a disposable branch/sandbox. Never run untrusted source code, downloaded scripts, shader code, plugins or assets directly in the production editor.
9. **Validate** — require type checks, unit/property/fuzz tests, schema validation, license checks, generated-output inspection, runtime smoke tests and resource-budget checks.
10. **Promote** — update the knowledge catalog and capability registry only after review and passing gates. Keep source/version provenance attached to every promoted item.
11. **Observe and roll back** — compare regressions, crashes, memory, CPU/GPU frame time, battery and output quality. Retain the prior known-good catalog and implementation snapshot so a failed promotion can be reverted.

## Knowledge record schema

Each curated record should include:

- `id`, `title`, `canonicalUrl`, `publisher`, `sourceType`
- `version`, `commitOrRelease`, `retrievedAt`, `contentHash`
- `licenseId`, `licenseUrl`, `attribution`, `assetScope`
- `platforms`, `engineVersions`, `deviceTier`
- `capabilityIds`, `claims`, `sourceAnchors`
- `confidence`, `limitations`, `verificationStatus`
- `supersedes`, `reviewedAt`, `reviewer`

## Safety boundaries

- No self-authorized commits, merges, production deploys or package installation from discovered content.
- No automatic execution of fetched JavaScript, TypeScript, WASM, bytecode, shaders, model files or asset metadata.
- No treating a checksum as authentication or license proof.
- No embedding credentials, private user data or tokens in the knowledge index.
- No asset reuse without per-file license provenance and attribution handling.
- No automatic model training or fine-tuning implied by retrieval. Retrieval, local indexing, prompt templates and verified code changes are distinct capabilities.
- If the local model/provider is absent, the rules-based offline fallback must remain usable and report its actual capability boundary.

## Evaluation gates

A knowledge update is useful only when it improves measurable outcomes:

- Prompt fidelity: required features retained; prohibited features absent.
- Diversity: same prompt with fresh seeds changes eligible creative properties; explicit seed remains reproducible.
- Consistency: blueprint, quest, prefab, rules, asset plan and runtime agree.
- Completeness: generated references resolve to actual assets or explicitly marked placeholders.
- Reliability: malformed prompts/imports cannot crash the editor or exhaust memory.
- Performance: bounded work queues, bounded asset memory, hidden-page idle, audio suspension and frame-time budgets.
- Security: schema validation, origin checks, restrictive CSP, safe storage and no eval of user content.
- Reproducibility: tests and builds can be repeated from a pinned toolchain and dependency lockfile.

## Curated starter sources

### Game architecture and runtime
- Phaser documentation: https://www.phaser.io/oss/docs
- Phaser scenes: https://docs.phaser.io/phaser/concepts/scenes
- Phaser loader and asset queue: https://docs.phaser.io/phaser/concepts/loader
- MDN Page Visibility API: https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
- MDN WebGL best practices: https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices

### Audio and 3D assets
- MDN AudioContext suspend: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/suspend
- MDN AudioContext resume: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/resume
- MDN AudioContext close: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/close
- Khronos glTF 2.0: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html

### Asset discovery and license provenance
- Kenney asset license FAQ: https://kenney.nl/support
- Kenney Development Essentials pack: https://kenney.nl/assets/development-essentials
- Poly Haven license: https://polyhaven.com/license
- ambientCG license: https://docs.ambientcg.com/license/
- OpenGameArt license FAQ: https://opengameart.org/content/faq

These are discovery sources, not blanket approval to import every linked file. Verify the exact asset page, archive contents and license included with each downloaded asset.

### Security and Android resource lifecycle
- OWASP HTML5 Security: https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html
- OWASP Content Security Policy: https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- OWASP WebSocket Security: https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html
- Android WebView memory diagnostics: https://developer.android.com/develop/ui/views/layout/webapps/manage-webview-memory
- Android WebView lifecycle: https://developer.android.com/develop/ui/views/layout/webapps/managing-webview

## Current status

This document defines the governance workflow. It does not claim that automated source crawling, license adjudication, local vector indexing, model training or unattended self-development is already implemented in the website.
