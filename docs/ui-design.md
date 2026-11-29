# UI Design Spec — YouTube Playlist Player

| Field | Value |
|---|---|
| Status | Final (visual-only spec; tidak mengubah fungsi/API/state) |
| Tool | `ui-designer-pro` — **pencil.dev tidak tersedia di sesi ini**, sehingga frame `.pen` tidak dibuat. Spesifikasi ini menjadi source of truth untuk implementasi CSS/HTML. |
| Source | `docs/prd.md` §17–18, `docs/architecture.md` Part A §3–4 |

> Catatan skill: fase ini **visual only**. Tidak ada perubahan pada workflow, validasi, API, state, atau data structure.

---

## 1. Page Map

Aplikasi **single-page**, satu halaman `index.html`, tiga panel + header:

```
┌──────────────────────────────────────────────────────────────┐
│ Header: logo judul | [Export JSON] [Import JSON]            │
├──────────────┬───────────────────────────────────────────────┤
│ Sidebar      │ Main                                          │
│ Playlist     │  ┌─────────────────────────────────────────┐  │
│              │  │ Player 16:9 + now-playing title         │  │
│ [+ Playlist] │  ├─────────────────────────────────────────┤  │
│ ● Playlist A │  │ Kontrol: ▶ ⏮ ⏭ 🔀 🔁                    │  │
│   Playlist B │  ├─────────────────────────────────────────┤  │
│   ...        │  │ [paste URL] [Tambah] [Cari]              │  │
│              │  │ Daftar video (scroll)                    │  │
│              │  │  ▣ thumb | judul | ▲ ▼ ✕                 │  │
│              │  └─────────────────────────────────────────┘  │
└──────────────┴───────────────────────────────────────────────┘
│ Toast region (aria-live=polite, kanan bawah)                 │
└──────────────────────────────────────────────────────────────┘
```

---

## 2. Navigation Map

Tidak ada route/href. Navigasi = ganti `activePlaylistId` lewat klik item sidebar. Semua kontrol tetap di halaman yang sama.

| Aksi | Target | Perubahan visual |
|---|---|---|
| Klik playlist | `activePlaylistId` | Highlight sidebar, judul panel berubah, daftar video render ulang |
| Klik video | `videoId` aktif | Highlight baris, player `loadVideoById` |
| Klik + Playlist | Form inline di sidebar | Input nama muncul |

---

## 3. Design Tokens (CSS custom properties)

```css
:root {
  --bg: #0b0f14;
  --surface: #141a22;
  --surface-2: #1c2530;
  --surface-3: #24303e;
  --border: #2b3745;
  --text: #e7edf5;        /* kontras ~15:1 di --bg */
  --muted: #9aa9bc;       /* kontras ~7:1 di --bg */
  --accent: #7c9cff;
  --accent-strong: #5b7cfa;
  --accent-ink: #0b0f14;
  --danger: #ff6b6b;
  --success: #4ade80;
  --warning: #fbbf24;
  --radius: 10px;
  --radius-sm: 6px;
  --space-1: 4px;  --space-2: 8px;  --space-3: 12px;
  --space-4: 16px; --space-5: 24px; --space-6: 32px;
  --focus: 0 0 0 3px rgba(124,156,255,.45);
  --shadow: 0 8px 24px rgba(0,0,0,.35);
  --font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
```

Font: system stack (tanpa web font → 0 request ekstra, cepat di GitHub Pages). Dark theme dipilih karena player video lebih nyaman di latar gelap.

---

## 4. Component Plan

