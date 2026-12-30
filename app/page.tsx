import type { Metadata } from "next";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { LandingNav } from "@/components/landing/LandingNav";
import { Merek } from "@/components/Merek";
import { VerifyForm } from "@/components/landing/VerifyForm";
import { QrSymbol } from "@/components/ilustrasi";
import "./landing.css";

export const metadata: Metadata = {
  title: { absolute: "e-Notulen AILO | Notulensi Rapat Tinjauan Manajemen Digital" },
  description:
    "e-Notulen AILO: kelola Rapat Tinjauan Manajemen dari presensi QR, pencatatan notulensi, risalah PDF, hingga pemantauan tindak lanjut dan jejak audit.",
};

export default async function Home() {
  const u = await getUser();
  const masuk = u ? { href: "/dashboard", label: "Ke dashboard" } : { href: "/login", label: "Masuk" };
  const tahun = new Date().getFullYear();
  return (
    <div className="lp-root" id="top">
      <a className="skip" href="#konten">Lewati ke konten</a>
      <LandingNav masuk={masuk} daftar={!u} />
<main id="konten">
<section className="hero dark">
  <div className="wrap">
    <div>
      <p className="eyebrow">Rapat Tinjauan Manajemen (RTM)</p>
      <h1>Catat rapat, sahkan risalah, dan kawal tindak lanjutnya.</h1>
      <p className="lead">Satu tempat untuk presensi QR, notulensi, risalah PDF, dan pemantauan tindak lanjut RTM di CoE AILO Telkom University.</p>
      <div className="cta"><Link className="btn btn-p" href={masuk.href}>{masuk.label}</Link>{!u && <Link className="btn btn-o" href="/register">Daftar akun staf</Link>}</div>
      <a className="check" href="#verifikasi"><svg className="ic" viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/></svg><span>Menerima risalah? <b>Cek keasliannya</b></span></a>
    </div>
    <div className="sheet" role="img" aria-label="Contoh tampilan rapat RTM Semester II 2026: 18 dari 20 peserta hadir, dengan satu keputusan beserta PIC dan targetnya.">
      <div className="sheet-h"><div><strong>RTM Semester II 2026</strong><span className="s">8 Des 2026, 09.00 di R. Rapat CoE</span></div><span className="tag t-live">Berlangsung</span></div>
      <div className="att"><div><span>Peserta hadir</span><b>18 dari 20</b></div><span className="meter"><i /></span></div>
      <div className="dec"><small>Materi 5: Pencapaian sasaran mutu</small><p>Pemutakhiran dokumen SOP layanan</p><dl><div><dt>PIC</dt><dd>Kabag Layanan</dd></div><div><dt>Target</dt><dd>15 Jan 2027</dd></div></dl></div>
    </div>
  </div>
</section>

<section id="alur">
  <QrSymbol />
  <div className="wrap">
    <h2>Empat langkah, dari jadwal sampai tindak lanjut</h2>
    <ol className="steps">
      <li><div className="stage"><svg viewBox="0 0 126 144" aria-hidden="true"><rect y="8" width="126" height="136" rx="12" fill="#fff"/><path d="M0 20a12 12 0 0 1 12-12h102a12 12 0 0 1 12 12v18H0z" fill="#ffc08f"/><rect x="30" width="6" height="18" rx="3" fill="#1e1206"/><rect x="90" width="6" height="18" rx="3" fill="#1e1206"/><text x="63" y="29" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1e1206">Des 2026</text><rect x="16" y="52" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="36" y="52" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="56" y="52" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="76" y="52" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="96" y="52" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="16" y="72" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="36" y="72" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="56" y="72" width="14" height="14" rx="4" fill="#f37121"/><rect x="76" y="72" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="96" y="72" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="16" y="92" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="36" y="92" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="56" y="92" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="76" y="92" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="96" y="92" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="16" y="112" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="36" y="112" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="56" y="112" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="76" y="112" width="14" height="14" rx="4" fill="#f1eee8"/><rect x="96" y="112" width="14" height="14" rx="4" fill="#f1eee8"/><path d="M59 79l3 3 5-6" stroke="#1e1206" strokeWidth="2" fill="none" strokeLinecap="round"/></svg></div><div className="st"><h3>Jadwalkan RTM</h3><p>Unit, waktu, tempat atau tautan Zoom, notulis, dan peserta dalam satu formulir.</p></div></li>
      <li><div className="stage"><svg viewBox="0 0 92 144" aria-hidden="true"><rect width="92" height="144" rx="16" fill="#12181b"/><rect x="5" y="5" width="82" height="134" rx="12" fill="#fff"/><rect x="34" y="10" width="24" height="5" rx="2.500" fill="#12181b"/><use href="#qr" x="19" y="30" width="54" height="54"/><path d="M13 36V24h12M67 24h12v12M79 78v12H67M25 90H13V78" fill="none" stroke="#f37121" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><rect x="14" y="104" width="64" height="24" rx="8" fill="#d9efe2"/><path d="M22 116l3.500 3.500 6-7" stroke="#12573a" strokeWidth="2.200" fill="none" strokeLinecap="round" strokeLinejoin="round"/><text x="37" y="120" fontSize="11" fontWeight="700" fill="#12573a">Hadir</text></svg></div><div className="st"><h3>Presensi lewat QR</h3><p>Peserta check-in dari ponsel tanpa akun, lengkap dengan paraf digital.</p></div></li>
      <li><div className="stage"><svg viewBox="0 0 146 144" aria-hidden="true"><rect y="4" width="124" height="136" rx="12" fill="#fff"/><text x="14" y="28" fontSize="12" fontWeight="700" fill="#12181b">Materi 5</text><rect x="14" y="40" width="94" height="5" rx="2.5" fill="#dfdad1"/><rect x="14" y="51" width="82" height="5" rx="2.5" fill="#dfdad1"/><rect x="14" y="62" width="58" height="5" rx="2.5" fill="#dfdad1"/><rect x="10" y="78" width="104" height="50" rx="9" fill="#fdeedd"/><text x="19" y="95" fontSize="11" fontWeight="700" fill="#8f3907">Keputusan</text><rect x="19" y="103" width="78" height="5" rx="2.5" fill="#ffc08f"/><rect x="19" y="114" width="46" height="5" rx="2.5" fill="#ffc08f"/><g transform="translate(86 123) rotate(-45)"><path d="M0 0l11-7h52a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H11z" fill="#f37121"/><path d="M0 0l11-7v14z" fill="#fff"/><path d="M0 0l4.500-2.800v5.600z" fill="#12181b"/></g></svg></div><div className="st"><h3>Catat notulensi</h3><p>Notulis mencatat pembahasan, keputusan, PIC, dan target.</p></div></li>
      <li><div className="stage"><svg viewBox="0 0 134 144" aria-hidden="true"><rect width="108" height="144" rx="12" fill="#fff"/><text x="14" y="26" fontSize="12" fontWeight="700" fill="#12181b">Risalah</text><rect x="14" y="38" width="80" height="5" rx="2.5" fill="#dfdad1"/><rect x="14" y="49" width="70" height="5" rx="2.5" fill="#dfdad1"/><rect x="14" y="60" width="80" height="5" rx="2.5" fill="#dfdad1"/><rect x="14" y="71" width="44" height="5" rx="2.5" fill="#dfdad1"/><path d="M18 112c4-14 10-16 9-6s-6 12-2 8 8-14 11-10-3 10 2 7 7-8 10-5 5 4 14-1" fill="none" stroke="#006680" strokeWidth="2.400" strokeLinecap="round"/><path d="M14 124h54" stroke="#dfdad1" strokeWidth="2"/><circle cx="104" cy="104" r="28" fill="#f37121" stroke="#fff" strokeWidth="4"/><path d="M92 105l8 8 16-18" fill="none" stroke="#1e1206" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/></svg></div><div className="st"><h3>Sahkan dan pantau</h3><p>Risalah ditandatangani, lalu tindak lanjut dikawal hingga selesai.</p></div></li>
    </ol>
  </div>
</section>

<section id="fitur" className="sand">
  <div className="wrap">
    <h2>Rapat selesai, berkasnya ikut selesai</h2>
    <ul className="bento">
      <li className="b-pdf"><h3>Risalah PDF otomatis</h3><p>Notulensi, daftar hadir, foto, dan hasil survei langsung tersusun dalam risalah berkop, siap disahkan.</p><svg viewBox="0 0 320 262" role="img" aria-label="Contoh risalah berkop dengan daftar hadir, tanda tangan, dan QR verifikasi">
<g transform="rotate(4 160 260)"><rect x="24" y="14" width="272" height="280" rx="10" fill="#fff" opacity=".22"/></g>
<path d="M12 262V22a10 10 0 0 1 10-10h276a10 10 0 0 1 10 10v240z" fill="#fff"/>
<rect x="30" y="28" width="24" height="24" rx="6" fill="#00495a"/><path d="M36 46V34h6v12h6V34" fill="none" stroke="#fff" strokeWidth="2.500"/>
<text x="64" y="39" fontSize="12" fontWeight="700" fill="#12181b">Risalah Rapat Tinjauan Manajemen</text><text x="64" y="53" fontSize="11" fill="#5b6469">RTM Semester II 2026</text>
<path d="M30 64h260" stroke="#f37121" strokeWidth="2.500"/>
<rect x="30" y="78" width="246" height="5" rx="2.5" fill="#dfdad1"/><rect x="30" y="90" width="260" height="5" rx="2.5" fill="#dfdad1"/><rect x="30" y="102" width="232" height="5" rx="2.5" fill="#dfdad1"/><rect x="30" y="114" width="150" height="5" rx="2.5" fill="#dfdad1"/>
<rect x="24" y="132" width="272" height="88" rx="9" fill="#fbf9f6"/><text x="32" y="150" fontSize="11" fontWeight="700" fill="#12181b">Daftar hadir</text><circle cx="38" cy="168" r="6" fill="#006680"/><rect x="52" y="165.5" width="110" height="5" rx="2.5" fill="#dfdad1"/><path d="M266 168l3.500 3.500 6-7" stroke="#12573a" strokeWidth="2.200" fill="none" strokeLinecap="round" strokeLinejoin="round"/><circle cx="38" cy="187" r="6" fill="#f37121"/><rect x="52" y="184.5" width="92" height="5" rx="2.5" fill="#dfdad1"/><path d="M266 187l3.500 3.500 6-7" stroke="#12573a" strokeWidth="2.200" fill="none" strokeLinecap="round" strokeLinejoin="round"/><circle cx="38" cy="206" r="6" fill="#00495a"/><rect x="52" y="203.5" width="124" height="5" rx="2.5" fill="#dfdad1"/><path d="M266 206l3.500 3.500 6-7" stroke="#12573a" strokeWidth="2.200" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
<path d="M38 252c4-14 10-16 9-6s-6 12-2 8 8-14 11-10-3 10 2 7 7-8 10-5 5 4 14-1" fill="none" stroke="#006680" strokeWidth="2.400" strokeLinecap="round"/><path d="M130 252c4-14 10-16 9-6s-6 12-2 8 8-14 11-10-3 10 2 7 7-8 10-5 5 4 14-1" fill="none" stroke="#006680" strokeWidth="2.400" strokeLinecap="round"/><use href="#qr" x="252" y="226" width="34" height="34"/>
</svg></li>
      <li className="b-mat"><h3>13 materi RTM, tidak ada yang terlewat</h3><p>Notulis mengikuti urutan materi, dari tindak lanjut rapat sebelumnya hingga rekomendasi peningkatan.</p><div className="mats" aria-hidden="true"><i className="d">1</i><i className="d">2</i><i className="d">3</i><i className="d">4</i><i className="n">5</i><i>6</i><i>7</i><i>8</i><i>9</i><i>10</i><i>11</i><i>12</i><i>13</i></div><div className="now" aria-hidden="true"><b>Materi 5: Pencapaian sasaran mutu</b><span>4 dari 13 selesai dibahas</span></div></li>
      <li className="b-doc"><svg className="viz" viewBox="0 0 150 104" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Contoh riwayat: disusun, disahkan sebagai versi 1, direvisi menjadi versi 2"><path d="M12 16v72" stroke="#dfdad1" strokeWidth="3"/><circle cx="12" cy="16" r="7" fill="#fff" stroke="#00495a" strokeWidth="3"/><circle cx="12" cy="52" r="7" fill="#fff" stroke="#00495a" strokeWidth="3"/><circle cx="12" cy="88" r="9" fill="#f37121"/><g fontSize="13" fill="#3b4947"><text x="32" y="21">Disusun notulis</text><text x="32" y="57">Versi 1 disahkan</text><text x="32" y="93" fontWeight="700" fill="#12181b">Versi 2 berlaku</text></g></svg><div><h3>Jejak audit</h3><p>Perubahan, revisi, dan pengesahan tercatat.</p></div></li>
      <li className="b-doc"><svg className="viz" viewBox="0 0 208 104" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Berkas risalah, daftar hadir, dan foto dalam satu paket unduhan"><g transform="translate(6 14) rotate(-9 30 80)"><path d="M0 8a8 8 0 0 1 8-8h34l18 18v54a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z" fill="#ffc08f"/><path d="M42 0v12a6 6 0 0 0 6 6h12z" fill="#fff" opacity=".45"/><text x="30" y="52" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1e1206">Hadir</text></g><g transform="translate(54 14) rotate(0 30 80)"><path d="M0 8a8 8 0 0 1 8-8h34l18 18v54a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z" fill="#00495a"/><path d="M42 0v12a6 6 0 0 0 6 6h12z" fill="#fff" opacity=".45"/><text x="30" y="52" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff">PDF</text></g><g transform="translate(102 14) rotate(9 30 80)"><path d="M0 8a8 8 0 0 1 8-8h34l18 18v54a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z" fill="#cfe3e4"/><path d="M42 0v12a6 6 0 0 0 6 6h12z" fill="#fff" opacity=".45"/><text x="30" y="52" textAnchor="middle" fontSize="15" fontWeight="700" fill="#00495a">Foto</text></g><circle cx="184" cy="66" r="20" fill="#f37121"/><path d="M184 56v17M177 67l7 7 7-7" fill="none" stroke="#1e1206" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg><div><h3>Paket bukti rapat</h3><p>Unduh semua berkas sekaligus untuk audit mutu.</p></div></li>
    </ul>
  </div>
</section>

<section id="tindak-lanjut">
  <div className="wrap">
    <h2>Keputusan rapat tidak berhenti di notulen</h2>
    <div className="carry" role="img" aria-label="Contoh: dari tiga butir tindak lanjut RTM Semester II 2026, satu selesai dan dua yang belum selesai terbawa otomatis ke Materi 1 RTM Semester I 2027.">
      <div className="meet">
        <div className="meet-h"><div><b>RTM Semester II 2026</b><span className="s">3 butir tindak lanjut</span></div><svg className="ring" viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" fill="none" stroke="#f1eee8" strokeWidth="7"/><circle cx="25" cy="25" r="20" fill="none" stroke="#12573a" strokeWidth="7" strokeLinecap="round" strokeDasharray="41.900 125.700" transform="rotate(-90 25 25)"/><text x="25" y="30" textAnchor="middle" fontSize="13" fontWeight="700" fill="#12181b">1/3</text></svg></div>
        <div className="item"><span className="dot ok"><svg className="ic" viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></span><div><b>Tindak lanjut temuan audit internal</b><span className="s">Koord. Mutu, bukti terlampir</span></div><span className="tag t-done">Selesai</span></div>
        <div className="item"><span className="dot go"><svg className="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg></span><div><b>Pemutakhiran dokumen SOP layanan</b><span className="s">Kabag Layanan, 15 Jan 2027</span></div><span className="tag t-live">Berjalan</span></div>
        <div className="item"><span className="dot "><svg className="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" strokeDasharray="3 4"/></svg></span><div><b>Penambahan SDM tim riset AI</b><span className="s">Kepala Unit, 28 Feb 2027</span></div><span className="tag t-new">Belum mulai</span></div>
      </div>
      <div className="link"><span><svg className="ic" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>2 butir terbawa</div>
      <div className="meet next">
        <div className="meet-h"><div><b>RTM Semester I 2027</b><span className="s">Rapat berikutnya</span></div></div>
        <div className="mat1">Materi 1: Tindak lanjut RTM sebelumnya</div>
        <div className="item"><span className="dot go"><svg className="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg></span><div><b>Pemutakhiran dokumen SOP layanan</b><span className="s">Kabag Layanan</span></div><span className="tag t-live">Terbawa</span></div>
        <div className="item"><span className="dot "><svg className="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" strokeDasharray="3 4"/></svg></span><div><b>Penambahan SDM tim riset AI</b><span className="s">Kepala Unit</span></div><span className="tag t-live">Terbawa</span></div>
        <div className="ghost"><i style={{ width: "46%" }} /><i style={{ width: "82%" }} /></div>
      </div>
    </div>
    <ul className="pts">
      <li><strong>PIC dan target jelas</strong>Setiap butir punya penanggung jawab dan tenggat waktu.</li>
      <li><strong>Progres dengan bukti</strong>PIC memperbarui status dan melampirkan bukti penyelesaian.</li>
      <li><strong>Terbawa otomatis</strong>Butir yang belum selesai muncul lagi di RTM berikutnya.</li>
    </ul>
  </div>
</section>

<section id="verifikasi" className="dark verify">
  <div className="wrap">
    <div className="two">
      <div><p className="eyebrow" style={{ marginTop: "0" }}>Cek risalah</p><h2>Pastikan risalah yang Anda terima asli</h2><p>Masukkan kode verifikasi di kaki halaman risalah untuk memastikan dokumen itu resmi dan versi terbaru. Tidak perlu akun.</p></div>
      <VerifyForm />
    </div>
    <div className="facts">
      <div><h3>Ditandatangani elektronik</h3>Pembuat dan penyetuju menandatangani lewat tautan pribadi.</div>
      <div><h3>Terkunci setelah sah</h3>Isi risalah yang sudah disahkan tidak bisa diubah.</div>
      <div><h3>Revisi jadi versi baru</h3>Penerima selalu tahu versi mana yang berlaku.</div>
    </div>
  </div>
</section>

<section className="sand end">
  <div className="wrap">
    <h2>{u ? `Selamat datang kembali, ${u.nama.split(" ")[0]}` : "Siap merapikan notulensi RTM?"}</h2>
    <p>{u ? "Lanjutkan rapat dan tindak lanjut Anda di dashboard." : "Belum punya akun? Daftar sebagai staf. Akun aktif setelah disetujui admin."}</p>
    <div className="cta"><Link className="btn btn-p" href={masuk.href}>{masuk.label}</Link>{!u && <Link className="btn btn-d" href="/register">Daftar akun staf</Link>}</div>
  </div>
</section>
</main>
<footer>
  <div className="wrap">
    <div className="fg">
      <div><div className="brand"><Merek /></div><p>e-Notulen, sistem notulensi Rapat Tinjauan Manajemen CoE AILO.</p></div>
      <nav aria-label="Footer"><h3>e-Notulen</h3><ul><li><a href="#alur">Alur Kerja</a></li><li><a href="#fitur">Fitur</a></li><li><a href="#tindak-lanjut">Tindak Lanjut</a></li><li><a href="#verifikasi">Cek Risalah</a></li></ul></nav>
      <div><h3>Bantuan</h3><ul><li><a href="mailto:ailo@telkomuniversity.ac.id">ailo@telkomuniversity.ac.id</a></li><li><a href="https://ailo.telkomuniversity.ac.id/">Situs CoE AILO</a></li></ul></div>
    </div>
    <p className="legal">© {tahun} AILO · Telkom University Center of Excellence</p>
  </div>
</footer>
    </div>
  );
}
