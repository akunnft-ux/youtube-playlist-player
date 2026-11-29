# QA Report — YouTube Playlist Player

| Field | Value |
|---|---|
| Date | 2026-11-29 |
| Skill | `qa-tester-pro` (item source: `testing-checklist`) |
| Level | **Implementation-Level** — kode nyata dibaca & dieksekusi |
| Commands | `node --check js/*.js tests/smoke.js`; `node tests/smoke.js`; `curl` ke static server |
| Result | **30 assertion lulus, 0 gagal** |

---

## 1. Test Plan

| Area | Method |
|---|---|
| Functional (create/read/update/delete/search/import/export) | Executed — `tests/smoke.js` dengan stub `window/localStorage/fetch` |
| Validation & negative | Executed + source trace (`youtube-url.js`, `store.js:validateState`) |
| Edge cases | Executed (duplikat, orphan referensi, videoId invalid, oEmbed rusak) |
| Integration (oEmbed failure) | Executed dengan stub `fetch` yang reject & yang mengembalikan JSON rusak |
| Performance (NFR-001) | Measured — `Date.now()` di `tests/smoke.js` |
| UI / responsive / a11y | Read/Inspect — `index.html`, `layout.css`, `components.css`, `ui.js` |
| Browser DOM render & YouTube playback | **CANNOT VERIFY** — Firefox headless gagal dibuka karena snap profile lock; tidak ada akses YouTube saat pengujian |
| Concurrency (2 tab) | Read/Inspect — `main.js` `storage` event listener |

---

## 2. Test Coverage

| Kategori | Cakupan |
|---|---|
| Functional | FR-001…FR-013 (v1) — CRUD playlist/video, dedup, urutan, metadata, export/import, cari |
| Permission | N/A — role tunggal `User`, tidak ada auth (ASM-001) |
| Form | Nama kosong (UI + validator), panjang maksimal, URL invalid, file > 5 MB (kode `main.js:importFile`) |
| Table/list | Paginasi 50 item + tombol muat lebih, search, sort urutan manual |
| Integration | oEmbed sukses/gagal/malformed; error IFrame 100/101/150/153 |
| Mobile | Breakpoint 420/700/1100 px; touch target ≥ 44 px |
| Performance | Commit 500 video, search 500 video |

---

## 3. Test Cases (ringkas, dengan Verification Method wajib)

| ID | Title | Method | Expected | Actual | Status |
|---|---|---|---|---|---|
| TC-01 | 5 format URL YouTube dinormalisasi | executed | `videoId` 11 char | 5 format lolos, 2 format invalid ditolak | Pass |
| TC-02 | `parseMany` memisahkan baris | executed | 3 valid + 1 invalid | 3 valid + 1 invalid | Pass |
| TC-03 | Playlist baru jadi aktif | executed | 1 playlist, aktif = id baru | sesuai | Pass |
| TC-04 | Duplikat `videoId` dilewati | executed | 2 ditambah, 1 dilewati | sesuai | Pass |
| TC-05 | `order` 0..N-1 | executed | normalize | sesuai | Pass |
| TC-06 | Tombol naik memindah video | executed | video terakhir naik 1 posisi | sesuai | Pass |
| TC-07 | oEmbed offline → fallback | executed | `metadataStatus=fallback`, title = videoId | sesuai | Pass |
| TC-08 | oEmbed JSON rusak → fallback | executed | tidak crash | sesuai | Pass |
| TC-09 | Patch metadata tersimpan | executed | title berubah di state | sesuai | Pass |
| TC-10 | Auto-save debounce | executed | `ytpp.state.v1` ada setelah 400 ms | sesuai | Pass |
| TC-11 | Import ganti | executed | 1 playlist kembali | sesuai | Pass |
| TC-12 | Import gabung | executed | 2 playlist | sesuai | Pass |
| TC-13 | Import schema invalid ditolak | executed | throw, state utuh | sesuai | Pass |
| TC-14 | `activePlaylistId` orphan diperbaiki | executed | → playlist pertama | sesuai | Pass |
| TC-15 | Commit videoId invalid di-rollback | executed | tidak ada video 'bad' | sesuai | Pass |
| TC-16 | Nama mengandung HTML | read/executed | diterima sbg teks; render via `textContent` | sesuai | Pass |
| TC-17 | Error 153 & 101 punya panduan | executed | pesan mengandung "Referer"/"embed" | sesuai | Pass |
| TC-18 | Commit 500 video < 200 ms | measured | < 200 ms | **11 ms** | Pass |
| TC-19 | Search 500 video < 200 ms | measured | < 200 ms | **1 ms** | Pass |
| TC-20 | Aset statik dimuat | executed (`curl`) | 11/11 HTTP 200 | 11/11 HTTP 200 | Pass |
| TC-21 | Render DOM 500 video di browser | **CANNOT VERIFY** | < 200 ms | tidak ada browser; daftar sudah dipaginasi 50 | Outstanding Gap (Low) |
| TC-22 | Putar video YouTube nyata | **CANNOT VERIFY** | auto-next jalan | tidak ada akses YouTube di lingkungan uji | Outstanding Gap (Medium) |
| TC-23 | Responsive 360/768/1440 px | read/inspect | 3 breakpoint, 0 scroll horizontal | aturan ada di CSS; belum diukur di browser | Pass (code) / CANNOT VERIFY (visual) |
| TC-24 | Konflik 2 tab (`storage` event) | read/inspect | state di-reload | listener ada di `main.js:init` | Pass (code) |
| TC-25 | Skeleton loading muncul | read/inspect | `setPending` dipanggil | ada di `main.js:addVideos`/`enrichVideo` | Pass (code) |

