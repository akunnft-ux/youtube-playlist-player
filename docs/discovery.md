# Discovery — YouTube Playlist Player (Web App)

Status: **Discovery selesai** · Tanggal: 2026-11-29 · Project folder: `youtube-playlist-player/`

---

## 1. Executive Summary

Web app statis murni HTML + CSS + JavaScript untuk membuat dan memutar playlist video YouTube. User menempelkan URL video YouTube, app menyimpan playlist di browser (`localStorage`), mengambil judul/thumbnail otomatis via YouTube oEmbed (tanpa API key), lalu memutar playlist memakai YouTube IFrame Player API dengan kontrol auto-next, shuffle, dan repeat. Tanpa backend, tanpa database server, tanpa build step.

**Klasifikasi project type:** Web application (ada UI), tetapi **Default Stack tidak dipakai** karena user secara eksplisit meminta pure HTML+JS+CSS. Stack = vanilla static files.

---

## 2. Problem Statement

User ingin mengurasi kumpulan video YouTube sendiri dan memutarnya berurutan dalam satu halaman, tanpa harus membuka YouTube satu per satu atau bergantung pada akun/playlist YouTube. Pain point: playlist bawaan YouTube terikat akun, sulit dipindah, dan tidak bisa dikustomisasi alur putarnya.

**Success definition:** User bisa membuat beberapa playlist, menambah video hanya dengan paste URL, menyimpan data otomatis di browser, memutar playlist dengan kontrol lengkap, dan memindahkan data lewat file JSON.

---

## 3. Stakeholders

| Stakeholder | Peran | Kebutuhan |
|---|---|---|
| End user (diri sendiri) | Primary | Buat, kelola, putar playlist dengan cepat |
| User di perangkat lain (masa depan) | Secondary | Import backup JSON, pakai file statis yang sama |

Admin/operator/management: **N/A** (tool personal, single-user).

---

## 4. User Roles

| Role | Responsibility | Permission | Restriction |
|---|---|---|---|
| User (single, default) | Buat/edit/hapus playlist & video, atur playback, export/import | Full akses ke semua fitur | Tidak ada login; data hanya di browser perangkat yang dipakai |

Tidak ada role tambahan pada release pertama.

---

## 5. Core Workflows

```
Buka app
  ├─ Buat playlist baru (nama) ──► simpan ke localStorage
  ├─ Pilih playlist aktif
  ├─ Tambah video (paste 1+ URL YouTube)
  │     ├─ validasi & normalisasi URL → videoId
  │     ├─ cek duplikat videoId
  │     ├─ fetch metadata via oEmbed (fallback videoId bila gagal)
  │     └─ simpan ke playlist aktif
  ├─ Kelola: edit judul/catatan, hapus video, urutkan, rename/hapus playlist
  ├─ Putar playlist
  │     ├─ inisialisasi YouTube IFrame Player API
  │     ├─ mainkan video aktif → auto-next
  │     ├─ kontrol: play/pause, next/prev, shuffle, repeat (off/all/one)
  │     └─ tampilkan posisi "ke-N dari M" + highlight video aktif
  └─ Backup: export JSON / import JSON
```

---

## 6. Functional Requirements

| ID | Requirement | Prioritas |
|---|---|---|
| FR-01 | Buat, rename, hapus playlist (multi-playlist) | Must |
| FR-02 | Tambah video dari URL YouTube individual (bisa banyak sekaligus, satu per baris) | Must |
| FR-03 | Validasi URL: `youtube.com/watch?v=`, `youtu.be/`, `/embed/`, `/shorts/`; tolak URL non-YouTube dengan pesan jelas | Must |
| FR-04 | Deteksi duplikat `videoId` dalam satu playlist → lewati + notifikasi | Must |
| FR-05 | Auto-fetch judul & thumbnail via oEmbed; fallback ke videoId bila gagal/offline | Must |
| FR-06 | Putar via YouTube IFrame Player API; auto-next saat video selesai | Must |
| FR-07 | Kontrol play/pause, next, prev, shuffle, repeat (off/all/one) | Must |
| FR-08 | Auto-save seluruh state ke `localStorage` | Must |
| FR-09 | Export seluruh data ke file JSON; import/validasi file JSON | Must |
| FR-10 | Hapus video dari playlist dengan konfirmasi | Must |
| FR-11 | Urutkan video (naik/turun) | Should |
| FR-12 | Edit judul/catatan video manual | Should |
| FR-13 | Search/filter video dalam playlist aktif | Could |
| FR-14 | Import dari URL playlist YouTube (bulk) | Future |
| FR-15 | Drag-and-drop reorder | Future |

---

## 7. Non-Functional Requirements

- **Stack:** HTML5 + CSS3 + vanilla ES modules JS. Tanpa framework, bundler, npm, atau server.
- **Cara jalan:** buka `index.html` langsung di browser (atau lewat static server lokal sederhana bila diperlukan).
- **Responsive:** nyaman di desktop dan mobile.
- **Performa:** metadata di-fetch lazily & di-cache; daftar render virtual tidak diperlukan untuk skala < 500 video.
- **Keandalan:** semua penyimpanan lokal; kegagalan jaringan hanya memengaruhi fetch metadata, bukan playlist yang sudah tersimpan.
- **Tanpa API key:** oEmbed tidak butuh key; IFrame API tidak butuh key.
- **Aksesibilitas:** label tombol, focus-visible, kontras teks memadai.

