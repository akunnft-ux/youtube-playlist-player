# Security Review — YouTube Playlist Player

| Field | Value |
|---|---|
| Date | 2026-11-29 |
| Skill | `security-auditor-pro` (item source: `security-checklist`) |
| Method | Source trace + grep + QA execution results |
| Decision | **APPROVED — tidak ada Critical/High** |

---

## 1. Security Overview

Aplikasi statis single-user, tanpa server, tanpa database, tanpa akun. Permukaan serangan utama bukan jaringan/API privileged, melainkan: (1) data user yang dirender ke DOM, (2) file JSON yang diimpor, (3) URL/thumbnail eksternal, (4) `localStorage` bersama origin GitHub Pages.

Bukti grep:
- `innerHTML|outerHTML|insertAdjacentHTML|eval(|new Function` → **0 match di source** (`js/`, `index.html`, `styles/`); 6 match hanya di dokumentasi sebagai larangan.
- `api_key|secret|token|password|bearer` → **0 match di `js/`**.
- `textContent` dipakai di `ui.js:19,49,106,109,120,151,152,153,159,177,189,216`.
- Batas file import: `main.js:231` → `5 * 1024 * 1024`.

---

## 2. Findings

| ID | Area | Finding | Severity | Mitigasi / Status |
|---|---|---|---|---|
| SEC-001 | XSS | Nama playlist, judul, catatan, dan `videoId` berasal dari user/import | **Low (fully mitigated)** | `ui.js:el()` memakai `textContent`; tidak ada `innerHTML`. Diuji QA TC-16 |
| SEC-002 | File upload | Import JSON bisa berisi struktur/field asing | **Low (mitigated)** | `store.validateState()` + `schemaVersion` + batas 5 MB; field asing dibuang oleh normalizer. Diuji TC-13/TC-15 |
| SEC-003 | SSRF / hotlink | Thumbnail berasal dari response oEmbed eksternal | **Low (mitigated)** | `safeThumbnail()` hanya izinkan `https:` dan hostname `*.ytimg.com`; selainnya placeholder |
| SEC-004 | Data isolation | GitHub Pages project site berbagi origin `<user>.github.io` | **Informational** | Kunci diawali `ytpp.*` (`ytpp.state.v1`, `ytpp.meta.v1`) agar tidak tabrakan dengan project site lain |
| SEC-005 | Privacy | Thumbnail dimuat dari `ytimg.com`; player memakai `youtube-nocookie.com` | **Informational** | Sesuai ADR-006; tanpa telemetri/cookie buatan aplikasi |
| SEC-006 | Import integrity | Backup JSON tidak ditandatangani | **Informational** | File sepenuhnya dikendalikan user; bukan ancaman pada model single-user |
| SEC-007 | CSRF | Tidak ada cookie/session/server state-changing endpoint | **N/A** | Tidak ada request mutating ke server; oEmbed bersifat GET publik |
| SEC-008 | SQL injection | Tidak ada SQL/database server | **N/A** | Document store lokal |
| SEC-009 | Auth / session / role | Tidak ada login, token, atau role lain | **N/A** | ASM-001: single user; PRD §5 |
| SEC-010 | RLS / Supabase | Tidak ada Supabase/Postgres | **N/A** | ADR-002 |
| SEC-011 | Audit log | Tidak ada `audit_logs` | **N/A (by design)** | ADR-009; privasi & scope personal, disetujui di PRD §21 |
| SEC-012 | Rate limiting | oEmbed publik bisa diurai cepat saat paste 100 URL | **Low (mitigated)** | Cache per `videoId` + `inflight` dedup + throttle implicit 1 request/video; tanpa API key/kuota berbayar |
| SEC-013 | Secret management | Tidak ada environment variable atau API key | **Pass** | 0 kredensial di source/repo |
| SEC-014 | Dependency risk | Tidak ada npm/package dependency | **Pass** | 0 third-party library; hanya API browser & YouTube resmi |

---

## 3. Severity Matrix

| Severity | Count | Detail |
|---|---|---|
| Critical | 0 | — |
| High | 0 | — |
| Medium | 0 | — |
| Low | 4 | SEC-001, SEC-002, SEC-003, SEC-012 — semuanya sudah dimitigasi & teruji |
| Informational | 3 | SEC-004, SEC-005, SEC-006 |
| N/A | 5 | SEC-007…SEC-011 (tidak ada komponen terkait) |
| Pass | 2 | SEC-013, SEC-014 |

---

## 4. Risks

1. **Origin bersama di GitHub Pages** — Jika project site lain di akun yang sama menggunakan kunci `ytpp.*`, data bisa tertimpa. Mitigasi: prefix unik sudah dipakai; dokumentasi README menjelaskan.
2. **Export file tidak terenkripsi** — Berisi daftar video & catatan pribadi dalam JSON plaintext. Sesuai user request; user bertanggung jawab menyimpan file.
3. **Ketergantungan pada kebijakan embed YouTube** — Bukan kerentanan aplikasi, tetapi video bisa menolak embed (error 101/150/153); sudah ada pesan & tombol YouTube.

---

## 5. Recommendations

1. Pertahankan aturan **dilarang `innerHTML` untuk data user** sebagai gate permanen (tambahkan ke checklist sebelum rilis berikutnya).
2. Jangan tambahkan API key YouTube ke source — oEmbed sudah cukup untuk judul/thumbnail.
3. Jika someday ditambahkan fitur berbagi, jangan simpan data di origin bersama tanpa namespace baru.
4. Uji manual sekali lagi setelah deploy GitHub Pages: paste nama playlist berisi `<img src=x onerror=alert(1)>` → harus tampil sebagai teks.

---

## 6. Release Decision

**APPROVED.** Tidak ada Critical/High finding. Semua Low finding sudah dimitigasi di kode dan diverifikasi oleh QA (`docs/qa-report.md` TC-13/TC-15/TC-16). Lanjut ke `devops-deployment-pro`.

**Gate Security: PASS.**
