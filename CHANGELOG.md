# Changelog

## 0.1.0 — 7 Desember 2026

Tahap 0, 1a, dan 1b dari rencana teknis selesai, plus sebagian Tahap 2.

### Selesai
- Login (email + kata sandi, sesi JWT httpOnly 12 jam), peran admin/notulis/penyetuju/pic/auditor, kelola pengguna.
- Dashboard RTM dengan hitungan per status, kelengkapan bukti, tindak lanjut jatuh tempo.
- Buat/ubah rapat (FR-A1–A4): 13 materi RTM, notulis, penyetuju, undangan, opsi TTD peserta & survey.
- QR presensi (FR-B1–B9): token 12 karakter, jendela otomatis ±30 menit, buka/tutup/ganti QR, layar penuh, hitung live, input manual, koreksi/hapus admin dengan alasan.
- Form presensi HP + tanda tangan jari + survey 5 bintang (FR-I1–I6).
- Editor notulensi 9 kolom (FR-C1–C7): autosave 2 detik, cadangan draft di perangkat, mode ringkas, tarik poin belum selesai dari RTM sebelumnya.
- Foto & materi (FR-D1–D4): kompres di browser, caption, urutan (drag di desktop, panah di HP), PDF materi digabung.
- Review, kembalikan dengan catatan, setujui, PDF bernomor + QR verifikasi + hash (FR-E1–E5).
- TTD elektronik via link (port AILO E-Sign), Closed otomatis, tolak = buka revisi, proses ulang bila PDF final gagal.
- Upload TTD basah + verifikasi admin (FR-F1, F3, F4).
- Buka revisi oleh admin (versi naik, versi lama "digantikan").
- Halaman verifikasi publik + cek hash di browser (FR-H5).
- Paket audit: filter periode/SOTK, unduh PDF, ZIP + indeks.csv, rekap tindak lanjut (FR-H2–H4).
- Tindak lanjut lintas rapat + pembaruan status oleh PIC/notulis/admin (FR-G1, G2 sebagian).
- Responsif: diuji pada lebar 360, 768, 1024, 1440 px tanpa scroll horizontal halaman.

### Keputusan default (pertanyaan terbuka di rencana teknis)
- TTD logika E-Sign dipindah ke dalam aplikasi; upload TTD basah tetap ada.
- Closed otomatis setelah semua TTD elektronik; verifikasi admin hanya untuk upload TTD basah.
- Urutan TTD paralel.
- Check-in kedua dari HP yang sama diterima tetapi ditandai "perangkat sama".
- Survey tidak tertaut ke nama: respon tanpa `kehadiranId`, `_id` UUID, waktu dibulatkan ke jam, rekap tampil bila ≥ 3 responden.
- PDF 9 kolom A4 portrait, huruf 8 pt, klasifikasi dicetak sebagai nomor.
- Nomor dokumen `RTM-<KODE UNIT>/<tahun>/<urut 3 digit>`, reset per tahun.
- Sistem berdiri sendiri (belum modul AMES), login lokal (belum SSO), TTD peserta opsional per rapat, survey boleh dilewati.
- Penanda tangan wajib login; token di link email hanya pintasan dan dicocokkan dengan akun.
- Batas laju presensi per token (600/menit) dan per perangkat (5/menit), bukan per IP.
- File maks. 4 MB per unggahan (batas body Vercel 4,5 MB).

### Belum dikerjakan / catatan
- FR-F2 (membaca QR dari PDF hasil scan secara otomatis) belum; admin memeriksa nomor dokumen secara manual.
- Link PIC tanpa akun (`/pic/<token>`), unggah file bukti tindak lanjut, dan pengingat email (FR-G3) belum.
- Autocomplete NIP (FR-B5), template rapat (FR-A5), template survey per unit (FR-I8), rekap survey lintas rapat (FR-I7) belum.
- HEIC: dikonversi oleh browser (iPhone/Safari otomatis); browser lain yang tidak bisa membuka HEIC akan menampilkan pesan agar file diubah ke JPG.
- Logo kop: taruh file resmi di `public/kop/logo.png`; tanpa file itu kop memakai kotak teks pengganti.
- Batas laju disimpan di memori per instance (cukup untuk 1 rapat 200 peserta; bukan pengaman terhadap serangan terdistribusi).
- Sertifikat .p12 self-signed: Adobe menampilkan "validity unknown"; bukan TTD tersertifikasi PSrE.
