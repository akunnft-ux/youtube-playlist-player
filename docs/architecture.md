# Architecture & Storage Design — YouTube Playlist Player

| Field | Value |
|---|---|
| Version | 1.0 |
| Date | 2026-11-29 |
| Source | `docs/prd.md`, `docs/discovery.md` |
| Skills | `project-architect-pro` + `database-architect-pro` |
| MCP | `context7` → `/websites/developers_google_youtube` (IFrame Player API) |

> **PENTING — Penyesuaian stack:** Default Stack (Next.js/Supabase/Vercel) **tidak dipakai**. Proyek ini adalah static web app murni HTML+CSS+JS. Konsekuensinya: tidak ada server, tidak ada RDBMS, tidak ada RLS database, dan tidak ada pipeline deploy cloud. Semua yang biasanya menjadi tanggung jawab backend diwakili oleh modul browser + `localStorage`.

---

# PART A — SYSTEM ARCHITECTURE (`project-architect-pro`)

## 1. Architecture Overview

Gaya arsitektur: **modular monolith di browser** — enam modul JS dengan satu composition root, berkomunikasi lewat antarmuka publik yang didefinisikan di namespace `YTPP`. Tidak ada framework, tidak ada build step, tidak ada server aplikasi.

Prinsip:
- Satu sumber kebenaran: `YTPP.store` memegang `AppState`.
- Modul lain **tidak pernah** menulis `localStorage` langsung.
- Semua mutasi data lewat `playlists` → `store.commit()`.
- External API dibungkus adapter (`metadata`, `player`) agar bisa diganti/fallback.

Runtime: browser modern (Chrome/Edge/Firefox/Safari 2 tahun terakhir). **Target produksi: GitHub Pages project site** (`https://<user>.github.io/<repo>/`) — tidak ada server aplikasi. Development lokal: `python3 -m http.server 8080`. `file://` hanya untuk kelola data (playback bisa error 153 — ADR-008 / RISK-009). Semua path aset WAJIB relatif (`./js/...`, `./styles/...`) karena repo di-serve di sub-path `/<repo>/`.

---

## 2. Context Diagram

```
                   ┌─────────────────────────────────┐
                   │         User (single)           │
                   │  kelola playlist · putar video  │
                   └───────────────┬─────────────────┘
                                   │ klik / paste URL
                                   ▼
   ┌───────────────────────────────────────────────────────────────┐
   │              Browser — YouTube Playlist Player                │
   │  index.html · styles/ · js/ (main, ui, store, playlists,       │
   │  youtube-url, metadata, player)                               │
   └───┬───────────────┬──────────────────┬──────────────────┬───────┘
       │ baca/tulis    │ GET oEmbed       │ load iframe API  │ export/import
       ▼               ▼                  ▼                  ▼
 ┌───────────┐  ┌────────────────┐  ┌──────────────────┐  ┌──────────────┐
 │localStorage│  │ YouTube oEmbed │  │ YouTube IFrame   │  │ File System  │
 │ytpp.state │  │ (judul, thumb) │  │ Player API       │  │ (*.json)     │
 │   .v1     │  │ tanpa API key  │  │ (playback)       │  │              │
 └───────────┘  └────────────────┘  └──────────────────┘  └──────────────┘
```

Aliran data utama: User → UI → `playlists`/`youtube-url` → `store` → `localStorage`. Metadata: `metadata` → oEmbed → `store`. Playback: `player` → IFrame API → event `onStateChange` → `player` → `ui`.

---

## 3. Module Architecture

