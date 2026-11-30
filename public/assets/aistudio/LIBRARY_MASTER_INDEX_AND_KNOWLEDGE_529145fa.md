# CHATGPT LIBRARY — MASTER INDEX & CONSOLIDATED KNOWLEDGE

**Audit date:** 29 November 2026  
**Scope:** seluruh Library ChatGPT yang terlihat pada saat audit.  
**Purpose:** satu dokumen induk untuk navigasi, status pekerjaan, keputusan teknis, sumber, aset, dan pekerjaan lanjutan. Dokumen ini tidak menggantikan file proyek, kode, arsip, data transaksi, PDF, gambar, audio, atau aset asli.

---

## 1. Ringkasan inventaris

Inventaris saat audit: **258 file, 0 folder**.

| Tipe | Jumlah |
|---|---:|
| Markdown | 88 |
| ZIP | 72 |
| HTML | 26 |
| PNG | 27 |
| JPEG | 3 |
| Audio MP3 | 10 |
| MIDI / binary audio | 10 |
| TXT | 12 |
| PDF | 3 |
| XLSX | 3 |
| Python | 1 |
| Patch/diff | 3 |
| **Total** | **258** |

Library saat ini berisi beberapa kelompok proyek berbeda. Karena itu, “satu dokumen induk” digunakan sebagai **pusat pengetahuan dan katalog**, bukan mencampurkan kode, arsip biner, data keuangan, buku, gambar, dan audio menjadi satu file teks yang tidak dapat dipakai lagi.

## 2. Aturan pemeliharaan Library

1. Dokumen induk ini menjadi pintu masuk utama; dokumen sumber tetap dipertahankan sebagai bukti, detail, dan rollback.
2. Jangan menghapus file hanya karena namanya memuat `old`, `run`, `final`, `optimized`, atau nomor salinan.
3. File proyek HTML, ZIP, kode, patch, checksum, gambar, audio, PDF, dan spreadsheet dipertahankan dalam format aslinya.
4. Penghapusan hanya dilakukan untuk file yang terbukti byte-identik dengan SHA-256 atau `cmp`; file yang hanya mirip tetap disimpan.
5. Klaim “implemented”, “passed”, “optimized”, atau “release-ready” harus mengikuti bukti pengujian dan batasan yang dicatat sumber. Rencana dan target bukan hasil pengukuran.
6. Jika ada beberapa versi, gunakan sumber paling baru yang terbukti sebagai status terkini, tetapi jangan buang riwayat yang memuat keputusan, perubahan, atau hasil tes unik.
7. Arsip ZIP tidak dianggap duplikat tanpa pemeriksaan hash dan isi. Arsip Run berurutan dapat memiliki source, asset, atau manifest berbeda.

## 3. MUNGIL Engine / MUNGIL Game Generator — status terkonsolidasi

### 3.1 Sumber utama dan kepemilikan

Sumber kerja kanonis yang dicatat pada laporan Run20–Run23:

- Workspace aplikasi: `MUNGIL-Run5/aetherfall-workspace/`
- Runtime TypeScript: `MUNGIL-Run5/aetherfall-workspace/src/game/runtime/`
- Browser runtime bundle: `MUNGIL-Run5/aetherfall-workspace/platform/runtime/mungil-runtime.js`
- Studio UI: `src/components/studio/` dan route `/studio`
- Demo Aetherfall: route `/play`
- Android WebView shell: `MUNGIL-Run5/android/`
- PWA mirror: `mungil-pwa/`
- Editor/MCP sidecar: `MUNGIL-Run5/mungil-editor-sidecar/`
- Referensi dan eksperimen: `refProject/`, `atelier/`, `asset-craft/`, `grok-workspace-2/`, `T3d-Engine/`, `nexus_core/`, `18-basemodel/`, `jaka_nusantara_nizam_project/`.

**Prinsip arsitektur:** pertahankan constructor/runtime MUNGIL yang ada. Engine eksternal seperti Phaser, Three.js, PlayCanvas, Cocos, atau WASM tidak boleh menggantikan runtime utama secara monolitik. Integrasi harus melalui adapter modular, kontrak bertipe, tes, dan jalur rollback.

### 3.2 Kemampuan yang benar-benar tercatat

