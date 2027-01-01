# Changelog

## 0.7.2 - Kartu survei dan kolom notulensi (1 Januari 2027)

- Presensi: kartu isian dan survei kini berada di bawah panel judul dengan jarak; sebelumnya bagian atasnya tertutup panel.
- Editor notulensi: kolom Pembahasan, Rencana tindakan, Luaran, dan Ringkasan lebih tinggi sejak awal, dan tetap memanjang mengikuti isi.

## 0.7.1 - Animasi dan footer AILO (30 Desember 2026)

- Animasi ringan di semua halaman (`app/gerak.css`): ilustrasi melayang, bagian beranda muncul saat digulir, isi halaman muncul berurutan, batang dan cincin kemajuan tumbuh, serta gerak pada tombol, menu, dialog, dan langkah presensi. Mati otomatis bila perangkat memilih "kurangi gerakan".
- Footer beranda mengikuti isi footer https://ailo.telkomuniversity.ac.id/ (`components/landing/KakiSitus.tsx`).

## 0.7.0 - Tampilan baru, Tahap 1 (30 Desember 2026)

Menerapkan `Mockup-eNotulen` ke halaman yang sudah ada. Tidak ada perubahan struktur data, hak akses, atau templat PDF risalah.

- Warna teal dan oranye AILO, huruf Poppins, menu samping dan menu bawah ponsel, tombol, kartu, dan label status baru di semua halaman.
- Label status di layar: Draf, Berlangsung, Ditinjau, Menunggu TTD, Selesai; poin: Belum mulai, Berjalan, Selesai. Nilai di database tetap.
- Ruang rapat: tahap di panel atas, kelengkapan dan QR di samping, poin notulensi dilipat satu per satu, hapus poin bisa diurungkan.
- Buat rapat: ringkasan ikut berubah saat diisi, pilihan cepat tanggal dan durasi, salin susunan RTM sebelumnya.
- Presensi: tiga langkah, survei satu pertanyaan per layar dengan wajah. Pindai: kamera baru diminta setelah ditekan.
- Pengguna: pendaftar bisa disetujui langsung dari daftar; saring menurut peran.
- Tindak lanjut dikelompokkan menurut tenggat; rekap survei dan paket audit memakai pilihan semester.
- Logo AILO dan Telkom University di semua halaman: putih di latar berwarna, berwarna di latar putih.
- Belum termasuk (Tahap 2 dan 3): captcha, lupa kata sandi, rangkuman AI, mode luring, pengingat WhatsApp dan email, tolak pendaftar, catatan penyetuju per poin.

## 0.6.0 - Perbaikan hasil QA 11 Desember 2026 (Penguji 1 dan 2)

Kritis
- BUG-P1-002 / BUG-P2-004 (Setujui selalu HTTP 500). Akar masalah: biner Chromium `@sparticuz/chromium/bin/*.br` dibaca lewat path runtime sehingga tidak ikut ke paket fungsi Vercel; peluncuran Chromium langsung gagal ("input directory ... does not exist"), cocok dengan galat cepat 150-500 ms. `next.config.ts` kini menyertakan folder `bin` untuk `/api/rapat/*/transisi` dan worker pdf.js (`pdf.worker.mjs`) untuk rute `/api/rapat/**` (dipakai mencari kotak TTD dan cek PDF unggahan). Sudah dicek di `.nft.json` hasil build.
- Ditemukan saat uji ulang: materi PDF yang punya halaman kosong membuat seluruh PDF risalah gagal ("Can't embed page with missing Contents", baru muncul saat simpan). Halaman kosong kini dilewati tetap sebagai halaman kosong, dan tiap materi diuji embed dulu; materi yang rusak dilewati tanpa menggagalkan PDF.
- Nomor dokumen tidak terbuang lagi: nomor yang diambil saat Setujui disimpan di rapat (`nomorCadangan`) dan dipakai ulang pada percobaan berikutnya; dua klik bersamaan mengembalikan counter. Akibatnya nomor mengikuti urutan rapat pertama kali disetujui, bukan urutan berhasil.
- Galat Setujui kini jelas: "PDF risalah gagal dibuat (tahap: ...). Status tetap Review dan nomor dokumen tidak terbuang", plus rincian singkat; galat lengkap tercatat di log server.

