# PRD — YouTube Playlist Player

| Field | Value |
|---|---|
| Project Name | YouTube Playlist Player |
| Version | 1.0 (draft final) |
| Date | 2026-11-29 |
| Author | Tech Lead Orchestrator (via `prd-architect-pro`, struktur `prd-template`) |
| Stakeholders | End User (primary), future user di perangkat lain |
| Source | `docs/discovery.md` |

---

# DOCUMENT CONTROL

## Version History

| Version | Date | Author | Summary of Changes |
|---|---|---|---|
| 0.1 | 2026-11-29 | AI Product Owner | Discovery awal, 4 keputusan dikonfirmasi user |
| 1.0 | 2026-11-29 | `prd-architect-pro` | PRD lengkap dengan ID, traceability, AC, risiko |

## Approval / Sign-off

| Role | Name | Status (Pending/Approved) | Date |
|---|---|---|---|
| Business Owner | User | Pending | — |
| Technical Lead | AI Agent | Approved (draft) | 2026-11-29 |
| Security Reviewer | — | Pending | — |

## Change Request Log

| ID | Date Requested | Description | Status |
|---|---|---|---|
| CR-001 | — | Belum ada perubahan permintaan | Open (placeholder) |

---

# 1. EXECUTIVE SUMMARY

**Project Overview.** Aplikasi web statis murni HTML, CSS, dan JavaScript yang berfungsi sebagai kurator sekaligus pemutar playlist video YouTube pribadi. User menempel URL video YouTube ke dalam form, aplikasi menyimpan daftar tersebut di browser, lalu memutarnya dalam satu halaman dengan kontrol yang mirip pemutar lokal.

**Business Problem.** Playlist native YouTube terikat akun, sulit dipindahkan, dan alur putarnya tidak bisa disesuaikan (shuffle/repeat/urutan manual tidak fleksibel). User ingin daftar video yang benar-benar miliknya, bisa dibawa ke perangkat lain lewat satu file, dan langsung diputar tanpa membuka YouTube satu per satu.

**Target Users.** Satu user personal, tanpa akun, tanpa peran admin.

**Expected Outcomes.** (1) Pembuatan dan pengelolaan banyak playlist dalam hitungan detik; (2) pemutaran berurutan otomatis; (3) data tetap ada setelah browser ditutup; (4) portabilitas data lewat JSON.

**Success Definition.** User mampu membuat minimal 3 playlist, menambah 20 video per playlist, memutar seluruhnya tanpa intervensi manual, memindahkan data ke perangkat lain via export/import, dan tidak pernah kehilangan data karena refresh halaman.

---

# 2. BUSINESS OBJECTIVES

| ID | Objective | Type | KPI / Success Metric |
|---|---|---|---|
| BO-001 | User dapat membuat, mengelola, dan menyimpan banyak playlist video YouTube tanpa bergantung akun YouTube | Primary | 100% playlist yang dibuat bertahan setelah refresh; ≤ 3 klik untuk menambah video |
| BO-002 | User dapat memutar playlist secara berurutan dengan kontrol yang dapat disesuaikan | Primary | Auto-next bekerja pada 100% video yang embed-nya diizinkan; 4 mode kontrol tersedia |
| BO-003 | Data playlist persisten dan dapat dipindahkan antar perangkat | Secondary | Export/import JSON berhasil pada 100% data valid; 0 kehilangan data saat refresh |
| BO-004 | Aplikasi berjalan tanpa backend, server aplikasi, atau API key; di-hosting di GitHub Pages | Operational | 0 dependensi npm/server aplikasi; 0 kredensial tersimpan; 100% aset dimuat via path relatif; live di `https://<user>.github.io/<repo>/` |
| BO-005 | Arsitektur menjadi fondasi fitur lanjutan tanpa rewrite | Strategic | Modul terpisah per domain; penambahan fitur baru tidak mengubah penyimpanan inti |

---

# 3. PROJECT SCOPE

**In Scope.** Multi-playlist; input URL video individual (batch per baris); validasi & normalisasi URL; deteksi duplikat; metadata via oEmbed; pemutaran via IFrame API; auto-next; play/pause/next/prev/shuffle/repeat; auto-save `localStorage`; export/import JSON; hapus video; urutan manual; edit judul/catatan; search; empty/error state; responsive desktop–mobile.

**Out of Scope.** Login/autentikasi; backend/database server; analytics/telemetri; notifikasi; report formal; multi-user/role; API key YouTube Data API.

**Future Scope.** Import dari URL playlist YouTube; drag-and-drop reorder; PWA/offline shell; berbagi playlist via URL terenkripsi/encoded; dark mode; shortcut keyboard; youtube-nocookie embed option.

---

# 4. STAKEHOLDERS

| Role | Responsibility | Expectations | Success Criteria |
|---|---|---|---|
| End User (primary) | Mengkurasi dan memutar playlist | Antarmuka cepat, data tidak hilang | Semua FR Must-Have berfungsi |
| User perangkat lain (sekunder) | Mengimpor backup JSON | File backup mudah dipindah | Import valid tanpa error |
| Technical Lead | Menjaga arsitektur & gate kualitas | Modul jelas, traceability utuh | PRD & arsitektur disetujui |
| Security Reviewer | Mengaudit XSS & penanganan data | Tidak ada injeksi dari input user | NFR-005 terpenuhi |

---

# 5. USER ROLES

| Role | Responsibilities | Permissions | Restrictions | Approval Authority | Reporting Access | Data Access Scope |
|---|---|---|---|---|---|---|
| User (single, default) | Buat/rename/hapus playlist, tambah/hapus/urutkan video, atur playback, export/import | Penuh atas semua data & kontrol | Tidak bisa mengubah data user lain (tidak ada); tidak bisa mengakses akun YouTube | Tidak ada approval chain | Tidak ada report | Seluruh data di `localStorage` perangkat ini |

---

# 6. ASSUMPTION LOG