- Runtime modular dengan lifecycle, fixed-step clock, seeded RNG, resource scopes, bounded pools, dan resource/capability profiles.
- Canvas2D sebagai fallback; modul WebGL2 untuk jalur 2D/2.5D tertentu. Jangan menganggap semua fitur 3D canggih sudah tersedia.
- Asset pipeline, validasi aset, AssetVault berbasis IndexedDB, atlas/preview terbatas, dan optimasi aset.
- Project/scene/editor foundations, local project data, versioning dan ekspor tertentu.
- Deterministic generation planner dan pipeline task berurutan dengan role producer, designer, engineer, artist, audio, QA, optimizer.
- Skill registry deklaratif dengan schema, allowlist tool, versi, dan batas input/output.
- MUNGIL Studio Run21 menyediakan prompt-to-plan, target selection, task preview, local draft/project document, serta ekspor JSON; ini **belum** sama dengan generator AI yang membuat game lengkap dari model.
- Run23 menambahkan provider-neutral media job contracts: capability negotiation, bounded polling, timeout/abort, cancellation best-effort, dan validasi metadata artefak.

### 3.3 Batasan penting — jangan dianggap sudah selesai

- Belum ada bukti integrasi live LLM/provider yang siap produksi. `createGenerationPlan()` bersifat deterministik; provider interface/contract tidak berarti provider sudah dikonfigurasi.
- Belum ada provider ComfyUI/Gemini/OpenAI/Claude/Qwen/Grok yang aktif dan teruji end-to-end.
- Provider gateway Run23 adalah kontrak, bukan integrasi provider. ComfyUI adapter, durable job queue, auth/quota, artifact downloader, content sniffing, malware scan, quarantine/import review, dan MCP job tools masih pekerjaan lanjutan.
- MCP sidecar yang tercatat adalah implementasi lokal terbatas; belum menjadi production MCP gateway dengan auth, remote transport, durable storage, dan audit lengkap.
- Belum ada APK/AAB yang berhasil dibangun, ditandatangani, dipasang, atau diuji.
- Belum ada benchmark fisik itel A70. Target 30 FPS, batas tekstur/partikel/voice, dan tier device adalah **kebijakan desain**, bukan angka hasil benchmark.
- Run23 melaporkan tes fokus provider contract **8/8 lulus**. Runner keseluruhan **89 passed, 2 gagal load** karena dependensi `@tanstack/react-start` dan `jose` tidak tersedia di environment tersebut. Tidak ada full typecheck, browser UI test, live provider call, APK build, atau benchmark perangkat fisik.

### 3.4 Prinsip optimasi Android kelas entry-level

- Prioritaskan 30 FPS sebagai target yang perlu diukur, Canvas2D fallback, bounded memory, ukuran tekstur/atlas kecil, pembatasan partikel dan voice, object pooling, fixed-step dengan catch-up cap, serta lifecycle cleanup.
- Ponsel Android 4 GB berperan sebagai client/editor/player; inference diffusion/video dan pekerjaan berat dipindahkan ke server/desktop worker.
- Deteksi fitur WebView secara runtime; Android API 21 sebagai minSdk tidak menjamin semua fitur browser modern tersedia.
- Pause render/audio ketika app masuk background, batasi pekerjaan main thread, dan uji storage/IndexedDB pada browser nyata.
- Jangan mengklaim ray tracing, Nanite, Lumen, 10k NPC, 128 worker threads, atau memori tekstur multi-GB sebagai kemampuan perangkat Tier 0.

### 3.5 Pipeline target yang disepakati

`Prompt → GameProjectSpec tervalidasi → GenerationPlan → task/agent terkontrol → patch/project document → preview sandbox → QA & budget validation → persetujuan pengguna → versioned export`.

Provider/media path terpisah:

`Prompt → media brief → validated job → server-side adapter → provider queue → bounded polling → artifact metadata + byte/hash verification → quarantine/import review → project version`.

Keamanan: provider secrets hanya di server; jangan masukkan API key ke browser, HTML export, service worker, project JSON, atau APK. Output agent/tool adalah data tidak tepercaya; validasi schema, batas ukuran, izin, sandbox, diff approval, dan audit diperlukan.

### 3.6 Keputusan riset repositori

