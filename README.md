# YouTube Playlist Player

Web app statis murni **HTML + CSS + JavaScript** untuk membuat dan memutar playlist video YouTube. Tanpa backend, tanpa API key, tanpa build step. Cocok di-hosting di **GitHub Pages**.

## Fitur

- Buat, ganti nama, hapus banyak playlist
- Tambah video dengan menempel URL YouTube (bisa banyak per baris)
- Mendukung `youtube.com/watch?v=`, `youtu.be/`, `/embed/`, `/shorts/`
- Deteksi duplikat `videoId` per playlist
- Judul & thumbnail diambil otomatis via YouTube oEmbed (tanpa API key), dengan fallback
- Putar otomatis video berikutnya; kontrol play/jeda, next/prev, shuffle, repeat (mati/semua/satu)
- Urut video dengan tombol ▲/▼
- Edit judul & catatan video; cari video
- Auto-save ke `localStorage` + export/import JSON
- Responsive desktop/tablet/mobile, dark theme, aksesibel

## Cara menjalankan

### Development lokal

```bash
cd youtube-playlist-player
python3 -m http.server 8080
```

Buka `http://localhost:8080`.

> Membuka `index.html` lewat `file://` masih bisa untuk mengelola playlist, tetapi YouTube dapat menolak embed dengan **error 153** karena header `Referer` tidak dikirim. Gunakan server lokal atau GitHub Pages untuk pemutaran.

### Deploy ke GitHub Pages

1. Push folder ini ke repository GitHub (mis. `youtube-playlist-player`).
2. Buka **Settings → Pages → Build and deployment**.
3. Source: **Deploy from a branch** → pilih `main` dan `/ (root)` → Save.
4. Buka `https://<username>.github.io/<repo-name>/`.

Pastikan URL aset di `index.html` **relatif** (`./styles/...`, `./js/...`) — sudah seperti itu. File `.nojekyll` disertakan agar GitHub Pages tidak memproses file dengan awalan khusus.

## Struktur

```
youtube-playlist-player/
├── index.html
├── .nojekyll
├── styles/
│   ├── base.css          # design tokens & reset
│   ├── layout.css        # grid 3 breakpoint
│   └── components.css    # tombol, row, toast, dialog, state
├── js/
│   ├── store.js          # AppState, validasi, localStorage, import/export, event bus
│   ├── youtube-url.js    # parse & normalisasi URL → videoId
│   ├── playlists.js      # CRUD playlist/video, dedup, urutan
│   ├── metadata.js       # adapter oEmbed + cache + fallback
│   ├── player.js         # adapter IFrame API + state machine playback
│   ├── ui.js             # render DOM & event binding (visual only)
│   └── main.js           # composition root
└── docs/
    ├── discovery.md
    ├── prd.md
    ├── architecture.md
    └── ui-design.md
```

## Arsitektur ringkas

- Satu sumber kebenaran: `YTPP.store` (`AppState` di localStorage dengan kunci `ytpp.state.v1`).
- Semua mutasi lewat `playlists` → `store.commit()` → debounce simpan 300 ms.
- `ui.js` tidak pernah menulis state/localStorage; `player.js` tidak pernah mengubah playlist.
- Modul dimuat sebagai **classic script** berurutan (IIFE namespace `YTPP`), bukan ES module, agar tidak terkenal CORS `file://`.
- Pemutar dibuat sekali; pindah video memakai `loadVideoById` (dokumentasi IFrame API diverifikasi via context7).

## Keputusan penting

Lihat `docs/architecture.md` ADR-001…ADR-009. Ringkasnya: vanilla stack sesuai permintaan, `localStorage` sebagai "database", oEmbed tanpa API key, host embed `youtube-nocookie.com`, GitHub Pages sebagai produksi.

## Storage & privasi

- Data tersimpan di origin GitHub Pages (`<username>.github.io`). Kunci diawali `ytpp.*` agar tidak tabrakan dengan project site lain di akun yang sama.
- Tidak ada akun, telemetri, cookie, atau API key.
- Untuk berpindah perangkat: **Unduh JSON** → pindah file → **Muat JSON**.

## Pengujian manual (smoke test)

1. Buat playlist; refresh halaman → playlist tetap ada.
2. Tempel 3 URL valid + 1 URL invalid → 3 video masuk, 1 error ditampilkan.
3. Tempel ulang salah satu URL → duplikat dilewati.
4. Putar video → klik link video lain → pindah; tunggu selesai → auto-next.
5. Aktifkan shuffle & repeat → indikator berubah, tetap setelah refresh.
6. Export JSON → hapus semua data → import file → data kembali.
7. Uji lebar 360 px, 768 px, 1440 px → tidak ada scroll horizontal.

## Limitasi

- Metadata tidak tersedia untuk video private/terhapus (fallback: `videoId`).
- Video yang melarang embed (error 101/150) tidak bisa diputar di app; tersedia tombol "Buka di YouTube".
- Tidak ada import dari URL playlist YouTube (fitur future).
- `localStorage` ~5 MB; gunakan export JSON secara berkala.