| ID | Assumption | Reason | Status | Impact | Linked Risk |
|---|---|---|---|---|---|
| ASM-001 | Single user, tanpa login | Tool personal, diminta pure HTML | Confirmed | Sederhana; tanpa auth/session | — |
| ASM-002 | Multi-playlist didukung | Kata "buat playlist" bermakna bisa lebih dari satu | Inferred | Perlu pemilih playlist aktif | — |
| ASM-003 | Input berupa URL video individual | User memilih opsi ini | Confirmed | Tidak ada import playlist di v1 | — |
| ASM-004 | localStorage + export/import JSON | User memilih opsi ini | Confirmed | Tanpa backend/DB | — |
| ASM-005 | Auto-next + shuffle + repeat | User memilih opsi ini | Confirmed | Perlu state machine playback | — |
| ASM-006 | Judul via oEmbed tanpa API key | User memilih opsi ini | Confirmed | Perlu fallback saat gagal | — |
| ASM-007 | Video yang ditambahkan mengizinkan embed | Eksternal (kebijakan pemilik video) | **Unresolved** | Video tertentu tidak bisa diputar | RISK-002 |
| ASM-008 | Urutan video memakai tombol naik/turun | Default non-blocking | Inferred | Tidak ada drag-drop di v1 | — |
| ASM-009 | Judul + catatan opsional per video | Default non-blocking | Inferred | Perlu field `note` di skema | — |

---

# 7. USER STORIES

- **US-001** — As a User, I want membuat playlist baru dengan nama, so that saya mengelompokkan video per topik. — Realized by `FR-001`
- **US-002** — As a User, I want menempel banyak URL YouTube sekaligus, so that saya tidak menambah video satu per satu. — Realized by `FR-002`
- **US-003** — As a User, I want URL salah ditolak dengan pesan jelas, so that saya tahu video mana yang gagal. — Realized by `FR-003`
- **US-004** — As a User, I want video duplikat dilewati, so that playlist tidak berisi video kembar. — Realized by `FR-004`
- **US-005** — As a User, I want judul & thumbnail muncul otomatis, so that saya mengenali video tanpa membukanya. — Realized by `FR-005`
- **US-006** — As a User, I want video berikutnya diputar otomatis, so that saya bisa memutar playlist tanpa klik. — Realized by `FR-006`
- **US-007** — As a User, I want kontrol shuffle/repeat/next/prev, so that saya mengatur alur putar sesuai mood. — Realized by `FR-007`
- **US-008** — As a User, I want data tersimpan otomatis, so that saya tidak kehilangan playlist saat refresh. — Realized by `FR-008`
- **US-009** — As a User, I want export/import JSON, so that saya memindahkan playlist ke perangkat lain. — Realized by `FR-009`
- **US-010** — As a User, I want menghapus video dengan konfirmasi, so that saya tidak salah klik. — Realized by `FR-010`
- **US-011** — As a User, I want menggeser urutan video, so that urutan tayang sesuai keinginan. — Realized by `FR-011`
- **US-012** — As a User, I want mengedit judul/catatan, so that saya memberi konteks pribadi. — Realized by `FR-012`
- **US-013** — As a User, I want mencari video dalam playlist, so that saya menemukan video tertentu cepat. — Realized by `FR-013`
- **US-014** — As a User, I want menambah dari URL playlist (masa depan), so that saya tidak paste puluhan URL. — Realized by `FR-014`
- **US-015** — As a User, I want drag-drop urutan (masa depan), so that saya menyusun daftar lebih cepat. — Realized by `FR-015`

---

# 8. DEPTH CLASSIFICATION

| FR ID | Feature Name | Classification |
|---|---|---|
| FR-001 | Kelola playlist (create/rename/delete) | Core |
| FR-002 | Tambah video via URL individual (batch) | Core |
| FR-003 | Validasi & normalisasi URL | Supporting |
| FR-004 | Deteksi duplikat videoId | Supporting |
| FR-005 | Fetch metadata oEmbed + fallback | Core |
| FR-006 | Putar via IFrame API + auto-next | Core |
| FR-007 | Kontrol playback lengkap | Core |
| FR-008 | Auto-save localStorage | Core |
| FR-009 | Export/import JSON | Core |
| FR-010 | Hapus video dengan konfirmasi | Supporting |
| FR-011 | Urut manual naik/turun | Supporting |
| FR-012 | Edit judul/catatan video | Peripheral |
| FR-013 | Search/filter video | Peripheral |
| FR-014 | Import URL playlist YouTube | Peripheral (Future) |
| FR-015 | Drag-drop reorder | Peripheral (Future) |

---

# 9. FUNCTIONAL REQUIREMENTS

## FR-001 — Kelola playlist (Classification: Core)
Description: Buat playlist baru dengan nama unik, ganti nama, hapus playlist.
Business Purpose: Memenuhi BO-001 — fondasi pengelompokan video.
Traces to: `BO-001`. Inputs: nama playlist (string 1–80 char). Outputs: playlist baru di daftar + playlist aktif berpindah ke yang baru dibuat.
Permissions: User penuh. Validation Rules: nama tidak boleh kosong/whitespace; maksimal 80 karakter; duplikat nama diizinkan tetapi dibedakan oleh `id`. Error Handling: nama kosong → inline error, tidak menyimpan; hapus playlist → konfirmasi modal. Dependencies: FR-008. Edge Cases: menghapus playlist aktif → pindah ke playlist pertama yang tersisa; menghapus playlist terakhir → empty state. Acceptance Criteria: `AC-001`.

## FR-002 — Tambah video via URL individual (Classification: Core)
Description: User menempel satu atau banyak URL YouTube (satu per baris) ke textarea, lalu menekan tombol Tambah.
Business Purpose: Memenuhi BO-001 — jalur utama memasukkan konten.
Traces to: `BO-001`. Inputs: teks multi-baris berisi URL. Outputs: item video baru di playlist aktif dengan `videoId` hasil normalisasi.
Permissions: User penuh. Validation Rules: setiap baris trim; baris kosong diabaikan; minimal 1 URL valid per submit; maksimal 100 URL per submit. Error Handling: baris invalid dikumpulkan dan ditampilkan sebagai daftar error, baris valid tetap diproses. Dependencies: FR-003, FR-004, FR-005, FR-008. Edge Cases: paste URL dengan parameter tracking (`&t=`, `&si=`); URL mengandung timestamp → tetap diterima, diputar dari awal. Acceptance Criteria: `AC-002`.