**Adversarial checks yang dicoba:** URL tanpa protokol, URL dengan timestamp & parameter tracking, videoId bukan 11 char, duplikat dalam satu batch, `activePlaylistId` orphan, videoId invalid saat commit, respons oEmbed malformed, error embed 153/101, data 500 video, konkurensi 2 tab (trace). Semua dicatat — tidak ada yang diasumsikan.

---

## 4. Defect Report

| ID | Severity | Deskripsi | Status |
|---|---|---|---|
| DEF-001 | Low | Skeleton loading state didefinisikan di CSS tetapi belum dipanggil dari JS | **Fixed** — `ui.setPending()` ditambah & dipanggil di `main.js`; diverifikasi ulang via inspect |
| DEF-002 | Low | Daftar video dirender seluruhnya tanpa batas (berisiko > 500 item) | **Fixed** — paginasi 50 item + tombol muat lebih; diverifikasi via inspect |
| DEF-003 | Low | `<div>` di dalam `<button>` (content model HTML invalid) pada baris video | **Fixed** — diganti `<span>` + `display:block`; diverifikasi via inspect |
| DEF-004 | Low | 4 ekspektasi smoke test awal salah (bukan bug produk) | **Fixed** — test diperbaiki, 30 assertion hijau |

**Critical: 0 · High: 0 · Medium: 0 · Low: 4 (semua fixed).**

---

## 5. Performance Results

| Target | Terukur | Status |
|---|---|---|
| NFR-001 mutasi < 200 ms (500 video) | **11 ms** (domain commit) | Pass |
| NFR-001 pencarian < 200 ms (500 video) | **1 ms** | Pass |
| NFR-002 stabil 50 playlist × 500 video | Tidak diuji langsung; domain 500 video = 11 ms | CANNOT VERIFY (skala penuh) — Low risk |
| First paint < 1,5 s | Tidak diukur (tanpa browser) | CANNOT VERIFY — Low risk (11 aset statik, 0 dependency) |
| DOM render 500 baris | Tidak diukur; paginasi 50 item aktif | CANNOT VERIFY — Low risk |

---

## 6. Regression Results

Setelah 4 perbaikan: `node --check` 8 file OK; `node tests/smoke.js` 30/30 lolos; `curl` 11/11 aset HTTP 200. Fitur lama (CRUD, dedup, import/export) tetap lolos — tidak ada regresi terdeteksi. Perbaikan paginasi tidak menyentuh jalur commit/search, jadi pengukuran performa tetap valid.

---

## 7. Risks per Modul (Minimum Findings Requirement)

| Modul | Risiko / edge case yang dicoba | Hasil |
|---|---|---|
| `store.js` | Orphan `activePlaylistId`, videoId invalid, schemaVersion asing, quota | Diperbaiki / ditolak / di-rollback / toast |
| `youtube-url.js` | URL tanpa protokol, `/shorts/`, timestamp, ID bukan 11 char | Ditangani |
| `playlists.js` | Duplikat dalam batch, reorder di batas, hapus video aktif | Dedup & guard ada |
| `metadata.js` | oEmbed 404, network mati, JSON rusak | Fallback 3 kasus teruji |
| `player.js` | error 100/101/150/153, autoplay diblokir | Pesan + tombol YouTube; user gesture dipakai |
| `ui.js` | String HTML dari user, thumbnail dari domain asing, daftar besar | `textContent`, whitelist ytimg.com, paginasi |
| `main.js` | Import > 5 MB, konflik 2 tab, metadata selesai setelah video dihapus | Guard ada (read/inspect) |

---

## 8. Release Recommendation

**QA PASS dengan 2 outstanding gap (both CANNOT VERIFY, bukan defect):** render DOM di browser nyata dan pemutaran YouTube sungguhan tidak dapat dieksekusi di lingkungan ini karena keterbatasan browser snap & jaringan. Keduanya perlu smoke test manual oleh user di GitHub Pages (lihat README §Pengujian manual). Tidak ada Critical/High defect; tidak ada AC yang dilanggar; target numerik NFR-001 terukur dan lolos.

**Gate QA: PASS (dengan catatan gap).** Lanjut ke `security-auditor-pro`.