- Run21 repository catalog: 14 area riset, 10 kandidat per area (140 referensi), tetapi bukan ranking global Top 10 yang terverifikasi. Hanya sebagian repo yang diaudit README/license/source.
- Run23: 8 repositori dipilih dan diperiksa pada README/license yang tersedia; shortlist relevansi, bukan ranking global. Tidak ada repo yang berhasil di-fork/clone pada Run23; GitHub connector tidak menyediakan operasi itu dan percobaan clone sebelumnya terhambat DNS.
- Adopsi pola/ide melalui clean-room adapter lebih disukai daripada menyalin kode massal.
- Perhatikan lisensi: ComfyUI GPL-3.0, flixml AGPL-3.0; isolasi sebagai service/worker atau tinjau kewajiban copyleft sebelum reuse. Repo tanpa lisensi jelas jangan disalin.
- Referensi yang dicatat Run23: `nexu-io/opengame` (Apache-2.0), `Comfy-Org/ComfyUI` (GPL-3.0), `modelcontextprotocol/typescript-sdk` (transisi MIT/Apache pada kontribusi), `three-studio/three-studio` (MIT, proof-of-concept), `wexloops/openfield` (MIT), `ortegarod/flixml` (AGPL-3.0), `neuregex/freefield` (MIT), `BuffMcBigHuge/Comfiest` (MIT). Periksa ulang lisensi versi/komponen/model sebelum penggunaan.

### 3.7 Prioritas kerja berikutnya

1. Pulihkan dependency dari lockfile di environment build yang memiliki akses jaringan; jalankan full typecheck, lint, build, dan seluruh test suite.
2. Implementasikan satu provider adapter (ComfyUI dapat menjadi kandidat) di server-side gateway, dengan secret isolation, quotas, durable jobs, cancellation, dan audit.
3. Implementasikan byte/hash verification, content sniffing, archive scan, quarantine, dan explicit import acceptance.
4. Selesaikan sandbox preview dan diff/undo/rollback sebelum generated code dapat mengubah project.
5. Tambahkan satu vertical slice game template yang playable dan headless playtest.
6. Selesaikan Android wrapper/toolchain, APK build, API 21/WebView compatibility, install test, dan benchmark fisik itel A70.
7. Baru setelah canonical build pipeline stabil, evaluasi penghapusan mirror atau reference folder yang sudah terbukti redundant.

## 4. Aetherfall / game runtime / Android optimization

Koleksi sumber: `AETHERFALL-ITEL-A70-OPTIMIZATION.md`, `ANDROID_COMPATIBILITY.md`, `ASSET_VAULT_REPAIR_REPORT.md`, `ASSET_VAULT_WP2_REPORT_RUN20.md`, `BUILD_STATUS.md`, `RUN5–RUN15` technical audits/addenda, `RUN17/20/21` OODA and validation reports, `RUN21_ANDROID_RELEASE_GATE.md`, serta `RUN23_REPORT.md`.

Temuan yang tercatat:
- AssetVault diperbaiki pada lifecycle open/close, handling `blocked`, stale-open generation, validasi asset di boundary, dan LRU planning/write dalam satu transaksi `readwrite`.
- Run20 melaporkan 106 focused runtime tests lulus, browser runtime smoke pass, dan strict check AssetVault pass; native IndexedDB multi-tab dan Android device testing tetap belum dilakukan.
- Run21 melaporkan targeted runtime tests 112/112, PWA metadata tests 49/49, serta test/runtime checks lain; full workspace test/typecheck masih memiliki dependency blockers.
- Run23 melaporkan provider tests 8/8; full runner 89 pass dan 2 test files gagal load akibat missing dependencies.
- Android release gate belum lulus: wrapper scripts/JAR, Gradle, Android SDK, signing variables/keystore tidak tersedia pada environment laporan. Tidak ada APK/AAB.

## 5. Koleksi T3D / engine architecture / WASM

Sumber: `T3D_Engine_Architecture_Unified.md`, `T3D_WASM_Prompt_Engineering_Guide.md`, `LayoutDesigner_Dokumentasi_Teknis.md`, `LayoutDesigner.zip`, `T3d-Engine/` di dalam arsip workspace.

Status: bahan arsitektur, prompt engineering, dan eksperimen editor/engine. Perlakukan sebagai referensi terpisah; belum ada bukti semua komponen telah diintegrasikan ke MUNGIL. T3d-Engine dicatat sebagai Kotlin/Compose + OpenGL ES 2.0 + JNI skeleton, target README API 24+, dan belum dibangun. `nexus_core` adalah eksperimen Rust/WASM yang belum terbukti memberikan manfaat hot-path dibanding transfer/startup overhead.

## 6. Koleksi Aide mobile / aplikasi / website / HTML

Sumber yang harus dipertahankan sebagai artefak asli: `arsitektur Aide mobile project.txt`, `BaseActivity_Framework.html`, `Mobile_Builder_Studio.html`, `DUNIAKU_Enhanced_01.html`, `DUNIAKU_optimized_polished.html`, `duniaku-open-world-simulator (1).html`, `index.html`, `index(1).html`, `source_*.html`, `archipelago-drift-*.html`, serta ZIP plugin/workspace terkait.