## FR-003 — Validasi & normalisasi URL (Classification: Supporting)
Description: Mengubah各种 format URL YouTube menjadi `videoId` 11 karakter.
Business Purpose: Menjamin hanya video YouTube yang masuk.
Traces to: `BO-001`. Inputs: string URL. Outputs: `{valid: boolean, videoId?: string}`.
Permissions: User penuh. Validation Rules: format diterima — `youtube.com/watch?v=`, `m.youtube.com/watch?v=`, `youtu.be/`, `youtube.com/embed/`, `youtube.com/shorts/`; regex视频 ID = `[A-Za-z0-9_-]{11}`. Error Handling: format lain → pesan "URL bukan video YouTube yang valid". Dependencies: —. Edge Cases: URL tanpa protokol → tambah `https://` sebelum parsing; query param `v` ganda → ambil yang pertama. Acceptance Criteria: `AC-003`.

## FR-004 — Deteksi duplikat videoId (Classification: Supporting)
Description: Mencegah `videoId` yang sama masuk dua kali dalam satu playlist.
Business Purpose: Menjaga kualitas daftar.
Traces to: `BO-001`. Inputs: `videoId` + daftar video existing. Outputs: status skip + notifikasi.
Permissions: User penuh. Validation Rules: duplikat hanya dicek dalam playlist aktif; duplikat antar playlist diperbolehkan. Error Handling: toast "Video sudah ada di playlist ini ( dilewati)". Dependencies: FR-002. Edge Cases: paste 5 URL dengan 2 duplikat → 3 ditambah, 2 dilewati, ringkasan ditampilkan. Acceptance Criteria: `AC-004`.

## FR-005 — Fetch metadata oEmbed + fallback (Classification: Core)
Description: Ambil judul & thumbnail dari `https://www.youtube.com/oembed?url=...&format=json` tanpa API key.
Business Purpose: Memenuhi BO-001 dan BO-004 — info video tanpa kredensial.
Traces to: `BO-001`, `BO-004`. Inputs: canonical URL视频. Outputs: `{title, thumbnail_url}` atau fallback.
Permissions: User penuh (request keluar ke youtube.com). Validation Rules: timeout 5 detik; cache hasil per `videoId` di memori + `localStorage`. Error Handling: gagal (404/network) → judul = `videoId`, thumbnail = placeholder generatif CSS; retry maksimal 1 kali. Dependencies: FR-002. Edge Cases: video private/terhapus → oEmbed 404; offline → semua fallback; judul mengandung HTML → render sebagai teks. Acceptance Criteria: `AC-005`. Linked Risk: `RISK-001`.

## FR-006 — Putar via IFrame API + auto-next (Classification: Core)
Description: Inisialisasi `YT.Player` pada kontainer, mainkan video aktif, lanjut otomatis saat `onStateChange` dengan state `ENDED` (0).
Business Purpose: Memenuhi BO-002 — pemutaran tanpa klik manual.
Traces to: `BO-002`. Inputs: `videoId` aktif + mode repeat. Outputs: video terputar + highlight daftar.
Permissions: User penuh; autoplay hanya setelah user gesture. Validation Rules: `videoId` harus 11 char; player dibuat sekali lalu `cueVideoById`/`loadVideoById` dipakai untuk pindah. Error Handling: error 100/101/150 → tampilkan pesan embed diblokir + tombol "Buka di YouTube"; error 153 → pesan "buka lewat https:// GitHub Pages atau static server lokal (Referer tidak terkirim)". Dependencies: FR-004, FR-007. Edge Cases: video terakhir + repeat off → player berhenti; playlist berubah saat memutar → player di-reload. Acceptance Criteria: `AC-006`. Linked Risk: `RISK-002`, `RISK-003`, `RISK-009`.

## FR-007 — Kontrol playback lengkap (Classification: Core)
Description: Tombol play/pause, next, prev, shuffle toggle, repeat cycling (off → all → one → off).
Business Purpose: Memenuhi BO-002 — kontrol sesuai preferensi.
Traces to: `BO-002`. Inputs: klik kontrol. Outputs: perubahan state playback + UI indikator.
Permissions: User penuh. Validation Rules: shuffle mengacak antrean tanpa mengubah urutan tersimpan; repeat one mengulang video saat ENDED; repeat all kembali ke video pertama. Error Handling: next pada video terakhir dengan repeat off → disabled; prev pada video pertama → disabled. Dependencies: FR-006. Edge Cases: shuffle aktif + repeat one → repeat one menang; ganti playlist saat shuffle aktif → antrean direset. Acceptance Criteria: `AC-007`.

## FR-008 — Auto-save localStorage (Classification: Core)
Description: Seluruh state (`playlists`, `activePlaylistId`, `settings`) ditulis ke `localStorage` setiap ada mutasi (debounce 300 ms).
Business Purpose: Memenuhi BO-003 — persistensi tanpa backend.
Traces to: `BO-003`, `BO-004`. Inputs: state object. Outputs: kunci `ytpp.state.v1`.
Permissions: User penuh. Validation Rules: payload menyertakan `schemaVersion: 1`; ukuran < 4 MB. Error Handling: `QuotaExceededError` → toast + sarankan export; `localStorage` unavailable (private mode) → mode session-only dengan banner. Dependencies: —. Edge Cases: dua tab terbuka → tab kedua memuat state terbaru saat fokus (`storage` event). Acceptance Criteria: `AC-008`. Linked Risk: `RISK-004`, `RISK-006`.

## FR-009 — Export/import JSON (Classification: Core)
Description: Unduh seluruh state sebagai file `.json`; unggah file JSON untuk mengganti/menggabungkan state.
Business Purpose: Memenuhi BO-003 — portabilitas.
Traces to: `BO-003`. Inputs: file JSON. Outputs: state baru atau notifikasi error.
Permissions: User penuh. Validation Rules: file harus punya `schemaVersion`, `playlists[]`, tiap video punya `videoId` valid; maksimal 5 MB. Error Handling: struktur invalid → tolak tanpa mengubah state; konflik → pilih "Ganti" atau "Gabung". Dependencies: FR-008. Edge Cases: import dari versi schema lain → pesan migrasi; file kosong → error. Acceptance Criteria: `AC-009`. Linked Risk: `RISK-005`, `RISK-006`.

