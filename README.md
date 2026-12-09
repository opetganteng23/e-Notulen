# e-Notulen AILO

Satu Rapat Tinjauan Manajemen = satu paket bukti: notulensi, daftar hadir lewat QR, survey kepuasan, foto, PDF bernomor dokumen, dan tanda tangan elektronik sampai status **Closed**.

Stack: Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Neon (PostgreSQL) · pdf-lib + Chromium (puppeteer-core / @sparticuz/chromium) · @signpdf (PAdES) · Vercel Blob.

## Menjalankan di komputer sendiri

Prasyarat: Node.js 20+, database Neon (gratis di neon.com) atau tanpa apa-apa untuk uji lokal (otomatis memakai PGlite di `.data/pglite`), serta Google Chrome.

```bash
npm install
copy .env.example .env.local        # Windows  (macOS/Linux: cp .env.example .env.local)
# isi DATABASE_URL (opsional untuk lokal), AUTH_SECRET, APP_URL, CHROME_PATH
npm run cert -- "passphrase-anda"   # salin dua baris SIGNING_* yang dicetak ke .env.local
npm run seed                        # unit AILO + akun contoh; tambah "-- --contoh" untuk 1 rapat contoh
npm run dev                         # buka http://localhost:3000
```

Akun contoh (kata sandi `Password123!`, ganti lewat `SEED_PASSWORD`):

| Peran | Email |
| --- | --- |
| Admin unit | admin@ailo.test |
| Notulis + PIC | indra@ailo.test |
| Penyetuju (Direktur) | agus@ailo.test |
| PIC | fadhilah@ailo.test |
| Auditor SPM | auditor@ailo.test |

Agar HP peserta bisa memindai QR saat uji lokal, set `APP_URL` ke alamat IP laptop (mis. `http://192.168.1.10:3000`) lalu jalankan `npm run dev -- -H 0.0.0.0`.

## Deploy ke Vercel

1. Push repo ke GitHub lalu *Import Project* di Vercel.
2. Buat project Neon di region **Singapore (ap-southeast-1)**, lalu salin connection string **Pooled** (host berakhiran `-pooler`) sebagai `DATABASE_URL`. Tabel dibuat otomatis saat aplikasi pertama kali berjalan.
3. (Opsional) Di Vercel → Storage, buat **Blob store** dan hubungkan ke project (mengisi `BLOB_READ_WRITE_TOKEN`). Tanpa ini, file disimpan di Neon.
4. Isi env: `DATABASE_URL`, `AUTH_SECRET`, `APP_URL` (domain Vercel), `SIGNING_P12_BASE64`, `SIGNING_P12_PASSPHRASE`, SMTP bila ingin email, dan `CRON_SECRET` (string acak) untuk pengingat email tindak lanjut harian (Vercel Cron 08.00 WIB). **Jangan** isi `CHROME_PATH`.
5. Deploy, lalu jalankan seed sekali dari laptop dengan `DATABASE_URL` produksi: `npm run seed`.

`vercel.json` mengatur region fungsi ke `sin1` (Singapura). Pembuatan PDF memakai Chromium; jika build melebihi batas ukuran fungsi 250 MB, aktifkan *large functions* (env `VERCEL_SUPPORT_LARGE_FUNCTIONS=1`) atau ganti ke `@sparticuz/chromium-min`.

## Alur

```
Draft ──(buka ruang / jendela QR terbuka)──▶ Berlangsung ──(ajukan review)──▶ Review
  ▲                                              ▲    │                          │
  │                                   kembalikan └────┘◀─────────────────────────┤
  │                                                                     setujui  ▼
  └──── buka revisi (versi +1) ◀──── Closed ◀──(semua TTD / verifikasi upload)── Menunggu TTD
```

* **Setujui** mengunci isi, membuat snapshot, nomor dokumen `RTM-AILO/2026/001`, PDF draft + hash SHA-256, lalu mengirim link TTD ke notulis dan penyetuju.
* Setelah keduanya menandatangani (wajib login), sistem menempel QR TTD di kotak masing-masing, menandatangani PAdES dengan `.p12` organisasi, dan rapat **Closed otomatis**.
* Jalur alternatif: unggah PDF hasil TTD basah → admin verifikasi → Closed.
* `/verify/<kode>` (QR di footer setiap halaman): halaman publik terbatas + cek hash file di browser.

## Struktur

```
app/(app)/        halaman ber-login: dashboard, rapat/*, tindak-lanjut, audit, admin/pengguna
app/h/[token]     form presensi + survey (publik, mobile-first)
app/sign/[token]  halaman tanda tangan (link email, wajib login)
app/verify/[kode] verifikasi publik
app/qr/[id]       QR layar penuh untuk proyektor
app/api/          route handlers JSON
lib/status.ts     satu-satunya tempat status rapat berubah
lib/finalisasi.ts snapshot, nomor dokumen, PDF draft, undangan TTD
lib/pdf/*         template HTML, render Chromium, penanda kotak TTD, footer + QR
lib/sign/*        port dari AILO E-Sign: stempel QR + PAdES (.p12 dari env)
models/index.ts   model dokumen di Postgres (lib/odm.ts = lapisan query, lib/pg.ts = driver Neon/PGlite)
```

## Pengujian

```bash
npm run lint && npm run typecheck && npm test   # unit test logika presensi/survey
npm run build && npm start                       # lalu, di terminal lain:
npx tsx --env-file=.env.local scripts/uji-e2e.ts # alur lengkap: presensi → survey → review → setujui → TTD → Closed → ZIP → revisi
npx tsx scripts/uji-beban.ts http://localhost:3000 200   # uji beban 200 check-in serentak (jalankan pada `npm run build && npm start`)
npm run uji:pdf                                  # render PDF contoh ke /tmp (butuh CHROME_PATH)
```

Keputusan desain dan hal yang belum dikerjakan ada di [CHANGELOG.md](CHANGELOG.md).