| Komponen | Elemen | State visual |
|---|---|---|
| `Topbar` | header, judul "Playlist YouTube", tombol Export/Import | default, hover, focus |
| `PlaylistPanel` | sidebar `nav`, tombol `+ Playlist`, item playlist | active (accent bar), hover, empty |
| `InlineNewPlaylist` | input + Simpan/Batal | error nama kosong |
| `PlayerPanel` | `.player-shell` 16:9, `#player`, `.now-playing` | loading skeleton, error embed, kosong |
| `ControlsBar` | tombol ▶/⏸, ⏮, ⏭, 🔀, 🔁 + indikator "3 / 12" | active toggle, disabled di batas |
| `AddVideoForm` | textarea, tombol Tambah, hint format | error per-baris, loading metadata |
| `SearchBox` | input cari | empty result |
| `VideoRow` | thumbnail, judul, badge metadata, ▲ ▼ ✕ | active, fallback, skeleton, hover |
| `Toast` | `aria-live="polite"` | info/success/error, auto-hide 4 s |
| `ConfirmDialog` | `<dialog>` native | konfirmasi hapus |

Semua tombol interaktif minimal **44×44 px** di mobile, `focus-visible` memakai `--focus`.

---

## 5. Layout & Responsive

| Breakpoint | Layout |
|---|---|
| ≥ 1100 px | Grid 3 kolom: sidebar 260 px · main 1fr · daftar 360 px; player di kolom tengah |
| 700–1099 px | Grid 2 kolom: sidebar 200 px · main 1fr; daftar video di bawah player |
| < 700 px | Single column: playlist jadi dropdown `<select>`; player 16:9 penuh lebar; control wrap 2 baris; daftar stack |

Mobile-first: tulis aturan dasar untuk single column, lalu `min-width` media query untuk tablet/desktop. Tidak boleh ada horizontal scroll pada 360–1440 px (NFR-008 / AC-023).

---

## 6. States

| State | Message | Visual |
|---|---|---|
| Loading metadata | "Mengambil judul…" | Skeleton abu di baris video |
| Empty playlist list | "Belum ada playlist" + CTA "+ Buat playlist pertama" | Ilustrasi sederhana (emoji/SVG inline), teks `--muted` |
| Empty video list | "Playlist masih kosong" + petunjuk paste URL | Card dashed border |
| No search result | "Tidak ada video cocok" | Teks `--muted`, tombol "Hapus filter" |
| URL invalid | "Baris ke-2: URL bukan video YouTube" | Teks `--danger`, baris tidak ditambah |
| Embed disabled (100/101/150) | "Video ini tidak bisa diputar di sini" + tombol "Buka di YouTube" | Error card di player |
| Referer error (153) | "Buka lewat GitHub Pages atau server lokal" | Error card + panduan |
| Storage penuh | "Penyimpanan penuh — ekspor JSON sekarang" | Warning banner + tombol Export |
| Import gagal | "Format JSON tidak dikenali" | Toast error, state lama utuh |

Pesan ramah, tanpa stack trace (sesuai PRD §20 & skill error-state rule).

---

## 7. Accessibility

- Setiap input punya `<label>`; placeholder bukan pengganti label.
- `aria-live="polite"` untuk toast & status "memutar video ke-…".
- `aria-pressed` untuk toggle shuffle/repeat.
- `aria-current="true"` pada playlist/video aktif.
- Kontras ≥ 4.5:1 (token di atas sudah memenuhi).
- Keyboard: Tab/Enter untuk semua aksi; `Escape` menutup dialog.
- Urutan DOM mengikuti urutan visual (sidebar → player → daftar).

---

## 8. Design Change Report

| Aspek | Nilai |
|---|---|
| Visual changes | Dark theme, tokens, 3-panel layout, skeleton/empty/error state, focus ring, responsive 3 breakpoint |
| Components affected | Topbar, PlaylistPanel, PlayerPanel, ControlsBar, AddVideoForm, VideoRow, Toast, ConfirmDialog |
| Files affected | `index.html`, `styles/base.css`, `styles/layout.css`, `styles/components.css` |
| Functionality changed | **NONE** |
| Business logic changed | **NONE** |
| API changed | **NONE** |
| Database changed | **NONE** |
| Routing changed | **NONE** |
| Authentication changed | **NONE** |

**Gate UI: PASS** (dengan catatan pencil.dev tidak tersedia → spesifikasi tertulis dipakai sebagai source of truth).