## FR-010 — Hapus video dengan konfirmasi (Classification: Supporting)
Description: Hapus satu video dari playlist aktif setelah konfirmasi.
Business Purpose: Mendukung FR-001/FR-002.
Traces to: `BO-001`. Inputs: `videoId`. Outputs: item hilang, state tersimpan.
Permissions: User penuh. Validation Rules: konfirmasi wajib; video yang sedang diputar → player dihentikan/next. Error Handling: batal → tidak ada perubahan. Dependencies: FR-008, FR-006. Edge Cases: menghapus video terakhir → empty state; menghapus saat shuffle aktif → antrean dibangun ulang. Acceptance Criteria: `AC-010`.

## FR-011 — Urut manual naik/turun (Classification: Supporting)
Description: Tombol ▲/▼ memindahkan video satu posisi.
Business Purpose: Mendukung BO-002 — urutan tayang sesuai user.
Traces to: `BO-002`. Inputs: `videoId` + arah. Outputs: urutan baru tersimpan.
Permissions: User penuh. Validation Rules: tidak bisa naik di posisi 0; tidak bisa turun di posisi terakhir. Error Handling: tombol disabled di batas. Dependencies: FR-008. Edge Cases: reorder saat video aktif → indicator mengikuti `videoId`, bukan index. Acceptance Criteria: `AC-011`.

## FR-012 — Edit judul/catatan video (Classification: Peripheral)
Description: User dapat mengganti judul tampilan dan menulis catatan opsional.
Business Purpose: Konteks pribadi.
Traces to: `BO-001`. Inputs: judul (1–120), catatan (0–500). Outputs: tampilan daftar diperbarui.
Permissions: User penuh. Validation Rules: judul kosong → kembalikan fallback `videoId`. Error Handling: gagal simpan state → toast. Dependencies: FR-008. Acceptance Criteria: `AC-012`.

## FR-013 — Search/filter video (Classification: Peripheral)
Description: Kolom pencarian menyaring daftar berdasarkan judul/catatan/videoId.
Business Purpose: Temukan video cepat.
Traces to: `BO-002`. Inputs: query string. Outputs: daftar tersaring; jumlah hasil.
Permissions: User penuh. Validation Rules: case-insensitive; kosong → tampilkan semua. Error Handling: tidak ada hasil → empty state "Tidak ada video cocok". Dependencies: —. Acceptance Criteria: `AC-013`.

## FR-014 — Import URL playlist YouTube (Classification: Peripheral — Future)
Description: Tempel URL playlist untuk menambah semua video di dalamnya.
Business Purpose: Mengurangi paste manual.
Traces to: `BO-005`. Inputs: URL playlist. Outputs: daftar video.
Permissions: User penuh. Validation Rules: rilis setelah v1; butuh YouTube Data API atau scrapping yang patuh ToS. Error Handling: belum tersedia → pesan "Fitur akan datang". Dependencies: keputusan API key baru. Acceptance Criteria: `AC-014`.

## FR-015 — Drag-drop reorder (Classification: Peripheral — Future)
Description: Geser item untuk menyusun ulurutan.
Business Purpose: UX reorder lebih cepat.
Traces to: `BO-005`. Inputs: drag event. Outputs: urutan baru.
Permissions: User penuh. Validation Rules: rilis setelah v1; keyboard fallback tetap wajib. Error Handling: drag dibatalkan → urutan kembali. Dependencies: FR-011. Acceptance Criteria: `AC-015`.

---

# 10. NON-FUNCTIONAL REQUIREMENTS

| NFR ID | Category | Target (measurable) | Measurement Method | Traces to |
|---|---|---|---|---|
| NFR-001 | Performance | Render pertama < 1,5 s; mutasi daftar < 200 ms pada 500 item | `performance.now()` di devtools / timer manual | BO-001 |
| NFR-002 | Scalability | Stabil hingga 50 playlist × 500 video; 25.000 item total | Uji beban lokal dengan data generator | BO-005 |
| NFR-003 | Availability | 100% fitur lokal berfungsi tanpa jaringan; hanya metadata & playback yang butuh internet | Uji mode offline browser | BO-004 |
| NFR-004 | Reliability | 0 kehilangan state setelah 20 refresh berturut-turut | Uji regresi refresh | BO-003 |
| NFR-005 | Security | 0 penggunaan `innerHTML` untuk data user; 0 kredensial/API key di source | Static grep + review | BO-004 |
| NFR-006 | Maintainability | ≤ 7 modul JS; setiap modul ≤ 300 baris; 0 global mutable state di luar `store`; memakai classic script IIFE dalam namespace `YTPP` (bukan ES module) agar tidak terkenal CORS `file://` | Inspeksi struktur | BO-005 |
| NFR-007 | Accessibility | Kontras ≥ 4.5:1; semua kontrol bisa dipakai via Tab+Enter | Lighthouse a11y ≥ 90 | BO-002 |
| NFR-008 | Mobile Responsiveness | Tidak ada horizontal scroll pada lebar 360–1440 px | Uji di device toolbar | BO-002 |
| NFR-009 | Localization | Seluruh label UI dalam Bahasa Indonesia; 0 string hardcoded di modul logika | Review dictionary | BO-001 |
| NFR-010 | Compliance | 0 telemetri/cookie; embed memakai opsi `youtube-nocookie.com` bila tersedia | Inspeksi network tab | BO-004 |

---

# 11. DATA REQUIREMENTS

**Entity `Playlist`** — Purpose: wadah video. Attributes: `id` (UUID string, PK), `name` (string), `createdAt` (ISO), `updatedAt` (ISO), `videos` (array of Video). Retention: selama user tidak menghapus; Audit: `updatedAt` diperbarui tiap mutasi. Validation: `name` 1–80 char. Ownership: User.

**Entity `Video`** — Purpose: satu video YouTube. Attributes: `id` (UUID, PK), `videoId` (11 char), `url` (canonical), `title` (string), `thumbnail` (URL/placeholder), `note` (opsional, ≤ 500), `addedAt` (ISO), `order` (integer), `metadataStatus` (`fetched`/`fallback`). Retention: mengikuti Playlist. Audit: tidak ada history detail. Validation: `videoId` unik per playlist. Ownership: User.

**Entity `AppState`** — Purpose: root penyimpanan. Attributes: `schemaVersion` (integer = 1), `playlists` (array), `activePlaylistId` (string|null), `settings` (`shuffle` bool, `repeatMode` enum, `volume` 0–100). Retention: lokal browser. Validation: skema harus lolos validator saat load & import.