| Modul | Purpose | Responsibilities | Dependencies | Owned Data | Public Interface |
|---|---|---|---|---|---|
| `main.js` | Composition root | Bootstrap, inisialisasi modul, wiring event | semua | tidak ada | `YTPP.main.init()` |
| `ui.js` | Presentation | Render sidebar/player/daftar, toast, empty/error state, focus | `store`, `playlists`, `player` (read-only) | DOM refs | `render(state)`, `toast(msg, type)`, `bindEvents(handlers)` |
| `store.js` | State + persistence | `AppState`, validasi skema, load/save debounce, export/import | `localStorage`, File API | `AppState` | `getState()`, `commit(fn)`, `validateState()`, `exportJSON()`, `importJSON(text, mode)` |
| `playlists.js` | Domain playlist & video | CRUD playlist/video, dedup `videoId`, reorder, atur aktif, search | `store` | aturan bisnis playlist | `createPlaylist`, `rename`, `remove`, `addVideos`, `removeVideo`, `moveVideo`, `setActive`, `search` |
| `youtube-url.js` | Domain URL | Parse/normalisasi 5 format URL → `videoId` 11 char | — | regex & aturan format | `parseUrl(input): {valid, videoId, canonical}` |
| `metadata.js` | Adapter oEmbed | Fetch judul/thumbnail, cache, fallback, retry 1× | `youtube-url`, `store` (cache) | cache metadata | `enrich(video): Promise<Video>` |
| `player.js` | Adapter + state machine playback | Init IFrame API, `loadVideoById`, auto-next, shuffle queue, repeat cycle, error handling | `store`, `ui` (callback) | queue & mode playback (non-persistent) | `init(el)`, `play(videoId)`, `next()`, `prev()`, `toggleShuffle()`, `cycleRepeat()`, `onEnded` |

Aturan batas modul:
- `ui.js` **dilarang** memanggil `localStorage` atau oEmbed.
- `player.js` **dilarang** mengubah `playlists`; hanya membaca dan memanggil callback `onEnded`.
- `metadata.js` **dilarang** menulis state langsung; mengembalikan `Video` yang sudah diperkaya untuk dipasang oleh `playlists`.
- `store.js` satu-satunya penulis `localStorage` dan validator skema.

---

## 4. Layer Architecture

```
┌─ Presentation ───────────────────────────────────────────────┐
│ index.html · styles/{base,layout,components}.css · ui.js     │
│ Tanggung jawab: tampilan, interaksi, state loading/empty/error│
└───────────────────────────┬───────────────────────────────────┘
                            ▼
┌─ Application ────────────────────────────────────────────────┐
│ main.js · player.js (orchestration + state machine playback)  │
│ Tanggung jawab: alur kerja, event, koordinasi modul           │
└───────────────────────────┬───────────────────────────────────┘
                            ▼
┌─ Domain ─────────────────────────────────────────────────────┐
│ playlists.js · youtube-url.js                               │
│ Tanggung jawab: aturan bisnis, validasi, dedup, urutan       │
└───────────────────────────┬───────────────────────────────────┘
                            ▼
┌─ Infrastructure ─────────────────────────────────────────────┐
│ store.js (localStorage) · metadata.js (oEmbed) ·             │
│ player.js adapter (IFrame API) · File API                    │
└───────────────────────────────────────────────────────────────┘
```

---

## 5. Feature Architecture

| FR | Purpose | Input | Output | Dependencies | Events | Audit |
|---|---|---|---|---|---|---|
| FR-001 | Kelola playlist | nama | Playlist baru/ubah/hapus | store | `playlist:created/renamed/removed` | `updatedAt` |
| FR-002 | Tambah video | teks URL | Video[] di playlist aktif | url, metadata, playlists, store | `videos:added` | `updatedAt` |
| FR-003 | Validasi URL | string | `{valid, videoId}` | — | `url:rejected` | — |
| FR-004 | Dedup | videoId + list | status skip | playlists | `video:skipped` | — |
| FR-005 | Metadata | canonical URL | judul/thumbnail | oEmbed, cache | `metadata:fallback` | — |
| FR-006 | Playback | videoId | state player | IFrame API, store | `player:ended`, `player:error` | — |
| FR-007 | Kontrol | klik kontrol | state baru | player | `player:statechanged` | — |
| FR-008 | Persistensi | AppState | key localStorage | store | `store:saved`, `store:quotaerror` | `updatedAt` |
| FR-009 | Backup | file JSON | state baru | store, File API | `store:imported` | — |
| FR-010 | Hapus video | videoId | list tanpa video | store, player | `video:removed` | `updatedAt` |
| FR-011 | Urut | arah | order baru | store | `video:moved` | `updatedAt` |
| FR-012 | Edit video | judul/note | Video update | store | `video:updated` | `updatedAt` |
| FR-013 | Search | query | daftar tersaring | ui | — | — |

---