Aturan: file HTML/ZIP adalah source/build yang dapat dieksekusi atau diedit; jangan dihapus hanya karena ada versi yang namanya lebih baru. Bandingkan hash, struktur, dependency, dan hasil runtime sebelum menetapkan satu file sebagai canonical. Project Duniaku, Archipelago Drift, Mobile Builder, dan source HTML generik dipisah dari MUNGIL sampai hubungan dan provenance-nya terbukti.

## 7. Koleksi bisnis, administrasi, dan data keuangan

File asli dipertahankan terpisah dan **tidak digabung ke dokumen teks induk** karena merupakan data terstruktur/record sumber:
- `TRANSAKSI NAKUTARA PUSAT APRIL 2026 (1).xlsx`
- `LAPORAN KEUANGAN HARIAN JANUARI 2026-R1_015701.xlsx` (satu salinan terverifikasi identik dihapus; lihat log duplikasi)
- `KOMISI BERSIH TERAPIS NAKUTARA PUSAT PER 29 APRIL 2026 - Google Spreadsheet.pdf`
- `LPH NAKUTARA PUSAT 29 APRIL 2026 - Google Spreadsheet.pdf`
- `payswift_core_engine.py`

Jangan mengubah, menggabungkan, atau menghapus data transaksi/keuangan tanpa kebutuhan bisnis yang eksplisit dan validasi isi. Dokumen induk ini hanya mencatat lokasi dan jenis sumber.

## 8. Koleksi buku, kesehatan, dan referensi pribadi

- `terjemah Syamsul Ma'arif.pdf`
- `Buku Nafas dan Tulang.png`
- `Timeline Optimal Terapi Stroke 120 Menit.png`
- `Infografis Timeline Optimal Terapi Stroke.png`, `Infografis Timeline Optimal Terapi Stroke(1).png`, `Infografis Timeline Terapi Stroke Aman.png`

Pertahankan sebagai sumber/asset asli. Jangan menyimpulkan bahwa gambar bernama mirip adalah duplikat tanpa pemeriksaan hash dan isi. Dokumen induk tidak mengekstrak atau menyalin isi sensitif dari sumber-sumber ini.

## 9. Koleksi desain, logo, gambar, dan aset kreatif

Pertahankan semua file PNG/JPG asli termasuk logo MASTHURO, logo QOLBU, gambar dunia kultivasi/isometrik, portrait/character, chart, generated images, dan foto bernomor. File gambar merupakan aset, bukan dokumen teks; penggabungan menjadi satu dokumen akan mengurangi kegunaan dan kualitasnya. Gunakan dokumen induk ini sebagai katalog saja.

## 10. Koleksi musik — THE LIGHT WITHIN

Terdapat 10 pasangan file MIDI dan MP3 instrumental mockup:
1. `01_Light_Beyond_the_Veil`
2. `02_A_Thousand_Silent_Stars`
3. `03_Where_the_Heart_Finds_Quiet`
4. `04_Faith_Beyond_the_Visible`
5. `05_The_Light_We_Walk_By`
6. `06_In_Every_Horizon`
7. `07_The_Earth_Within_Us`
8. `08_When_Morning_Finds_the_Night`
9. `09_When_Truth_Arrives`
10. `10_Light_Upon_the_Heart`

Blueprint sumber: `THE_LIGHT_WITHIN_Album01_Weekly_Demo_Blueprint_v1.zip`. Pertahankan MIDI dan MP3; satu adalah editable sequence, yang lain audio render/mockup. Jangan menghapus pasangan atau menggabungkannya menjadi satu file tanpa instruksi.

## 11. Arsip proyek dan source packages

Terdapat 72 ZIP. Kelompok utama:
- MUNGIL engine runs: Run5–Run15, Run20 workspace, Run22–Run27 report bundles, runtime runs, Android scaffolds, Studio PWA packages, agent kits, plugin packages, consolidation/OODA packages.
- Aetherfall workspaces/optimized package.
- Grok workspaces.
- InstaPlay engine archive.
- Claude/Gemini/sectidle plugin archives.
- LayoutDesigner archive.
- THE LIGHT WITHIN blueprint.

ZIP harus diperlakukan sebagai snapshot sumber dan rollback. Nama `final`, `optimized`, atau nomor run bukan bukti bahwa arsip yang lebih lama sudah tidak diperlukan. Periksa hash, daftar isi, source lineage, build reproducibility, dan file unik sebelum penghapusan.

## 12. Dokumen sumber utama yang telah dipetakan