**Relationship:** `AppState` 1:N `Playlist`; `Playlist` 1:N `Video`. Tidak ada foreign key fisik (JSON nested), tetapi `activePlaylistId` harus mereferensikan `Playlist.id` yang ada atau `null`.

---

# 12. DATABASE REQUIREMENTS

Tidak ada database server — **N/A**. Pengganti: `localStorage` dengan satu kunci `ytpp.state.v1` berisi JSON `AppState`.

| Aspek | Keputusan |
|---|---|
| Primary Key | UUID v4 generated via `crypto.randomUUID()` (fallback timestamp+random) |
| Foreign Key | Logical: `activePlaylistId → Playlist.id`; divalidasi saat load |
| Index | Tidak ada DB index; pencarian linear `Array.prototype.find` (skala < 25k item) |
| Constraints | Divalidasi oleh `validateState()` sebelum disimpan/dimuat |
| Soft Delete | Tidak dipakai; penghapusan fisik dari array + konfirmasi UI |
| RLS | N/A (tanpa server/auth) |
| Audit Strategy | `updatedAt` pada Playlist; tidak ada audit log detail |
| Archiving | Export JSON Manual sebagai arsip |
| Retention | Manual; tidak ada auto-purge |

---

# 13. ERD

```
AppState
├─ schemaVersion: int = 1
├─ activePlaylistId: string | null
├─ settings
│   ├─ shuffle: boolean
│   ├─ repeatMode: "off" | "all" | "one"
│   └─ volume: int 0..100
└─ playlists[] ──────────────┐
                             │ 1:N
Playlist                     │
├─ id: UUID (PK)  ◄──────────┘
├─ name: string
├─ createdAt: ISO
├─ updatedAt: ISO
└─ videos[] ─────────────────┐
                             │ 1:N
Video                        │
├─ id: UUID (PK) ◄───────────┘
├─ videoId: string(11)
├─ url: string
├─ title: string
├─ thumbnail: string
├─ note: string (optional)
├─ addedAt: ISO
├─ order: int
└─ metadataStatus: enum
```

`AppState 1:N Playlist` · `Playlist 1:N Video`

---

# 14. BUSINESS RULES

| Kategori | Aturan |
|---|---|
| Approval | Tidak ada approval (single-user) |
| Editing | Semua entitas bisa diedit kapan saja; perubahan langsung tersimpan |
| Deletion | Hapus playlist/video wajib konfirmasi; hapus playlist aktif → pindah ke playlist lain |
| Notification | Toast untuk duplikat, error URL, quota penuh, import gagal |
| Reporting | Tidak ada report |
| Scheduling | Auto-next saat ENDED; oEmbed timeout 5 s; debounce save 300 ms |
| Escalation | Tidak ada |
| Audit | `updatedAt` playlist diperbarui tiap mutasi; tanpa IP/device info |

---

# 15. WORKFLOW DEFINITIONS

**WF-1 Buat & isi playlist** — Main: Buka app → klik "Playlist Baru" → ketik nama → simpan → paste URL → Tambah → oEmbed → tersimpan. Alternate: user membatalkan nama → kembali. Failure: URL invalid → daftar error; oEmbed gagal → fallback.

**WF-2 Putar playlist** — Main: Pilih playlist → klik Play → YT.Player init → putar → ENDED → next → selesai. Alternate: shuffle/repeat mengubah target berikutnya; user klik next/prev manual. Failure: embed disabled → pesan + link YouTube; autoplay diblokir → minta klik Play; network mati → player error.

**WF-3 Kelola & urutkan** — Main: Pilih video → ▲/▼ atau edit judul → simpan. Alternate: search menyaring daftar. Failure: reorder di batas → tombol disabled; judul kosong → fallback.

**WF-4 Backup/restore** — Main: Export → file JSON terunduh → di perangkat lain Import → valid → state mengganti. Alternate: mode Gabung → playlist ditambahkan dengan ID baru bila konflik. Failure: JSON invalid → ditolak, state lama utuh; ukuran > 5 MB → ditolak.

---

# 16. API REQUIREMENTS

| API ID | Method | Path | Purpose | Permissions | Error Cases | Rate Limits |
|---|---|---|---|---|---|---|
| API-001 | GET | `https://www.youtube.com/oembed?url={canonical}&format=json` | Ambil judul & thumbnail | Publik, tanpa key | 404 (private/terhapus), 429, network | Internal throttle 200 ms/request; max 1 retry |
| API-002 | LOAD | `https://www.youtube.com/iframe_api` | Inisialisasi `YT` global | Publik | Script gagal dimuat → pesan offline | Dimuat sekali per session |
| API-003 | LOCAL | `localStorage.getItem/setItem('ytpp.state.v1')` | Baca/tulis state | User browser | QuotaExceeded, unavailable | Debounce 300 ms |
| API-004 | LOCAL | `FileReader.readAsText` + `URL.createObjectURL` | Import/export JSON | User browser | File > 5 MB, parse error | 1 file per aksi |

Catatan: tidak ada API internal HTTP karena aplikasi statis; "endpoint" di atas adalah kontrak modul/browser API.

---

# 17. INTEGRATION REQUIREMENTS

| Integrasi | Purpose | Trigger | Data Flow | Failure Handling |
|---|---|---|---|---|
| YouTube oEmbed | Judul/thumbnail | Video ditambahkan | canonical URL → JSON metadata → Video.title/thumbnail | Fallback videoId; cache; retry 1× |
| YouTube IFrame Player | Putar video | Play/next/prev | videoId → `loadVideoById` → state events | Error 100/101/150 → pesan + link YouTube |
| localStorage | Persistensi | Tiap mutasi | AppState JSON → key `ytpp.state.v1` | Quota → toast + export; unavailable → session-only |
| File API | Backup | Export/import | Blob JSON ↔ FileReader | Validasi skema sebelum apply |

Google Calendar/Drive/Telegram/WhatsApp/Email/Payment/SSO: **N/A (out of scope)**.

---

# 18. UI REQUIREMENTS

**Halaman tunggal (single-page, 3 panel):**

