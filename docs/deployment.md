# Deployment — GitHub Pages

| Field | Value |
|---|---|
| Date | 2026-11-29 |
| Skill | `devops-deployment-pro` (checklist disesuaikan: target GitHub Pages, bukan Vercel/Supabase) |
| Target | `https://<username>.github.io/<repo-name>/` |
| Decision | **APPROVED** |

---

## 1. Infrastructure Overview

| Komponen | Keputusan |
|---|---|
| Source control | GitHub repository (branch `main`) |
| Hosting | GitHub Pages — Deploy from branch, `/ (root)` |
| Server/aplikasi | Tidak ada (static files) |
| Database/migrasi | Tidak ada (`localStorage` di browser user) |
| Environment variable | Tidak ada |
| Secret | Tidak ada |
| Build step | Tidak ada |
| Domain | Default `*.github.io`; custom domain opsional (belum dipakai) |

Semua aset dimuat dengan path relatif (`./styles/...`, `./js/...`) agar bekerja di sub-path `/<repo>/`. `.nojekyll` disertakan.

---

## 2. Environment Variables

**N/A.** Tidak ada `NEXT_PUBLIC_*`, tidak ada service key, tidak ada `.env`. Verifikasi: grep `api_key|secret|token|password|bearer` di `js/` → 0 match.

---

## 3. Deployment Guide

```bash
# 1. Inisialisasi repo (jika belum)
cd youtube-playlist-player
git init
git add .
git commit -m "Initial YouTube Playlist Player"

# 2. Push ke GitHub
git remote add origin https://github.com/<username>/<repo-name>.git
git branch -M main
git push -u origin main

# 3. GitHub UI
#    Settings → Pages → Build and deployment
#    Source: Deploy from a branch
#    Branch: main / (root) → Save

# 4. Verifikasi
#    Buka https://<username>.github.io/<repo-name>/
```

Pre-deploy lokal (wajib):

```bash
node --check js/*.js            # sintaks
node tests/smoke.js             # 30 assertion
python3 -m http.server 8099     # lalu curl 11 aset → 200
```

Status verifikasi saat review: `node --check` 8/8 OK · smoke test **30/30** · curl **11/11 HTTP 200**.

---

## 4. Monitoring Guide

| Kanal | Kegunaan | Status |
|---|---|---|
| GitHub repo Insights → Traffic | Jumlah pengunjung & bandwidth | Tersedia otomatis (hanya agregat, tidak realtime) |
| GitHub Actions / deploy log | Status publish Pages | Tersedia di tab Actions/Pages bila workflow dipakai |
| Browser console `[YTPP]` | Error lokal (save, oEmbed, player) | Diimplementasikan di `console.error/warn` |
| Toast UI | Error yang terlihat user | Diimplementasikan (`ui.toast`) |
| Application/audit monitoring | Tidak ada (privasi & scope personal) | Sesuai ADR-009 |

Tidak ada alerting otomatis; user melihat error langsung di UI.

---

## 5. Backup Guide

| Aspek | Nilai |
|---|---|
| Mekanisme | Tombol **Unduh JSON** → `ytpp-backup-YYYYMMDD.json` |
| Frequency | Manual, disarankan tiap selesai sesi besar |
| Retention | 3 file terakhir di perangkat user |
| Recovery | Tombol **Muat JSON** → pilih file → Ganti/Gabung |
| RPO | Sejak export terakhir |
| RTO | Hitungan detik |
| Uji pemulihan | QA TC-11 & TC-12 (ganti & gabung) lolos |

Catatan: data di browser bisa hilang bila user menghapus site data; backup JSON satu-satunya pemulihan.

---

## 6. Rollback Guide

| Langkah | Aksi |
|---|---|
| Trigger | Fitur baru merusak UI/state, atau laporan error setelah deploy |
| Rollback | `git revert <commit>` lalu `git push origin main` → GitHub Pages otomatis republish |
| Validasi | Buka URL produksi; jalankan smoke test manual README §Pengujian manual; cek konsol browser |
| Data | Tidak ada migrasi DB → rollback kode tidak mengubah `localStorage` user |
| Waktu | Biasanya < 2 menit tergantung Pages build |

---

## 7. Release Checklist

| Item | Status | Bukti |
|---|---|---|
| Requirements complete | ✓ | `docs/prd.md` 35 section, gate PASS |
| Tests pass | ✓ | `docs/qa-report.md` 30/30, 0 Critical/High |
| Security approved | ✓ | `docs/security-report.md`, APPROVED |
| Build passes | ✓ (N/A build step) | `node --check` 8/8 OK |
| Deployment config verified | ✓ | Path relatif & `.nojekyll` ada; 11/11 aset HTTP 200 |
| Monitoring configured | ✓ (scope) | GitHub Traffic + console/toast |
| Backups configured | ✓ | Export/import JSON teruji |
| Rollback defined | ✓ | `git revert` + republish |
| Secrets | ✓ | Tidak ada |
| Migrations | ✓ (N/A) | Tidak ada database |

---

## 8. Deployment Approval

**APPROVED untuk production di GitHub Pages.** Tidak ada blocker. Satu-satunya tindakan user setelah ini: push ke repo GitHub dan aktifkan Pages sesuai guide di atas, lalu lakukan smoke test manual di URL produksi (khususnya pemutaran YouTube yang tidak bisa diverifikasi di lingkungan agent).