Tinggi
- BUG-P1-001 / BUG-P2-001: editor mengirim teks literal `$<Kontrol bagian="target" .../>` sebagai Target (salah ganti teks di 2e95106). Diperbaiki; server kini menolak target bukan tanggal dengan 400, bukan 500. Tidak ada salah ganti serupa di tempat lain.
- BUG-P1-010: edit bersamaan tidak lagi menimpa diam-diam. Setiap simpan membawa versi notulensi (`notulensiVersi`); bila akun lain sudah menyimpan, server menolak (409) dan mengirim isinya, lalu browser menggabungkan per poin dan per kolom (`lib/gabung-notulensi.ts`) dan menyimpan ulang. Bila kolom yang sama diubah dua akun, versi akun yang sedang mengetik dipakai dan muncul peringatan berisi poin/kolom yang bentrok.

Sedang
- BUG-P2-002 (QR-13): isi otomatis nama/jabatan/unit dari NIP di form presensi dipulihkan (`/api/h/<kode>/nip`): cocok persis, hanya saat presensi aktif, 10 kali/menit per perangkat, tanpa email. Catatan: fitur ini dihapus di 0.5.0; dikembalikan karena FR-B5 dan checklist QA memintanya.
- BUG-P1-007 (RES-02): mulai lebar 1280 px panel samping berdiri di kanan editor dan menempel saat digulir; "Langkah berikutnya" di urutan pertama, lalu QR presensi. Di 1366 px editor memakai tata letak kartu.

Rendah
- BUG-P1-003: label tab Hadir (n) dan Foto (n) ikut berubah setelah tambah/hapus tanpa muat ulang.
- BUG-P1-004: ukuran materi tampil dalam KB untuk file kecil (mis. 36 KB), MB dua desimal untuk yang besar.
- BUG-P1-005 (UI-02): Setujui dan Verifikasi memakai biru AILO; Kembalikan dengan catatan dan Tutup presensi memakai tombol sekunder; merah hanya untuk Tolak/Hapus/Buka revisi.
- BUG-P1-006: pesan Tarik poin tampil tepat di samping tombol.
- BUG-P2-003: file di atas 4 MB ditolak di browser dengan pesan "maks. 4 MB" sebelum diunggah; respons 413 juga diterjemahkan.
- BUG-P2-005: halaman 404 berbahasa Indonesia dengan tombol kembali ke dashboard/masuk dan ke beranda (juga untuk /rapat/<id> yang tidak ada).

Uji
- `tests/qa-11des.test.ts`: penggabungan tiga arah dan validasi target.
- `scripts/uji-e2e.ts` ditambah: target terisi, konflik versi, lookup NIP, materi PDF ikut ke PDF akhir, editor terkunci setelah setuju, tarik poin dari RTM final (BUG-P1-009). Lulus penuh di lokal (Chrome terpasang, PGlite). Skrip kini tidak gagal bila dijalankan menjelang tengah malam.
- Belum bisa dipastikan tanpa deploy: Chromium @sparticuz di Vercel (lokal memakai Chrome terpasang).

## 0.5.0 - Akses per rapat, presensi wajib login, tampilan baru

Keamanan dan skema akses
- Akses sekarang PER RAPAT, bukan per unit. Yang bisa membuka sebuah rapat: admin unit, notulis, penyetuju, pembuat rapat, PIC salah satu poin, dan peserta yang check-in dengan akunnya. Auditor (lintas unit) hanya untuk rapat final. Orang satu unit yang tidak terlibat tidak melihat apa pun (`lib/rapat.ts`: `bolehLihat`, `scopeRapat`).
- Peserta (banyak yang eksternal) TIDAK perlu login. Scan QR lalu isi identitas; setelah itu perangkatnya mendapat sesi baca (cookie httpOnly bertanda tangan, terikat satu rapat, berlaku sampai 30 hari setelah rapat) untuk membuka `/peserta/<id>`: notulensi hanya baca, tanpa data pribadi peserta lain, email PIC, atau TTD. Pencarian NIP publik dihapus. Sesi dipulihkan hanya dari perangkat yang sama dengan check-in awal. Survey tetap anonim.
- Peserta bisa mengirim masukan atau koreksi atas notulen (maks. 10 per peserta, rate limit). Masukan masuk antrean; notulis atau admin menerima atau menolak di `/rapat/<id>/masukan`. Hanya masukan yang diterima tampil ke peserta lain. Isi notulen tidak berubah otomatis.
- Pendaftaran mandiri tetap perlu persetujuan admin (akun hanya untuk staf). `DAFTAR_LANGSUNG_AKTIF=1` membuat akun langsung aktif tanpa peran.
- Peran auditor tidak bisa diberikan admin unit (`lib/hakakses.ts`); buat lewat skrip server. Notulis dan penyetuju harus satu unit dengan rapat.
- Link/QR presensi dan log hanya tampil untuk pengelola rapat. Halaman verifikasi publik tidak lagi menampilkan judul rapat dan dibatasi 30 permintaan per menit.
- `.gitignore` mencakup `*.p12`, `*.pfx`, dan `certs/`.

