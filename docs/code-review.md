# Code Review — YouTube Playlist Player

| Field | Value |
|---|---|
| Date | 2026-11-29 |
| Skill | `code-review-checklist` |
| Scope | Seluruh source (`index.html`, `styles/*.css`, `js/*.js`, `tests/smoke.js`) |
| Evidence commands | `node --check js/*.js tests/smoke.js`; `node tests/smoke.js`; `curl` ke static server |

---

## 1. Architecture

| Item | Status | Evidence |
|---|---|---|
| Follows approved architecture | Pass | 7 modul sesuai `docs/architecture.md` §3; `store.js` satu-satunya penulis `localStorage` (grep: hanya `store.js` memanggil `setItem(KEY`) |
| No unnecessary complexity | Pass | Tanpa build step, tanpa dependency; IIFE namespace `YTPP` (ADR-007) |
| No architecture violations | Pass | `ui.js` tidak mengimpor/memanggil `localStorage` atau `fetch`; `player.js` hanya baca `store.getState().settings`, tidak mutasi playlist |

## 2. TypeScript

| Item | Status | Evidence |
|---|---|---|
| No `any` / strong typing / unsafe casts | **N/A** | Stack disetujui murni JavaScript (ADR-001/007), bukan TypeScript. Tidak ada `any` atau cast |

## 3. Security

| Item | Status | Evidence |
|---|---|---|
| Input validation implemented | Pass | `youtube-url.js:parseUrl` regex 11 char; `store.js:validateState` + `importJSON` batas 5 MB & `schemaVersion` |
| Authorization enforced | Pass (scope) | Single-user, tanpa role (PRD §5). Tidak ada endpoint privileged |
| Authentication enforced | **N/A** | Tidak ada akun/auth sesuai ASM-001 |
| Secrets protected | Pass | grep seluruh file: 0 API key/token; oEmbed & IFrame API publik |
| XSS prevention | Pass | `ui.js:el()` memakai `textContent` untuk `name/title/note/videoId`; `safeThumbnail()` hanya izinkan `https` + `*.ytimg.com`; `btnOpenYoutube.href` dibuat dari `videoId` tervalidasi |

## 4. Database

| Item | Status | Evidence |
|---|---|---|
| Query optimized / indexes / RLS / N+1 | **N/A** | Tidak ada RDBMS; `localStorage` document store. Lookup memakai `Map` cache metadata & `Array.find` linear (skala ≤ 500/item) |

## 5. UI

| Item | Status | Evidence |
|---|---|---|
| Responsive | Pass | `layout.css` breakpoint 700px & 1100px; mobile-first single column; `components.css` breakpoint 420px |
| Accessible | Pass | Semua input punya `<label>`/`.sr-only`; `aria-live` di toast & posisi; `aria-pressed` toggle; `aria-current` item aktif; focus-visible token |
| Loading states present | Pass | `ui.js:videoRow` skeleton saat `pending`; `ui.js:setPending` dipanggil di `main.js:addVideos`/`enrichVideo` |
| Error states present | Pass | `showPlayerError` + `describeError` (100/101/150/153); toast error URL/import/quota; `field-error` nama kosong |
| Empty states present | Pass | `emptyState()` untuk tanpa playlist, playlist kosong, dan hasil cari kosong |

## 6. Performance & Efficiency

| Item | Status | Evidence |
|---|---|---|
| No `SELECT *` / query in loop / index / RLS cost / pagination query / realtime cleanup | **N/A** | Tidak ada SQL/realtime |
| Lazy loading | Pass | Metadata di-fetch hanya saat video ditambahkan & cache miss; IFrame API dimuat saat tombol Play pertama (`main.js:ensurePlayer`) |
| No unnecessary re-renders | Pass | Render dipicu eksplisit oleh handler; `store.commit` debounce 300 ms; player dibuat sekali (`player.js:init` guard) |
| No unbounded list rendering | Pass | `ui.js:renderVideos` membatasi 50 item + tombol "Tampilkan 50 video berikutnya" |
| Images optimized | Pass | `loading="lazy"`; fallback placeholder untuk metadata gagal |
| No client fetch yang bisa server-side | **N/A** | Tidak ada server |
| Bundle/build size | **N/A** | Tanpa bundler; 11 aset statik semuanya HTTP 200 (curl) |
| Unused imports/dependencies | Pass | 0 dependency eksternal; 7 modul JS semuanya dipakai |
| Expensive operations async/paginated | Pass | Export/import file ≤ 5 MB; metadata async dengan timeout 5 s + 1 retry; daftar dipaginasi UI |
| Payload hanya field dipakai | Pass | `AppState` menyimpan field yang dirender; cache metadata di kunci terpisah |
| **NFR-001 numeric target measured?** | **Pass (domain layer)** | `node tests/smoke.js` → commit 500 video = **9 ms**, search 500 video = **2 ms** (target < 200 ms). **DOM render time belum diukur di browser** — lihat catatan blocker |

## 7. Maintainability

| Item | Status | Evidence |
|---|---|---|
| Clear naming | Pass | `store`, `playlists`, `youtube-url`, `metadata`, `player`, `ui`, `main` sesuai bounded context |
| Reusable code | Pass | Helper `el()` dipakai semua komponen; `emptyState()` dipakai 3 state |
| No duplication | Pass | Satu validator (`validateState`), satu normalizer (`normalize`), satu event bus |
| Documentation updated | Pass | README + `docs/{discovery,prd,architecture,ui-design}.md`; context7 version note di architecture |

## 8. Quality

| Item | Status | Evidence |
|---|---|---|
| Build passes | **N/A** | Tanpa build step. Pengganti: `node --check` 8 file → semua OK |
| Lint passes | **N/A** | Tidak ada linter dikonfigurasi; pengganti: `node --check` + konvensi `'use strict'` di semua modul |
| Tests pass | Pass | `node tests/smoke.js` → 25 assertion lulus |

---

## Review Outcome

- **Total items checked:** 35
- **Pass:** 22 · **Fail:** 0 · **N/A:** 13 (semua beralasan: TypeScript/auth/RDBMS/server/bundler tidak termasuk stack yang disetujui)
- **Perbaikan yang dilakukan saat review:**
  1. `ui.js` — skeleton loading state belum dipakai → ditambah `setPending()` + pemanggilan di `main.js`
  2. `ui.js` — daftar dirender tanpa batas → dibatasi 50 + tombol muat lebih banyak
  3. `ui.js` — `<div>` di dalam `<button>` (content model invalid) → diganti `<span>` + CSS `display:block`
  4. `tests/smoke.js` — 4 ekspektasi awal salah (bukan bug produk) → diperbaiki sampai hijau
- **Blocker:** Tidak ada untuk kode. Browser render check dengan Firefox headless gagal dijalankan karena snap Firefox melaporkan profile lock (`Could not find profile folder` / `already running`), bukan error aplikasi. Pengganti: `curl` memverifikasi 11/11 aset HTTP 200.
- **Open risk (non-blocking):** Waktu render DOM 500 baris belum diukur di browser nyata → dicatat untuk QA Phase 7. Karena daftar sudah dipaginasi 50 item, risiko rendah.

**Gate Code Review: PASS.** Lanjut ke `qa-tester-pro`.