## 6. Data Flow Design

**Alur tambah video (FR-002/003/004/005/008):**
```
textarea → ui.bindEvents → main.handleAdd
  → youtube-url.parseUrl per baris
  → playlists.addVideos(validItems)  [dedup di sini]
  → metadata.enrich setiap item (async, timeout 5s, cache)
  → playlists.attachMetadata → store.commit(mutator)
  → store.validateState → debounce 300ms → localStorage.setItem
  → ui.render(state) + toast ringkasan
```

**Alur putar & auto-next (FR-006/007):**
```
klik Play (user gesture)
  → player.init("#player") → new YT.Player({host: youtube-nocookie.com})
  → player.play(firstVideoId) → loadVideoById
  → onStateChange(0=ENDED)
  → player.resolveNext(): repeat one ? sama : (shuffle ? acak : index+1)
  → tidak ada next + repeat off → stop
  → ui.highlightActive + ui.render
  → onError(100/101/150/153) → ui.errorState + tombol buka YouTube
```

**Alur import (FR-009):**
```
File input → FileReader.readAsText → store.validateState
  → gagal → toast merah, state lama utuh
  → sukses → mode Ganti (replace) atau Gabung (playlist dengan ID baru bila konflik)
  → store.commit → save → ui.render
```

---

## 7. Integration Design

| Integrasi | Arah | Trigger | Payload | Error Handling | Retry |
|---|---|---|---|---|---|
| oEmbed | Keluar → masuk | Video ditambahkan & cache miss | `GET /oembed?url={canonical}&format=json` → `{title, thumbnail_url}` | 404/network → fallback `videoId`, badge metadata | 1× setelah 1 s |
| IFrame API | Keluar + event | Play/next/prev | `loadVideoById(videoId)`, event `onStateChange`, `onError` | 100/101/150 → pesan embed; 153 → panduan static server; 2/5 → skip | Tidak retry otomatis (user gesture) |
| localStorage | Keluar/masuk | Tiap commit | JSON `AppState` | QuotaExceeded → toast + export; unavailable → session-only | Tidak ada |
| File API | Masuk/keluar | Export/import | Blob JSON / `readAsText` | Parse/struktur invalid → tolak | User pilih file lagi |

`context7` mengonfirmasi: state player `-1/0/1/2/3/5` dengan `0 = ENDED`, dan error `2, 5, 100, 101, 150, 153`. Ini dipakai persis di `player.js`, bukan angka hasil tebakan.

---

## 8. Authorization Design

| Role | Resource | Permission |
|---|---|---|
| User (single) | Seluruh `AppState` | Read/Write/Delete penuh |
| User | YouTube oEmbed / IFrame | Akses publik anonim |

Tidak ada authentication, session, token, atau RLS server. "Authorization" hanya berarti browser sandbox + tidak ada endpoint privileged. Tidak ada kontrol frontend yang bisa dipakai sebagai pengganti keamanan server — dan memang tidak ada data lintas-user untuk dilindungi.

---

## 9. Audit Design

| Event | Actor | Timestamp | Before/After | Retention |
|---|---|---|---|---|
| Playlist dibuat/ubah/hapus | User lokal | `Playlist.updatedAt` (ISO) | Tidak disimpan (detail sengaja dihilangkan) | Hingga playlist dihapus |
| Video ditambah/dihapus/dipindah | User lokal | `Playlist.updatedAt` | Tidak disimpan | Sama |
| Import/export | User lokal | Tidak dicatat | — | — |

Justifikasi: PRD §21 menyatakan audit before/after & IP/device **sengaja N/A** untuk privasi & kesederhanaan (ASM-001). Tidak ada `audit_logs` collection.

---

## 10. Observability Design

| Jenis | Implementasi | Tujuan |
|---|---|---|
| Application log | `console.info` berprefix `[YTPP]` saat init/save/import | Debug lokal |
| Error log | `console.error` + toast untuk oEmbed, quota, import, player error | User & developer |
| Activity log | Tidak ada (privasi) | — |
| Audit log | Tidak ada (lihat §9) | — |
| Monitoring/alerting | Tidak ada (tanpa server/telemetri) | — |
| Health check | `store.validateState()` saat load → banner bila state korup | Early warning |