---

## 8. Reporting Requirements

Tidak ada report formal. **N/A** untuk release pertama.
Could-have: ringkasan jumlah playlist, jumlah video, total durasi (bila metadata durasi tersedia).

---

## 9. Integration Requirements

| Integrasi | Kegunaan | Catatan |
|---|---|---|
| YouTube IFrame Player API | Memutar video & auto-next via event `onStateChange` (ENDED = 0) | Butuh user gesture untuk autoplay; script dimuat dari `youtube.com` |
| YouTube oEmbed (`https://www.youtube.com/oembed?url=...&format=json`) | Judul & thumbnail | Tanpa API key; gagal untuk video private/terhapus → fallback |
| `localStorage` | Persistensi state | Kuota ~5 MB; tangani `QuotaExceededError` |
| File API + Blob URL | Export/import JSON | Validasi struktur sebelum apply |

---

## 10. Assumption Log

| Assumption | Reason | Impact | Status |
|---|---|---|---|
| Single user, tanpa login | Tool personal, diminta pure HTML | Sederhana; tidak ada auth/session | Confirmed (dari konfirmasi pilihan) |
| Multi-playlist didukung | Kata "buat playlist" bermakama bisa lebih dari satu | Perlu pemilih playlist aktif | Inferred |
| Input = URL video individual | User memilih opsi ini | Tidak ada import playlist URL di v1 | Confirmed |
| Data disimpan localStorage + export/import JSON | User memilih opsi ini | Tidak ada backend/DB | Confirmed |
| Auto-next + shuffle + repeat | User memilih opsi ini | Perlu state machine playback | Confirmed |
| Judul via oEmbed tanpa API key | User memilih opsi ini | Perlu fallback saat gagal | Confirmed |
| Video embed diizinkan oleh pemilik video | Platform YouTube | Video dengan embed disabled tidak bisa diputar | Unresolved (eksternal) |

---

## 11. Gap Analysis

- **Role/permission:** Tidak ada pembagian akses — disengaja (single-user).
- **Approval/audit:** Tidak ada — disengaja.
- **Reporting:** Tidak ada — disengaja.
- **Backend/DB:** Tidak ada — disengaja sesuai request pure static.
- **Urutan video:** Fit urut manual masuk Should-Have, belum diputus detail interaksinya.
- **Playlist kosong:** Perlu empty-state yang jelas (belum ada video).

---

## 12. Open Questions

1. Apakah urutan video perlu bisa di-drag langsung, atau cukup tombol naik/turun? *(Default: tombol naik/turun)*
2. Apakah catatan per video diperlukan di v1, atau cukup judul hasil oEmbed? *(Default: judul + catatan opsional)*
3. Apakah App perlu menangani video yang embed-nya dinonaktifkan dengan pesan khusus? *(Default: ya, tampilkan pesan "video tidak dapat diputar di embedded player")*

Semua bersifat non-blocking; default di atas dipakai bila tidak ada koreksi.

---

## 13. Risks

| Risiko | Dampak | Mitigasi |
|---|---|---|
| oEmbed gagal (video private/terhapus, jaringan mati) | Judul kosong | Fallback ke videoId; cache metadata |
| Video tidak mengizinkan embed | Tidak bisa diputar di app | Deteksi error IFrame API → pesan + tombol buka di YouTube |
| Autoplay diblokir browser | Play tidak langsung jalan | Minta user gesture (klik play) sebelum inisialisasi player |
| Kuota localStorage terlampaui | Data tidak tersimpan | Tangani error, sarankan export JSON |
| Import JSON berisi struktur berbahaya/XSS | DOM injection | Validasi skema + render dengan `textContent`, bukan `innerHTML` untuk data user |
| Perubahan struktur data di versi berikutnya | Backup lama tidak terbaca | Sertakan `schemaVersion` di JSON |

---

## 14. Feature Prioritization

- **Must Have:** FR-01 … FR-10
- **Should Have:** FR-11, FR-12, empty-state, error-state embed
- **Could Have:** FR-13, dark mode, shortcut keyboard
- **Future:** FR-14, drag-drop, PWA/offline shell, share via encoded URL

---

## 15. Recommendation

Discovery lengkap. Lanjut ke **PRD authoring** (`prd-architect-pro`, memakai `prd-template` sebagai struktur), dengan catatan penting: **jangan terapkan Default Stack** — konfirmasi stack vanilla HTML+CSS+JS di PRD. Arsitektur berikutnya (`project-architect-pro`) cukup mendesain modul JS + skema `localStorage`; fase database relasional dan pencil.dev **N/A** (tidak ada DB server, UI sederhana tanpa canvas desain yang diminta).

---

## Catatan Orchestrator

- Current Phase: **Phase 1 — Discovery**
- Current Skill: **`ai-product-owner`**
- Companion Checklist: none
- MCP Tools: none
- Next Skill: **`prd-architect-pro`**
- Gate: Discovery **PASS** (workflow, role, permission, data, risiko, asumsi terdokumentasi)
- STOP setelah discovery — belum arsitektur, belum coding.