| Panel | Komponen | Aksi | Desktop | Tablet | Mobile |
|---|---|---|---|---|---|
| Sidebar playlist | Daftar playlist, tombol "+ Playlist", rename, hapus | Pilih/buat/edit/hapus | 260 px kiri | 200 px kiri | Dropdown atas |
| Player | `<div id="player">`, judul video, kontrol | Play/pause/next/prev/shuffle/repeat | 16:9 atas | 16:9 atas | 16:9 penuh lebar |
| Daftar video | Textarea paste, tombol Tambah,search, baris video + ▲/▼/hapus | Tambah/cari/urut/hapus | Kanan, scrollable | Bawah player | Bawah player, stack |

**Loading state:** skeleton saat fetch metadata. **Empty state:** "Belum ada playlist" / "Playlist masih kosong — tempel URL YouTube di atas". **Error state:** banner merah untuk URL invalid, embed disabled, import gagal, quota penuh. **Accessibility:** focus ring, `aria-label`, `aria-live="polite"` untuk toast.

---

# 19. REPORTING REQUIREMENTS

Tidak ada report formal (**N/A**). Jika di kemudian hari ditambahkan (Future): "Ringkasan Koleksi" — Filters: rentang tanggal; Grouping: per playlist; Sorting: jumlah video; Export: JSON/CSV; Permissions: User. Saat ini tidak diimplementasikan.

---

# 20. NOTIFICATION REQUIREMENTS

| Trigger | Recipient | Channel | Content | Failure Handling |
|---|---|---|---|---|
| Video duplikat | User | Toast | "Video sudah ada, dilewati" | Toast gagal → console.warn |
| URL invalid | User | Inline error | Baris ke-n: "URL tidak valid" | — |
| oEmbed gagal | User | Badge di item | "Judul default dipakai" | Fallback tanpa toast |
| Quota penuh | User | Toast + banner | "Storage penuh, ekspor sekarang" | Tetap lanjut session-only |
| Import gagal | User | Toast merah | "Format JSON tidak dikenali" | State lama tidak berubah |

Email/Telegram/WhatsApp/Push: **N/A**.

---

# 21. AUDIT REQUIREMENTS

| Event | Actor | Timestamp | Before/After | IP/Device | Retention | Visibility |
|---|---|---|---|---|---|---|
| Perubahan `Playlist.updatedAt` | User (local) | ISO string | Tidak disimpan (hanya timestamp) | Tidak dikumpulkan | Mengikuti state,直到 dihapus | User via UI |
| Export/import | User (local) | Tidak dicatat | Tidak ada | — | — | — |

Catatan: audit level detail (before/after, IP, device) **sengaja tidak diimplementasikan** untuk menjaga privasi & kesederhanaan — disetujui dalam Discovery (ASM-001).

---

# 22. SECURITY REQUIREMENTS

- **Authentication/Authorization:** N/A (single-user, tanpa server). Role User memiliki akses penuh (lihat §5).
- **RLS:** N/A (tanpa database server). Pengganti: validasi `schemaVersion` + sanitisasi saat `load`/`import`.
- **Data Protection:** Seluruh data user dirender dengan `textContent` atau `document.createTextNode`; **dilarang** `innerHTML` untuk `title`, `note`, `name`. URL video hanya dipakai sebagai `videoId` tervalidasi (regex 11 char), bukan disuntikkan ke DOM/attribute.
- **Import safety:** File JSON divalidasi struktur & ukuran sebelum `JSON.parse` diproses; field asing diabaikan.
- **Secrets:** 0 API key, 0 token, 0 kredensial di source code.
- **Monitoring:** Tidak ada telemetri; error dicatat ke console lokal saja.

---

# 23. PERFORMANCE REQUIREMENTS

Lihat `NFR-001` dan `NFR-002` — target: render < 1,5 s, mutasi < 200 ms pada 500 item, stabil sampai 25.000 item. Diukur dengan `performance.now()` dan uji generator data lokal. Tidak ada duplikasi target di bagian ini.

---

# 24. SCALABILITY REQUIREMENTS

Expected users: 1 perangkat. Expected transactions: ≤ 100 mutasi/hari. Growth: ≤ 50 playlist × 500 video. Storage growth: ± 150 KB per 500 video (metadata fallback lebih kecil). Multi-year: export JSON tiap 3 bulan disarankan sebagai arsip; tidak ada migrasi otomatis kecuali `schemaVersion` berubah.

---

# 25. MULTI-TENANCY CONSIDERATIONS

**Evaluation:** Single-user — bukan multi-tenant. Tidak ada organization, branch, atau tenant. **Recommendation:** tetap single-tenant; bila someday diperlukan berbagi, gunakan export/import file atau URL encoded, bukan backend multi-tenant (BO-005).

---

# 26. DATA RETENTION POLICY

| Entity | Retention | Archiving | Deletion Rule | Backup Rule |
|---|---|---|---|---|
| Playlist | Hingga dihapus user | Export JSON manual | Konfirmasi → hapus permanen | Export sebelum hapus besar-besaran |
| Video | Mengikuti playlist | Termasuk dalam export | Konfirmasi → hapus permanen | — |
| AppState | Selama browser menyimpan | File JSON di perangkat user | Clear site data → hilang | Disarankan export berkala |

---

# 27. EDGE CASES

| Kasus | FR | Penanganan |
|---|---|---|
| URL duplikat dalam batch | FR-004 | Satu ditambah, sisanya dilewati + ringkasan |
| URL kosong/whitespace | FR-002/003 | Diabaikan |
| Video private/terhapus | FR-005 | oEmbed 404 → fallback videoId |
| Embed disabled (error 101/150) | FR-006 | Pesan + tombol buka di YouTube |
| Autoplay diblokir | FR-006/007 | User gesture klik Play dulu |
| Quota localStorage penuh | FR-008 | Toast + sarankan export |
| Dua tab terbuka | FR-008 | `storage` event sinkronisasi saat fokus |
| Import JSON invalid | FR-009 | Tolak, state lama utuh |
| Import schema version beda | FR-009 | Pesan migrasi, tidak di-apply silent |
| Urutan di batas atas/bawah | FR-011 | Tombol disabled |
| Hapus playlist aktif terakhir | FR-001 | Empty state |
| Judul mengandung tag HTML | FR-005/FR-012 | Dirender sebagai teks |
| Search tanpa hasil | FR-013 | Empty state khusus |
| Network mati saat play | FR-006 | Player error → pesan, daftar tetap tersimpan |