---

## 11. Security Design

- **Data isolation:** Browser origin + `localStorage` per origin. Tidak ada storage lintas-origin.
- **XSS defense:** Seluruh string user (`name`, `title`, `note`, `videoId`) dirender via `textContent`/`createTextNode`; `innerHTML` hanya untuk markup statik yang tidak mengandung data user.
- **URL safety:** `videoId` harus lolos regex `[A-Za-z0-9_-]{11}` sebelum dipakai sebagai parameter player; URL tidak pernah disuntikkan ke `src` bebas.
- **Import safety:** `validateState()` + batas ukuran 5 MB + `schemaVersion` sebelum `JSON.parse` hasil dipakai; field asing dibuang.
- **Secrets:** Tidak ada API key/token di source. oEmbed dan IFrame API bersifat publik.
- **Rate limiting:** throttle klien 200 ms antar request oEmbed + cache, bukan server-side.
- **Session:** Tidak ada.
- **Embed domain:** Gunakan `https://www.youtube-nocookie.com/iframe_api` bila kompatibel, fallback ke `www.youtube.com`; fallback dicatat di console (NFR-010).

---

## 12. Performance Strategy

- Metadata di-fetch **lazily** dan di-cache per `videoId` (memory + `localStorage` ringkas).
- `store.commit` di-debounce 300 ms; render daftar memakai `DocumentFragment` sekali insert.
- Player dibuat **satu kali**, pindah video via `loadVideoById` (bukan recreate iframe).
- Cari/filter linear; tidak ada index DB. Target: mutasi < 200 ms pada 500 item (NFR-001).
- Tidak ada paginasi untuk v1; bila > 500 item, terapkan windowing di `ui.js` (future).

---

## 13. Scalability Strategy

| Metrik | Kapasitas saat ini | Growth | Approach |
|---|---|---|---|
| User | 1 perangkat | 1 | Tidak perlu scale out |
| Playlist | ≤ 50 | ≤ 200 | Linear array |
| Video | ≤ 500/playlist, 25k total | 50k | Windowing rendering bila perlu |
| Storage | ± 150 KB / 500 video | ~7 MB pada 25k | Risiko quota → export JSON |
| Scaling | Vertical (browser/perangkat) | Optimasi render | Tidak ada horizontal scaling |

---

## 14. Deployment Architecture

```
Produksi (target user):
  git push → GitHub repo → Settings → Pages → Deploy from branch main / (root)
  https://<user>.github.io/<repo>/   (HTTPS → Referer terkirim, playback aman)

Development lokal:
  python3 -m http.server 8080  →  http://localhost:8080
  file:// hanya untuk kelola data (RISK-009)

Rollback: revert commit → GitHub Pages otomatis republish. Tanpa migrasi DB.
Environment: tidak ada env var, tidak ada secret, tidak ada build step.
Wajib: path relatif di index.html (./styles/..., ./js/...); opsional .nojekyll.
Catatan origin: localStorage GitHub Pages berada di origin <user>.github.io
→ gunakan prefix kunci `ytpp.*` agar tidak tabrakan dengan project site lain.
```

---

## 15. Architecture Decision Records

| ADR | Decision | Reason | Alternatives | Tradeoff | Final |
|---|---|---|---|---|---|
| ADR-001 | Vanilla HTML/CSS/JS, tanpa framework | Request user eksplisit | Next.js, React | Kehilangan tooling, tapi 0 dependency | ✅ |
| ADR-002 | Satu kunci `localStorage` berisi JSON utuh | Single-user, < 5 MB, sinkron & sederhana | IndexedDB, multi-key | Tidak ada query; kuota terbatas | ✅ |
| ADR-003 | oEmbed untuk metadata | Tanpa API key | YouTube Data API | Tidak ada durasi/statistik | ✅ |
| ADR-004 | Data video **nested** di playlist, bukan tabel normal | Tidak ada RDBMS;imodal baca seluruh playlist | Normalisasi manual | Duplikat struktur, tapi JS sederhana | ✅ |
| ADR-005 | Satu instance `YT.Player`, pindah via `loadVideoById` | Hindari recreate iframe | Buat player baru tiap video | State harus dikelola manual | ✅ |
| ADR-006 | `youtube-nocookie.com` sebagai host embed | Privasi (NFR-010) | `youtube.com` | Perlu fallback bila gagal | ✅ |
| ADR-007 | Classic script IIFE namespace `YTPP`, bukan ES module | ES module diblokir CORS di `file://` | ES modules + server wajib | Tanpa `import`/`export` statis | ✅ |
| ADR-008 | Hosting GitHub Pages (HTTPS) sebagai produksi; static server lokal untuk dev | YouTube error 153 bila tanpa `Referer`; GitHub Pages mengirim `Referer` & gratis | File:// saja, Vercel | Perlu path relatif & origin localStorage bersama | ✅ |
| ADR-009 | Tidak ada audit log detail | Privasi & scope personal | `audit_logs` lokal | Tidak ada forensic history | ✅ |