Tampilan
- Palet biru AILO, sudut tegas, ikon garis seragam, sidebar gelap dengan grup menu, navigasi bawah di HP, halaman Pindai QR dengan kamera, menu per peran. Tanpa tanda panah dan em dash di teks.

## 0.5.0 Rombak UI tahap lanjutan

- Ikon memakai lucide-react (satu set garis); warna utama biru AILO, merah hanya untuk bahaya; tidak ada tanda panah, em dash, atau sudut sangat membulat di tampilan.
- Halaman rapat: tab hanya Notulensi, Hadir, Foto, Dokumen. QR presensi, survey, log, ubah identitas, dan duplikat dipindah ke menu Kelola. Tab Dokumen menampilkan nomor, versi, status tanda tangan, dan tautan PDF.
- Editor notulensi di HP dan layar menengah: satu poin per layar dengan pager, kolom tambahan dilipat, tombol Simpan dan Tambah poin menempel di bawah. Tabel 9 kolom hanya di layar lebar (2xl).
- Stepper status tanpa scroll; tabel survey per rapat menjadi kartu di HP; target sentuh minimal 44 px; diperiksa otomatis tidak ada scroll horizontal di 13 halaman pada lebar 390 px.

## 0.4.0 — Database pindah ke Neon (PostgreSQL)

- Database diganti dari MongoDB (Mongoose) ke Neon/PostgreSQL. Env `MONGODB_URI` diganti `DATABASE_URL`. Tanpa `DATABASE_URL` di lokal, aplikasi memakai PGlite (`.data/pglite`).
- `lib/odm.ts`: lapisan dokumen ber-API mirip Mongoose di atas tabel JSONB, sehingga kode aplikasi tidak berubah. Update bersyarat (transisi status, tanda tangan, nomor dokumen) tetap atomik lewat penguncian baris. Indeks unik dan parsial dipertahankan; kode bentrok tetap 11000.
- Pembatas laju: indeks TTL Mongo diganti pembersihan baris kedaluwarsa secara berkala.
- Data lama di MongoDB tidak ikut dipindahkan; jalankan `npm run seed` pada database baru.
- Penyimpanan file: tanpa `BLOB_READ_WRITE_TOKEN`, foto/TTD/PDF disimpan di tabel `berkas` di Neon (key `pg:`); dengan token tetap memakai Vercel Blob. File lama tetap terbaca.
- Registrasi mandiri `/register`: akun baru nonaktif tanpa peran sampai admin menyetujui di menu Pengguna (badge "menunggu persetujuan"); admin dapat email pendaftar baru; dibatasi 5 pendaftaran/jam per IP. Login tampil mengikuti AILO E-Sign.
- Uji baru `tests/odm-postgres.test.ts` (Postgres nyata via PGlite).

## 0.3.0 — 9 Desember 2026

Menutup 8 butir "Sebagian" dari audit ulang System Requirement.

- NFR-4: PDF risalah (memuat NIP lengkap dan TTD peserta) hanya bisa dibuka/diunduh admin unit, notulis & penyetuju rapat itu, dan auditor. PIC mendapat penjelasan dan tetap memantau tugas di Tindak lanjut. Unduhan PDF dicatat di log.
- NFR-5: autosave notulensi mencatat ke log apa yang berubah (poin, kolom, tambah/hapus/urutan, ringkasan; bukan isinya). Duplikat persis dalam 5 menit tidak ditulis ulang. Perubahan caption dan urutan foto juga dicatat.
- NFR-2: pembatas laju presensi, cek NIP, dan login kini memakai penghitung bersama di MongoDB (koleksi `bataslajus`, TTL otomatis) sehingga berlaku di semua instance Vercel; cadangan di memori bila DB bermasalah. Skrip `scripts/uji-beban.ts` (200 check-in serentak). Hasil uji lokal (next start + MongoDB lokal): 200/200 berhasil dalam ±0,9 detik (p95 ±0,9 detik; dengan TTD ±1,0 detik), tidak ada entri ganda, batas 5/menit per perangkat berlaku lintas dua instance.
- FR-G3: PIC yang dipilih dari daftar hadir menerima email pengingat memakai email yang diisi saat presensi (atau email yang diketik notulis di editor).
- FR-B2: admin unit bisa mengatur jam buka/tutup QR presensi (maks. 24 jam sebelum/sesudah rapat), kembali ke bawaan, dan jam kustom dipertahankan bila identitas diubah tanpa mengubah jam rapat. Halaman presensi menyebut jam buka bila belum dibuka.
- FR-I5: batas minimal 3 responden dipertahankan; tampilan rapat, rekap survey, dan PDF kini menjelaskan alasannya dan berapa responden lagi yang dibutuhkan.
- Dashboard: filter Periode (bulan/semester/tahun ini, dua tahun sebelumnya), Status, dan Cari sesuai wireframe; kartu status dan tombol paket audit mengikuti periode.
- FR-D1: foto HEIC/HEIF dari Chrome/Edge/Firefox laptop dikonversi di browser dengan `heic-to` (libheif, dimuat hanya saat ada file HEIC) lalu dikompres menjadi JPEG.
- Perbaikan: stempel TTD gagal (posisi NaN) ketika posisi yang dikunci dibaca dari subdokumen Mongoose. Ditemukan saat uji e2e; `scripts/uji-e2e.ts` diperbarui untuk alur kunci posisi, cek akses PIC ke PDF, dan log perubahan.