---

# 28. ACCEPTANCE CRITERIA

**AC-001 (FR-001)** — Given form playlist kosong; When user isi nama & simpan; Then playlist muncul, menjadi aktif, tersimpan setelah refresh. Conditions: nama > 80 char ditolak.

**AC-002 (FR-002)** — Given playlist aktif; When user paste 3 URL valid + 1 invalid; Then 3 video ditambah, 1 dilaporkan error, state tersimpan.

**AC-003 (FR-003)** — Given URL `https://youtu.be/dQw4w9WgXcQ?t=10`; When dinormalisasi; Then `videoId = dQw4w9WgXcQ`. Given `https://example.com/x`; Then ditolak.

**AC-004 (FR-004)** — Given video A sudah ada; When paste A + B; Then B ditambah, A dilewati, toast muncul.

**AC-005 (FR-005)** — Given video publik & online; When ditambahkan; Then judul & thumbnail terisi dalam ≤ 5 s. Given offline; Then fallback videoId tanpa error blocking.

**AC-006 (FR-006)** — Given playlist 3 video; When video 1 ENDED & repeat off; Then video 2 diputar otomatis. Given video 3 ENDED; Then berhenti.

**AC-007 (FR-007)** — Given shuffle off, repeat all; When video terakhir ENDED; Then kembali ke video pertama. Given repeat one; Then video yang sama diputar ulang.

**AC-008 (FR-008)** — Given 20 mutasi; When refresh 20×; Then state identik dengan sebelum refresh.

**AC-009 (FR-009)** — Given state valid; When export lalu import di browser kosong; Then seluruh playlist & video kembali. Given JSON invalid; Then state sebelumnya tidak berubah.

**AC-010 (FR-010)** — Given video dipilih; When klik hapus & konfirmasi; Then video hilang & tersimpan. Batal → tidak berubah.

**AC-011 (FR-011)** — Given video di posisi 2 dari 3; When klik ▲; Then pindah ke posisi 1; tombol ▲ di posisi 1 disabled.

**AC-012 (FR-012)** — Given judul default; When user ganti judul & catatan; Then tampilan berubah & tersimpan.

**AC-013 (FR-013)** — Given 10 video; When query "intro"; Then hanya video mengandung "intro" tampil; query kosong → semua tampil.

**AC-014 (FR-014)** — Given fitur belum rilis; When user mencoba URL playlist; Then pesan "Fitur akan datang" (tidak error fatal).

**AC-015 (FR-015)** — Given drag didukung; When item digeser; Then urutan berubah; dengan keyboard tetap bisa reorder via FR-011.

**AC-016 (NFR-001)** — Given 500 item; When first paint & mutasi diukur; Then < 1,5 s & < 200 ms.

**AC-017 (NFR-002)** — Given 50 playlist × 500 video; When di-load; Then tidak ada crash & interaksi masih responsif.

**AC-018 (NFR-003)** — Given offline; When tambah video & kelola playlist; Then semua masih berfungsi kecuali metadata/playback.

**AC-019 (NFR-004)** — Given 20 refresh; When dibandingkan state; Then 0 perbedaan.

**AC-020 (NFR-005)** — Given source code; When di-grep; Then 0 `innerHTML` dengan data user & 0 API key.

**AC-021 (NFR-006)** — Given struktur proyek; When dihitung; Then ≤ 7 modul, ≤ 300 baris/modul, state hanya di `store`.

**AC-022 (NFR-007)** — Given Lighthouse dijalankan; When audit aksesibilitas; Then skor ≥ 90 & kontras ≥ 4.5:1.

**AC-023 (NFR-008)** — Given lebar 360, 768, 1440 px; When halaman dibuka; Then 0 horizontal scroll.

**AC-024 (NFR-009)** — Given UI; When diperiksa; Then 100% label Berbahasa Indonesia & 0 string UI di modul logika.

**AC-025 (NFR-010)** — Given network tab; When app dibuka; Then 0 request telemetri & embed memakai domain `youtube-nocookie.com` bila didukung.

---

# 28a. TRACEABILITY MATRIX

| BO | FR/NFR | AC | RISK |
|---|---|---|---|
| BO-001 | FR-001 | AC-001 | — |
| BO-001 | FR-002 | AC-002 | — |
| BO-001 | FR-003 | AC-003 | RISK-007 |
| BO-001 | FR-004 | AC-004 | — |
| BO-001, BO-004 | FR-005 | AC-005 | RISK-001 |
| BO-002 | FR-006 | AC-006 | RISK-002, RISK-003, RISK-009 |
| BO-002 | FR-007 | AC-007 | RISK-003 |
| BO-003, BO-004 | FR-008 | AC-008 | RISK-004, RISK-006 |
| BO-003 | FR-009 | AC-009 | RISK-005, RISK-006 |
| BO-001 | FR-010 | AC-010 | — |
| BO-002 | FR-011 | AC-011 | — |
| BO-001 | FR-012 | AC-012 | — |
| BO-002 | FR-013 | AC-013 | — |
| BO-005 | FR-014 | AC-014 | RISK-008 |
| BO-005 | FR-015 | AC-015 | RISK-008 |
| BO-001 | NFR-001 | AC-016 | — |
| BO-005 | NFR-002 | AC-017 | — |
| BO-004 | NFR-003 | AC-018 | — |
| BO-003 | NFR-004 | AC-019 | — |
| BO-004 | NFR-005 | AC-020 | RISK-005 |
| BO-005 | NFR-006 | AC-021 | — |
| BO-002 | NFR-007 | AC-022 | — |
| BO-002 | NFR-008 | AC-023 | — |
| BO-001 | NFR-009 | AC-024 | — |
| BO-004 | NFR-010 | AC-025 | — |

---

# 29. RELEASE STRATEGY

**Phase 1 — MVP:** FR-001…FR-010 + FR-011 + empty/error state + responsive. **Phase 2:** FR-012, FR-013, dark mode, keyboard shortcut. **Phase 3:** FR-014 (import playlist), PWA offline shell, share via URL. **Future:** FR-015 drag-drop, analytics opsional.

---

# 30. FUTURE ENHANCEMENTS