---

## 16. Risks

| ID | Risiko | Dampak | Mitigasi Arsitektur |
|---|---|---|---|
| RISK-001 | oEmbed 404/offline | Judul kosong | Adapter + fallback + cache (ADR-003) |
| RISK-002 | Embed disabled | Tidak bisa putar | `onError` → link YouTube (ADR-005) |
| RISK-003 | Autoplay diblokir | Tidak langsung jalan | Init setelah user gesture |
| RISK-004 | Kuota localStorage | Save gagal | Quota handler + export |
| RISK-005 | XSS dari import | Injeksi DOM | `textContent` + validator + regex |
| RISK-006 | Schema drift | State lama invalid | `schemaVersion` + migrasi |
| RISK-009 | error 153 di `file://` | Playback gagal | Produksi via GitHub Pages HTTPS; dev via static server; pesan khusus |

---

## 17. Recommendations

1. Implementasikan urutan inisialisasi: `store → playlists → metadata → player → ui → main`; jangan ubah urutan because dependency.
2. Simpan `schemaVersion` sejak versi pertama agar migrasi tidak mahal.
3. Uji dengan 500 video buatan sebelum rilis untuk memvalidasi NFR-001.
4. Pastikan tidak ada `innerHTML` dengan data user — ini gate keamanan paling kritis.
5. Tulis README dengan cara deploy GitHub Pages (path relatif wajib) dan perintah `python3 -m http.server 8080` untuk development.

**Validation Checklist:** modules ✓ · responsibilities ✓ · permissions ✓ · integrations ✓ · audit strategy ✓ (N/A beralasan) · scalability ✓ · observability ✓ · deployment ✓ · risks ✓. **Gate arsitektur: PASS.**

---

# PART B — STORAGE DESIGN (`database-architect-pro`)

## B1. Database Overview

Tidak ada RDBMS. "Database" = dokumen JSON tunggal di `localStorage` dengan kunci **`ytpp.state.v1`**. Pendekatan: **document store**, bukan normalized relational. Seluruh constraint ditegakkan oleh `store.validateState()` di aplikasi (application-level constraints), karena tidak ada DB engine.

Schema ringkas:
```
AppState {
  schemaVersion: 1,
  activePlaylistId: string|null,
  settings: { shuffle: boolean, repeatMode: "off"|"all"|"one", volume: 0..100 },
  playlists: Playlist[]
}
Playlist { id, name, createdAt, updatedAt, videos: Video[] }
Video { id, videoId, url, title, thumbnail, note?, addedAt, order, metadataStatus }
```

## B2. Entity List

| Entity | Purpose | Owner | Lifecycle | Retention | Audit |
|---|---|---|---|---|---|
| `AppState` | Root aggregat | User | Ada sejak pertama kali app dibuka | Selama browser menyimpan | `schemaVersion` |
| `Playlist` | Wadah video | User | Dibuat → diubah → dihapus | Sampai dihapus | `updatedAt` |
| `Video` | Satu entri YouTube | User | Ditambah → diedit/diurut → dihapus | Mengikuti Playlist | via `Playlist.updatedAt` |
| `MetadataCache` | Cache oEmbed (opsional di `localStorage`) | App | Diisi saat fetch, bisa expire 7 hari | Bisa dibersihkan kapan saja | — |

## B3. Entity Definitions