### MUNGIL / engineering
- `RUN23_REPORT.md`
- `MUNGIL_GITHUB_RESEARCH_RUN23.md`
- `MUNGIL_PROVIDER_GATEWAY_RUN23.md`
- `RUN21_ENGINEERING_REPORT.md`
- `RUN21_SYSTEM_ARCHITECTURE.md`
- `RUN21_ANDROID_RELEASE_GATE.md`
- `VALIDATION_LOG_RUN21.md`
- `RUN21_REPOSITORY_RESEARCH.md`
- `MUNGIL_GITHUB_REPOSITORY_CATALOG_RUN21.md`
- `MUNGIL_STUDIO_ARCHITECTURE_RUN21.md`
- `MUNGIL_SOURCE_CONSOLIDATION_RUN21.md`
- `GENERATOR_READINESS_AUDIT_RUN20.md`
- `RUN20_OODA_CODE_REPORT.md`
- `ASSET_VAULT_REPAIR_REPORT.md`
- `ASSET_VAULT_WP2_REPORT_RUN20.md`
- `FILE_HYGIENE_AND_CONSOLIDATION.md`
- `FILE_HYGIENE_AND_ADOPTION_RUN21.md`
- `ENGINE_REFERENCE_RESEARCH_RUN5.md` through `RUN15` (where present)
- `LAYER_CAPABILITY_MATRIX_RUN9/10/12/13/14/15/17/20.md`
- `RUN5` through `RUN15` implementation addenda and technical audits
- `RUN17_OODA_CODE_REPORT.md`, `RUN21_OODA_CODE_REPORT.md`, `RUN21_ANDROID_RELEASE_GATE.md`

### Referensi lain
- `AETHERFALL-ITEL-A70-OPTIMIZATION.md`, `ANDROID_COMPATIBILITY.md`, `BUILD_STATUS.md`
- `T3D_Engine_Architecture_Unified.md`, `T3D_WASM_Prompt_Engineering_Guide.md`
- `LayoutDesigner_Dokumentasi_Teknis.md`
- `arsitektur Aide mobile project.txt`
- `README.md`, `README_RUN14.md`, `README_RUN15.md`, `INITIAL_AUDIT.md`, `OPTIMIZATION_RUN2.md`, `OPTIMIZATION_RUN3.md`, `PROGRESS_CHECKLIST.md`, `PROGRESS_RUN2.md`, `PROGRESS_RUN17.md`, `RESEARCH_RUN2.md`

## 13. Duplicate verification and cleanup log

Two duplicate groups were checked by materializing the exact Library file bytes and comparing SHA-256 plus byte comparison (`cmp`). Both groups were exactly identical:

| Retained canonical file | Exact duplicate candidate | SHA-256 | Decision |
|---|---|---|---|
| `LAPORAN KEUANGAN HARIAN JANUARI 2026-R1_015701.xlsx` | `LAPORAN KEUANGAN HARIAN JANUARI 2026-R1_015701(1).xlsx` | `db90649393d887442b9c4b2743bd289d5f62d71720a5aeef725be0a127465101` | Keep unsuffixed; delete `(1)` copy |
| `RUN21_OODA_CODE_REPORT(1).md` | `RUN21_OODA_CODE_REPORT(2).md` | `8a35e49691b2eeb1c488d005d1b33de2fe04f6d1e1f74de8c6c3b1c6420ad708` | Keep `(1)`; delete `(2)` copy |

No other file has been deleted based on name similarity, run age, project status, or assumption of completion. Additional candidates require exact byte/hash verification and dependency/provenance review.

## 14. Open questions / follow-up audit queue

- Inspect ZIP manifests and hashes for all 72 archives to identify exact duplicates and parent/child snapshot relationships.
- Compare the three `Teks yang ditempel` text files and other same-name variants semantically and byte-wise; preserve if content differs.
- Verify whether the two Infografis PNG variants are identical or distinct exports before any removal.
- Inspect all HTML source versions and assign canonical owner per project; do not conflate Duniaku, MUNGIL Studio, Mobile Builder, or generic source snapshots.
- Inspect all PDF and spreadsheet contents only when needed for the corresponding task; keep original records intact.
- Create optional domain-specific child indexes later if this master document becomes too large. Do not split or move assets without explicit need.

---

## 15. Change history

- **2026-11-29:** Initial full-Library inventory and consolidation index created from the visible 258-file Library listing and selected source documents. MUNGIL current status uses Run23 as latest inspected engineering report; historical Run20/Run21 results are retained with their own verification boundaries. Exact duplicate verification performed for two file pairs. No source archives, project HTML, images, audio, PDFs, or non-duplicate financial records were removed.