Import playlist YouTube; drag-drop; PWA/offline; share encoded URL; dark mode; shortcut keyboard; statistik koleksi; integrasi YouTube Data API bila user bersedia pakai API key; mode kios/autoplay looping.

---

# 31. TECHNICAL RECOMMENDATIONS

| Layer | Rekomendasi | Justifikasi |
|---|---|---|
| Frontend | HTML5 semantik + CSS3 (custom properties, grid/flex) + vanilla JS classic scripts (IIFE, namespace `YTPP`) | Sesuai request pure HTML/JS/CSS; 0 build step; `file://` tidak terkena CORS modul |
| Backend | **Tidak ada** | Semua logic di browser |
| Database | `localStorage` JSON (`ytpp.state.v1`) | Cukup untuk single-user |
| Hosting | **GitHub Pages** (project site) — target produksi; static server lokal (`python3 -m http.server 8080`) untuk development; `file://` hanya untuk kelola data | Tanpa server/Node; semua path aset relatif (`./`); HTTPS GitHub Pages mengirim `Referer` sehingga playback aman |
| Auth | Tidak ada | Single-user |
| Storage | File JSON export/import | Portabilitas |
| Monitoring | Console lokal + toast | Tanpa telemetri |

Catatan: **Default Stack (Next.js/Supabase/Vercel) sengaja tidak dipakai** — user meminta pure HTML+JS+CSS.

---

# 32. EFFORT & RESOURCE ESTIMATION

| Feature Group (Core) | Estimasi | Role | Critical Path |
|---|---|---|---|
| Playlist CRUD + state store (FR-001, FR-008) | 1,5 hari | Frontend | Fondasi semua fitur |
| Input URL + validasi + dedup (FR-002–004) | 1 hari | Frontend | FR-001 |
| Metadata oEmbed + fallback (FR-005) | 0,5 hari | Frontend | FR-002 |
| Player + kontrol (FR-006, FR-007) | 1,5 hari | Frontend | FR-002 |
| Export/import (FR-009) | 0,5 hari | Frontend+QA | FR-008 |
| UI responsive + empty/error state | 1 hari | Frontend | Semua |
| QA regresi & keamanan | 0,5 hari | QA | Semua |

Total indikatif: **± 6 person-days**. Estimasi bersifat indikatif, bukan komitmen (belum ada velocity tim terkonfirmasi).

---

# 33. GLOSSARY

| Term | Definisi |
|---|---|
| `videoId` | Kode 11 karakter unik dari URL YouTube |
| oEmbed | Protokol YouTube untuk mengambil judul/thumbnail tanpa API key |
| IFrame Player API | API JavaScript YouTube untuk mengontrol pemutaran |
| `AppState` | Objek JSON lengkap yang disimpan di `localStorage` |
| `schemaVersion` | Nomor versi struktur data untuk migrasi |
| Auto-next | Lanjut ke video berikutnya otomatis saat video selesai |
| Repeat all/one | Ulang seluruh playlist / ulang video yang sama |
| Toast | Notifikasi kecil sementara di pojok layar |

---

# 34. RISK ASSESSMENT

| ID | Risk | Category | Likelihood | Impact | Mitigation | Linked Assumption |
|---|---|---|---|---|---|---|
| RISK-001 | oEmbed gagal (404/network) | Technical | Medium | Low | Fallback videoId + cache + retry | ASM-006 |
| RISK-002 | Video tidak mengizinkan embed | Technical | Medium | High | Deteksi error IFrame → pesan + link YouTube | ASM-007 |
| RISK-003 | Autoplay diblokir browser | Technical | High | Medium | User gesture sebelum init player | ASM-005 |
| RISK-004 | Kuota localStorage penuh | Technical | Low | High | Tangani QuotaExceeded + export | ASM-004 |
| RISK-005 | XSS dari field user/import | Security | Low | High | `textContent`, validasi skema, regex videoId | ASM-001 |
| RISK-006 | Skema berubah antar versi | Operational | Medium | Medium | `schemaVersion` + validator | ASM-004 |
| RISK-007 | Regex URL meleset (format baru) | Requirement | Low | Medium | Dukung 5 format + fallback manual paste videoId | ASM-003 |
| RISK-008 | Scope creep fitur future | Requirement | Medium | Medium | Tahan di Phase 2/3 sesuai PRD | ASM-002 |
| RISK-009 | Embed gagal dengan error 153 saat dibuka via `file://` (tanpa `Referer`) | Technical | Low (produksi GitHub Pages HTTPS; hanya lokal) | High | Hosting GitHub Pages sebagai target utama; static server lokal untuk dev; deteksi error 153 → pesan + panduan | ASM-004 |

---

# 35. FINAL VALIDATION SUMMARY

| Checklist | Status | Bukti |
|---|---|---|
| Stakeholders defined (Responsibility+Expectation+Success) | ✓ | §4 |
| User roles — 7 sub-field terisi | ✓ | §5 |
| Workflows — alternate + failure flow | ✓ | §15 (WF-1…WF-4) |
| Permissions cross-referenced ke FR | ✓ | §5 vs §9 |
| Validations eksplisit per FR | ✓ | §9 (FR-001…FR-015) |
| Reports defined (Filters+Grouping+Export) | ✓ (N/A + future spec) | §19 |
| Notifications — Failure Handling | ✓ | §20 |
| Integrations — Data Flow + Failure | ✓ | §17 |
| Audit — before/after + retention dinyatakan | ✓ (sengaja N/A + alasan) | §21 |
| Security — RLS & authorization mapped | ✓ (N/A + pengganti) | §22 |
| Performance targets numerik per NFR | ✓ | §10 (NFR-001…010) |
| Retention per entity | ✓ | §26 |
| Core FR non-trivial punya RISK | ✓ | §28a |
| Unresolved ASM punya Linked Risk | ✓ | ASM-007 → RISK-002 |
| AC untuk setiap FR/NFR | ✓ | AC-001…AC-025 |
| Traceability Matrix tanpa orphan | ✓ | §28a |

**Outstanding Gaps:** Tidak ada blocker. Catatan: section audit/report/RLS berstatus N/A dengan justifikasi eksplisit, bukan placeholder kosong — sesuai konteks aplikasi statis single-user.

**Gate PRD: PASS.** Lanjut ke `project-architect-pro` → `database-architect-pro`. STOP setelah arsitektur.