- **AppState** — atribut seperti B1. Unique: hanya satu dokumen per origin. Validation: `playlists` array; `activePlaylistId` harus ada di `playlists` atau `null`; `repeatMode` salah satu enum.
- **Playlist** — `id` UUID v4 (PK), `name` 1–80 char, `createdAt`/`updatedAt` ISO, `videos` array. Tidak ada `deleted_at` (hard delete + konfirmasi UI).
- **Video** — `id` UUID v4 (PK), `videoId` `[A-Za-z0-9_-]{11}`, `url` canonical, `title` ≤ 120, `thumbnail` URL/placeholder token, `note` ≤ 500, `addedAt` ISO, `order` integer unik per playlist, `metadataStatus` enum `fetched|fallback`.
- **MetadataCache** — key = `videoId`, value = `{title, thumbnail_url, fetchedAt}`; TTL 7 hari; disimpan di kunci terpisah `ytpp.meta.v1` agar tidak membengkakkan state utama.

## B4. Relationship Map

```
AppState (1) ──────< (N) Playlist        [activePlaylistId → Playlist.id, logical]
Playlist (1) ──────< (N) Video            [nested array]
Video (N) ─────────> (1) MetadataCache   [videoId → cache key, optional]
```

Tidak ada N:N. Tidak ada orphan: `validateState()` membuang video tanpa `videoId` valid dan playlist tanpa `id`.

## B5. ERD

(Sama dengan PRD §13 — text ERD; ringkasan di B1/B4 di atas.)

## B6. Table / Collection Definitions

| "Table" | Bentuk | PK | Standard columns |
|---|---|---|---|
| AppState | 1 objek JSON | `schemaVersion` (bukan PK, penanda versi) | `schemaVersion` |
| Playlists | Array of object | `id` UUID | `createdAt`, `updatedAt` |
| Videos | Nested array | `id` UUID | `addedAt`, `order`, `metadataStatus` |
| MetadataCache | Object map | `videoId` | `fetchedAt` |

Column standar RDBMS (`created_by`, `updated_by`, `deleted_at`, `deleted_by`) **tidak dipakai**: tidak ada actor selain User, dan delete bersifat permanen dengan konfirmasi UI (ADR-009).

## B7. Constraints

| Constraint | Aturan | Ditegakkan oleh |
|---|---|---|
| PK | UUID v4 unik | `crypto.randomUUID()` + fallback |
| Unique business key | `videoId` unik **per playlist** | `playlists.addVideos` (FR-004) |
| Unique order | `order` unik per playlist, 0..N-1 | `moveVideo` normalisasi |
| Check | `videoId` regex 11 char | `youtube-url.parseUrl` + `validateState` |
| Check | `repeatMode` enum | `validateState` |
| Check | `name` 1–80 char | `validateState` + UI |
| Referential | `activePlaylistId` exists | `validateState` |
| Size | JSON < 4 MB | `store.commit` |

## B8. Index Strategy

Tidak ada index fisik. Pengganti:
- "Primary index": `Map<id, Playlist>` dibangun di memori saat load (lookup O(1)).
- "Search index": array `videos` dicari linear; `ui.search` memakai `filter` (≤ 500 item).
- "Reporting index": N/A (tanpa report).
- "Composite index": N/A.
- Cache index: `MetadataCache` berbentuk object map → lookup `videoId` O(1).

## B9. Unique Constraints

- `Playlist.id` unik (UUID).
- `Video.id` unik (UUID).
- `(playlist.id, video.videoId)` unik — kunci natural yang dicegah duplikatnya di FR-004.
- Nama playlist **tidak** unik (sengaja; dibedakan `id`).

## B10. Audit Strategy

Tidak ada tabel `audit_logs` (ADR-009). Satu-satunya jejak: `Playlist.updatedAt` diperbarui pada mutasi apa pun di playlist itu. Tidak ada before/after value, tidak ada IP/device. Sesuai PRD §21 dan ASM-001.

## B11. RLS Matrix

| Role | Rows accessible | Catatan |
|---|---|---|
| User (single) | Semua | Tidak ada server, tidak ada session |
| Anonim / user lain | Tidak ada akses (berada di origin/browser berbeda) | Isolasi oleh browser, bukan RLS |

