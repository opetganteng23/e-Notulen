import { KLASIFIKASI } from "@/lib/klasifikasi";
import type { Snapshot } from "@/lib/snapshot";
import { esc, nl2br } from "@/lib/pdf/teks";
import { fmtHariTanggal, fmtJam, fmtTanggal } from "@/lib/time";

export const MARKER = { penyetuju: "SIGPENYETUJUMARK", notulis: "SIGNOTULISMARK" } as const;

const tempatTeks = (t: Snapshot["tempat"]) =>
  t.jenis === "zoom" ? `Zoom Meeting${t.linkZoom ? "" : ""}` : t.jenis === "hybrid" ? `${t.ruang || "Ruang rapat"} + Zoom (hybrid)` : t.ruang || "-";

function fmtTarget(s: string | null) {
  if (!s) return "-";
  return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date(s));
}

export function htmlRisalah(s: Snapshot, aset: { fontRegular: string; fontBold: string; logo: string | null; ttdPeserta: Record<string, string>; foto: Record<string, string> }) {
  const css = `
  @font-face{font-family:Noto;src:url(data:font/woff2;base64,${aset.fontRegular}) format('woff2');font-weight:400}
  @font-face{font-family:Noto;src:url(data:font/woff2;base64,${aset.fontBold}) format('woff2');font-weight:700}
  *{box-sizing:border-box}
  body{font-family:Noto,sans-serif;font-size:9.5pt;color:#111;margin:0}
  h1{font-size:13pt;margin:0}
  h2{font-size:11pt;margin:14px 0 6px}
  .kop{display:flex;gap:12px;align-items:center;justify-content:space-between;border-bottom:2px solid #b91c1c;padding-bottom:8px;margin-bottom:10px}
  .kop img{height:15mm;width:auto}
  .kop .logo{width:46px;height:46px;border:1px solid #b91c1c;color:#b91c1c;font-weight:700;font-size:7pt;display:flex;align-items:center;justify-content:center;text-align:center}
  .kop .t1{font-weight:700;font-size:12pt;color:#b91c1c}
  .kop .t2{font-size:8pt;color:#444}
  .judul{text-align:center;margin:6px 0 10px}
  .judul .no{font-size:9pt;color:#333}
  table{border-collapse:collapse;width:100%}
  .ident td{padding:2px 4px;vertical-align:top}
  .ident td:first-child{width:38mm;color:#333}
  .materi{columns:2;column-gap:8mm;font-size:8.5pt;margin:0;padding:0;list-style:none}
  .materi li{break-inside:avoid;margin:1px 0}
  .box{display:inline-block;width:9px;height:9px;border:1px solid #333;margin-right:4px;text-align:center;line-height:8px;font-size:8px}
  .tabel{table-layout:fixed;font-size:8pt}
  .tabel th,.tabel td{border:1px solid #555;padding:3px;vertical-align:top;word-wrap:break-word;overflow-wrap:anywhere}
  .tabel th{background:#f1f1f1;font-weight:700}
  .tabel thead{display:table-header-group}
  .tabel tr{break-inside:avoid}
  .ringkasan{margin-top:8px;border:1px solid #ccc;padding:6px;font-size:9pt}
  .ttd{display:flex;gap:16mm;margin-top:14px;break-inside:avoid}
  .ttd .k{flex:1;text-align:center}
  .ttd .ruang{height:26mm;position:relative;margin:4px 0}
  .ttd .mk{position:absolute;left:0;top:0;font-size:2px;color:#fff;line-height:1}
  .ttd .mk2{position:absolute;right:0;bottom:0;font-size:2px;color:#fff;line-height:1}
  .ttd .nm{font-weight:700;border-top:1px solid #111;padding-top:2px}
  .lampiran{break-before:page}
  .small{font-size:8pt;color:#444}
  .hadir th,.hadir td{border:1px solid #777;padding:2px 3px;font-size:8pt;vertical-align:middle}
  .hadir th{background:#f1f1f1}
  .hadir img{height:18px}
  .stat{display:flex;gap:10px;margin:6px 0}
  .stat div{border:1px solid #ccc;padding:6px 10px;border-radius:4px}
  .stat b{font-size:14pt;display:block}
  .bar{display:flex;align-items:center;gap:8px;margin:3px 0}
  .bar .l{width:70mm}
  .bar .t{flex:1;height:8px;background:#eee}
  .bar .t i{display:block;height:8px;background:#b91c1c}
  .foto{display:grid;grid-template-columns:1fr 1fr;gap:6mm;margin-top:6px}
  .foto figure{margin:0;break-inside:avoid}
  .foto img{width:100%;height:78mm;object-fit:cover;border:1px solid #ccc}
  .foto figcaption{font-size:8pt;color:#333;margin-top:2px}
  .fotopage{break-before:page}
  `;
  const materi = KLASIFIKASI.map(
    (k) => `<li><span class="box">${s.materi.includes(k.no) ? "&#10003;" : ""}</span>${k.no}. ${esc(k.label)}</li>`,
  ).join("");
  const w = [7, 20, 34, 12, 30, 24, 20, 16, 17];
  const cols = w.map((x) => `<col style="width:${x}mm">`).join("");
  const rows = s.poin
    .map(
      (p) => `<tr><td>${p.no}</td><td>${nl2br(p.topik)}</td><td>${nl2br(p.pembahasan)}</td><td style="text-align:center">${p.klasifikasiNo ?? "-"}</td><td>${nl2br(p.rencanaTindakan)}</td><td>${nl2br(p.luaran)}</td><td>${esc(p.pic) || "-"}</td><td>${fmtTarget(p.target)}</td><td>${esc(p.status)}</td></tr>`,
    )
    .join("");
  // Susunan mengikuti template kop surat Tel-U: identitas unit di kiri, logo Telkom University di kanan atas.
  const identitas = aset.logo
    ? `<div class="t1">${esc(s.unit.nama.toUpperCase())}</div><div class="t2">${esc(s.unit.induk)} &middot; ${esc(s.unit.alamat)}</div>`
    : `<div class="t1">${esc(s.unit.induk.toUpperCase())}</div><div><b>${esc(s.unit.nama)}</b></div><div class="t2">${esc(s.unit.alamat)}</div>`;
  const kop = `<div class="kop"><div>${identitas}</div>${aset.logo ? `<img src="${aset.logo}" alt="Telkom University">` : `<div class="logo">TELKOM<br>UNIV</div>`}</div>`;
  const hadirRows = s.hadir
    .map(
      (h, i) =>
        `<tr><td>${i + 1}</td><td>${esc(h.nama)}</td><td>${esc(h.idNomor) || "-"}</td><td>${esc(h.jabatan)}${h.unit ? " / " + esc(h.unit) : ""}</td><td>${fmtJam(h.checkInAt)}</td><td>${h.ttdKey && aset.ttdPeserta[h.ttdKey] ? `<img src="${aset.ttdPeserta[h.ttdKey]}">` : ""}</td><td>${h.sumber === "manual" ? "Manual" : "QR"}</td></tr>`,
    )
    .join("");
  const nQr = s.hadir.filter((h) => h.sumber !== "manual").length;
  const sv = s.survey;
  const survey = !sv
    ? `<p class="small">Survey tidak diaktifkan untuk rapat ini.</p>`
    : !sv.tampil
      ? `<div class="stat"><div><b>${sv.responden} / ${sv.totalHadir}</b>Responden</div></div><p class="small">Responden kurang dari 3, sehingga nilai rata-rata dan masukan tidak ditampilkan: dengan responden sesedikit ini jawaban perorangan bisa ditebak. Jawaban tetap tersimpan dan ikut dihitung pada rekap lintas rapat.</p>`
      : `<div class="stat"><div><b>${sv.responden} / ${sv.totalHadir}</b>Responden</div><div><b>${sv.indeks}%</b>Indeks kepuasan</div></div>
         ${sv.rata.map((r) => `<div class="bar"><span class="l">${esc(r.label)}</span><span class="t"><i style="width:${(r.nilai / 5) * 100}%"></i></span><b>${r.nilai.toFixed(1)} / 5</b></div>`).join("")}
         <h2>Masukan peserta (tanpa nama)</h2>${sv.masukan.length ? `<ol>${sv.masukan.map((m) => `<li>${esc(m)}</li>`).join("")}</ol>` : `<p class="small">Tidak ada masukan tertulis.</p>`}`;
  const fotoChunks: Snapshot["foto"][] = [];
  for (let i = 0; i < s.foto.length; i += 4) fotoChunks.push(s.foto.slice(i, i + 4));
  const foto = fotoChunks
    .map(
      (ch, idx) =>
        `<div class="${idx === 0 ? "" : "fotopage"}">${idx === 0 ? "" : `<p class="small">Lampiran 3 (lanjutan)</p>`}<div class="foto">${ch
          .map((f, j) => `<figure><img src="${aset.foto[f.key] ?? ""}"><figcaption>Foto ${idx * 4 + j + 1}${f.caption ? ": " + esc(f.caption) : ""}</figcaption></figure>`)
          .join("")}</div></div>`,
    )
    .join("");

  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><style>${css}</style></head><body>
  ${kop}
  <div class="judul"><h1>Risalah Rapat Tinjauan Manajemen</h1><div class="no">Nomor: ${esc(s.nomorDokumen)} &middot; Versi ${s.versi}</div></div>
  <table class="ident">
   <tr><td>Nama rapat</td><td>: ${esc(s.namaRtm)}</td></tr>
   <tr><td>Hari/Tanggal/Waktu</td><td>: ${fmtHariTanggal(s.mulai)} &middot; ${fmtJam(s.mulai)}&ndash;${fmtJam(s.selesai)} WIB</td></tr>
   <tr><td>Tempat</td><td>: ${esc(tempatTeks(s.tempat))}</td></tr>
   <tr><td>Agenda</td><td>: ${nl2br(s.agenda)}</td></tr>
   <tr><td>Notulis</td><td>: ${esc(s.notulis.nama)}</td></tr>
  </table>
  <h2>Materi rapat</h2><ul class="materi">${materi}</ul>
  <h2>Notulensi</h2>
  <table class="tabel"><colgroup>${cols}</colgroup><thead><tr><th>No</th><th>Topik</th><th>Pembahasan / Permasalahan</th><th>Klas.</th><th>Rencana Tindakan / Perbaikan</th><th>Luaran / Outcomes</th><th>PIC</th><th>Target</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>
  ${s.ringkasan ? `<div class="ringkasan"><b>Ringkasan / keputusan rapat:</b><br>${nl2br(s.ringkasan)}</div>` : ""}
  <div class="ttd">
    <div class="k">Disetujui oleh,<div class="ruang"><span class="mk">${MARKER.penyetuju}A</span><span class="mk2">${MARKER.penyetuju}B</span></div><div class="nm">${esc(s.penyetuju.nama)}</div><div class="small">${esc(s.penyetuju.jabatan || "Penyetuju")}</div></div>
    <div class="k">Dibuat oleh,<div class="ruang"><span class="mk">${MARKER.notulis}A</span><span class="mk2">${MARKER.notulis}B</span></div><div class="nm">${esc(s.notulis.nama)}</div><div class="small">${esc(s.notulis.jabatan || "Notulis")}</div></div>
  </div>
  <p class="small" style="margin-top:8px">Disetujui dalam sistem pada ${fmtTanggal(s.disetujuiAt)} ${fmtJam(s.disetujuiAt)} WIB.</p>

  <section class="lampiran"><h2>Lampiran 1 &mdash; Daftar Hadir</h2>
   <p class="small">${esc(s.namaRtm)} &middot; ${fmtTanggal(s.mulai)} &middot; Total hadir: ${s.hadir.length} (${nQr} via QR, ${s.hadir.length - nQr} input manual)</p>
   <table class="hadir"><thead><tr><th>No</th><th>Nama</th><th>NIP/ID</th><th>Jabatan / Unit</th><th>Jam</th><th>TTD</th><th>Sumber</th></tr></thead><tbody>${hadirRows || `<tr><td colspan="7">Tidak ada peserta.</td></tr>`}</tbody></table>
  </section>
  <section class="lampiran"><h2>Lampiran 2 &mdash; Rekap Survey Kepuasan Peserta</h2>${survey}</section>
  <section class="lampiran"><h2>Lampiran 3 &mdash; Dokumentasi Kegiatan</h2>${foto || `<p class="small">Tidak ada foto.</p>`}</section>
  ${s.materiPdf.length ? `<section class="lampiran"><h2>Lampiran 4 &mdash; Materi</h2><ol>${s.materiPdf.map((m) => `<li>${esc(m.namaFile)}</li>`).join("")}</ol><p class="small">Materi digabungkan pada halaman berikutnya.</p></section>` : ""}
  </body></html>`;
}