## 0.2.0 — 9 Desember 2026

Menutup celah hasil audit terhadap System Requirement.

### Ditambahkan / diubah
- Kop PDF memakai logo Telkom University dari template kop surat resmi (`public/kop/logo.png`), logo di kanan atas, identitas unit di kiri.
- NFR-4: NIP/ID disamarkan, email dan gambar TTD peserta disembunyikan di daftar hadir untuk peran selain admin unit, notulis & penyetuju rapat, dan auditor. Endpoint gambar TTD ikut dibatasi.
- FR-G1: filter tindak lanjut per status, PIC, tenggat (lewat / ≤7 hari / ≤30 hari / tanpa target), dan "PIC saya" sekaligus; riwayat pembaruan per poin.
- FR-G2: PIC (juga notulis/admin) bisa mengunggah file bukti (PDF, gambar, DOCX/XLSX/PPTX, maks. 4 MB).
- FR-G3: pengingat email harian ke PIC (≤3 hari sebelum target, lalu tiap 7 hari setelah lewat) lewat Vercel Cron `/api/cron/pengingat`, butuh `CRON_SECRET` dan SMTP.
- FR-A5: tombol "Duplikat sebagai template" di ruang rapat (agenda, materi, peserta undangan/hadir, petugas, tempat, opsi).
- FR-B5: isi otomatis nama/jabatan/unit dari NIP peserta internal (cocok persis, hanya saat presensi aktif, dibatasi 10/menit per perangkat, tanpa email).
- FR-I7: menu "Rekap survey" lintas rapat per periode + ringkasan teks untuk Materi 6.
- FR-I8: menu "Pengaturan" untuk template 5 pertanyaan survey per unit (berlaku untuk rapat baru).
- FR-F2: PDF bertanda tangan yang diunggah dicek otomatis: QR verifikasi di footer dibaca (juga dari PDF hasil scan, termasuk scan terbalik; pakai `jsqr` + `sharp`), bila gagal dipakai teks footer. Hasil "cocok / versi lain / dokumen lain / tak terbaca" tampil saat admin memverifikasi.
- Alur TTD elektronik disamakan dengan AILO E-Sign: (1) seret kotak TTD di pratinjau PDF, atur ukuran (persegi) dan halaman, (2) kunci posisi (oleh penanda tangan sendiri, atau notulis/admin atas namanya), (3) baru bisa menandatangani, dan stempel QR (tanggal, QR, nama, jabatan) langsung dibubuhkan di kotak itu. PAdES dipasang sekali setelah semua TTD lengkap. Worker pdf.js disalin ke `public/pdfjs/` saat install/build.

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
- (0.2.0) Link PIC tanpa akun (`/pic/<token>`) belum. QR dari scan berformat JBIG2/CCITT (scanner hitam-putih tertentu) belum terbaca; admin tetap memeriksa manual.
- HEIC: dikonversi oleh browser (iPhone/Safari otomatis); browser lain yang tidak bisa membuka HEIC akan menampilkan pesan agar file diubah ke JPG.
- Batas laju disimpan di memori per instance (cukup untuk 1 rapat 200 peserta; bukan pengaman terhadap serangan terdistribusi).
- Sertifikat .p12 self-signed: Adobe menampilkan "validity unknown"; bukan TTD tersertifikasi PSrE.