RLS database **N/A** — tidak ada Postgres. Pengganti: validator skema saat load/import dan sandboxed origin browser. Tidak ada kontrol server yang bisa dilewati.

## B12. Reporting Strategy

N/A. Tidak ada query agregat berat. Bila future "Ringkasan Koleksi" ditambahkan, hitung di memori dari `AppState` (jumlah playlist/video), tanpa index tambahan.

## B13. Migration Strategy

| Skenario | Penanganan |
|---|---|
| Initial | Tulis `schemaVersion: 1` saat state pertama dibuat |
| Incremental | `migrate(state)` sesuai `schemaVersion` sebelum `validateState()` |
| Rollback | Simpan file JSON backup sebelum migrasi (manual) |
| Backfill | Field baru diisi default (`note: ""`, `metadataStatus: "fallback"`) |
| Unknown version | Tolak + pesan, jangan overwrite state lama |

## B14. Backup Strategy

| Aspek | Nilai |
|---|---|
| Frequency | Manual oleh user, disarankan tiap selesai sesi besar |
| Format | `ytpp-backup-YYYYMMDD.json` (Full `AppState`) |
| Retention | 3 file terakhir di perangkat user |
| RTO | Hitungan detik (pilih file → Import) |
| RPO | Sejak export terakhir |
| Recovery | `importJSON` + `validateState` + `commit` |

## B15. Retention Strategy

| Entity | Retention | Delete |
|---|---|---|
| Playlist/Video | Sampai user hapus (hard delete + konfirmasi) | Langsung dari array + save |
| MetadataCache | 7 hari sejak `fetchedAt` | Lazy purge saat load |
| Backup JSON | 3 file terakhir | Manual |

Tidak ada compliance/legal retention requirement untuk tool personal.

## B16. Security Design

- Tidak ada koneksi DB, tidak ada credential, tidak ada encryption at rest selain perlindungan OS/browser.
- Serangan relevan: XSS via data user → dicegah dengan `textContent` (lihat Part A §11).
- Import JSON → validasi + batas ukuran + pembuangan field asing.
- Tidak ada SQL injection (tidak ada SQL).
- Tidak ada secrets di source.

## B17. Risks

| Risiko | Mitigasi |
|---|---|
| Kuota localStorage ~5 MB | Export rutin, MetadataCache terpisah & expire |
| State korup karena edit manual | `validateState()` + banner, tawarkan import backup |
| Kehilangan data saat clear site data | Backup JSON |
| Schema berubah tanpa migrasi | `schemaVersion` sejak v1 |
| Duplikat videoId | Unique constraint application-level |

## B18. Recommendations

1. Jangan menambah IndexedDB sebelum benar-benar melewati 4 MB — kompleksitas tidak sepadan.
2. Simpan cache metadata di kunci terpisah agar state utama tetap ringan.
3. Uji `importJSON` dengan file berisi field asing & string HTML sebelum rilis.
4. Sertakan `schemaVersion` di semua backup.

**Validation Checklist:** entities ✓ · relationships ✓ · constraints ✓ · "index" strategy ✓ (in-memory) · RLS ✓ (N/A beralasan) · audit ✓ (N/A beralasan) · retention ✓ · backup ✓ · reporting ✓ (N/A). **Gate storage: PASS.**

---

## Catatan Orchestrator (Phase 3)

- Current Phase: **Phase 3 — Architecture (system + storage)**
- Current Skill: **`project-architect-pro`** → **`database-architect-pro`**
- Companion Checklist: none
- MCP Tools Invoked: **context7** (`resolve-library-id`, `query-docs` ×2 untuk IFrame Player API)
- Completed Deliverables: `docs/prd.md` (final, traceable), `docs/architecture.md` (17 bagian sistem + 18 bagian storage, 9 ADR)
- Blocked Items: tidak ada
- Open Risks: RISK-002/003/004/005/006/009 — semua sudah punya mitigasi desain; diverifikasi lagi di QA/Security
- Next Action: Phase 4 UI/UX (`ui-designer-pro`) — proyek ini **punya UI**, dan stack-nya CSS vanilla (bukan Pencil/React)
- Next Skill To Invoke: **`ui-designer-pro`**
- Gate: Architecture **PASS**; STOP setelah arsitektur.
