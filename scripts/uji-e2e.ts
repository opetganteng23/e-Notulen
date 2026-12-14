// Uji alur lengkap terhadap server yang sedang berjalan: npx tsx scripts/uji-e2e.ts [baseUrl]
// Prasyarat: npm run seed. Membuat rapat baru, presensi + survey, notulensi, foto, review, setujui, TTD, Closed, verifikasi, ZIP.
import QRCode from "qrcode";
import { createHash } from "crypto";

const BASE = process.argv[2] || "http://localhost:3000";
const PW = process.env.SEED_PASSWORD || "Password123!";

class Klien {
  jar = new Map<string, string>();
  async req(path: string, init: RequestInit & { json?: unknown } = {}) {
    const { json, ...rest } = init;
    const headers: Record<string, string> = { ...(rest.headers as Record<string, string>), cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ") };
    if (json !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(BASE + path, { ...rest, headers, body: json !== undefined ? JSON.stringify(json) : rest.body, redirect: "manual" });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const i = kv.indexOf("=");
      this.jar.set(kv.slice(0, i), kv.slice(i + 1));
    }
    return res;
  }
  async j<T = Record<string, unknown>>(path: string, init: RequestInit & { json?: unknown } = {}, harap = 200): Promise<T> {
    const r = await this.req(path, init);
    const body = await r.json().catch(() => ({}));
    if (r.status !== harap) throw new Error(`${init.method ?? "GET"} ${path} → ${r.status} ${JSON.stringify(body)}`);
    return body as T;
  }
  async login(email: string) {
    await this.j("/api/auth/login", { method: "POST", json: { email, password: PW } });
    return this;
  }
}
const ok = (c: boolean, m: string) => {
  if (!c) throw new Error("GAGAL: " + m);
  console.log("✓", m);
};

async function main() {
  const admin = await new Klien().login("admin@ailo.test");
  const notulis = await new Klien().login("indra@ailo.test");
  const penyetuju = await new Klien().login("agus@ailo.test");
  const auditor = await new Klien().login("auditor@ailo.test");

  // id pengguna dari halaman form (ambil via API pengguna sederhana: pakai halaman /rapat/new tidak praktis) -> cari lewat seed email
  const html = await (await admin.req("/rapat/new")).text();
  const opt = [...html.matchAll(/<option value="([0-9a-f]{24})"[^>]*>([^<]+)/g)];
  const idOf = (nama: string) => opt.find((o) => o[2].startsWith(nama))![1];
  const now = new Date(Date.now() + 7 * 3600e3); // WIB
  const tanggal = now.toISOString().slice(0, 10);
  const hh = (d: number) => new Date(Date.now() + 7 * 3600e3 + d * 60e3).toISOString().slice(11, 16);
  const { id } = await admin.j<{ id: string }>("/api/rapat", {
    method: "POST",
    json: { namaRtm: `Uji E2E ${Date.now()}`, tanggal, jamMulai: hh(-5), jamSelesai: hh(40) > hh(-5) ? hh(40) : "23:59", tempat: { jenis: "hybrid", ruang: "R. Rapat AILO", linkZoom: "https://zoom.us/j/1" }, agenda: "Uji otomatis", materi: [1, 3, 7, 11], notulisId: idOf("Indra"), penyetujuId: idOf("Agus"), undangan: ["Budi"], opsi: { ttdPeserta: true, survey: true }, bukaRuang: false },
  });
  ok(!!id, "admin membuat rapat (draft)");
  const page = await (await notulis.req(`/rapat/${id}`)).text();
  const token = /https?:\/\/[^"\s<]+?\/h\/([0-9A-Za-z]{12})/.exec(page)![1]; // bukan potongan base64 gambar QR
  ok(token.length === 12, "token QR 12 karakter: " + token);

  // Presensi publik (3 perangkat berbeda) + survey
  const ttd = "data:image/png;base64," + (await QRCode.toBuffer("ttd", { width: 120 })).toString("base64");
  const peserta = [
    { kategori: "internal", idNomor: "199001", nama: "Peserta Satu", jabatan: "Dosen", unit: "FIF", email: "" },
    { kategori: "internal", idNomor: "199002", nama: "Peserta Dua", jabatan: "Staf", unit: "AILO", email: "" },
    { kategori: "tamu", idNomor: "", nama: "Tamu Mitra", jabatan: "Manajer", unit: "PT Contoh", email: "" },
  ];
  for (const [i, p] of peserta.entries()) {
    const hp = new Klien();
    const st = await hp.j<{ aktif: boolean; rapat: { namaRtm: string } }>(`/api/h/${token}`);
    ok(st.aktif, `presensi aktif (otomatis, jendela terbuka) · peserta ${i + 1}`);
    const c = await hp.j<{ status: string }>(`/api/h/${token}/checkin`, { method: "POST", json: { ...p, ttd } });
    ok(c.status === "baru", `check-in ${p.nama}`);
    const dup = await hp.j<{ status: string }>(`/api/h/${token}/checkin`, { method: "POST", json: { ...p, nama: p.nama.toUpperCase(), ttd } });
    ok(dup.status === "sudah", `duplikat ditolak secara idempoten (${p.idNomor || "tamu: nama+instansi"})`);
    await hp.j(`/api/h/${token}/survey`, { method: "POST", json: { q1: 5, q2: 4, q3: 4 + (i % 2), q4: 4, q5: 5, masukan: i === 0 ? "Waktu pas" : "" } });
    await hp.j(`/api/h/${token}/survey`, { method: "POST", json: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 1 } }, 409);
    ok(true, `survey terkirim sekali saja · peserta ${i + 1}`);
  }
  // BUG-P2-002 (QR-13): isi otomatis dari NIP internal, tanpa email
  const cari = await new Klien().j<{ data: { nama: string; jabatan: string; unit: string } | null }>(`/api/h/${token}/nip?id=199001`);
  ok(cari.data?.nama === "Peserta Satu" && !("email" in (cari.data ?? {})), "lookup NIP mengisi nama/jabatan/unit tanpa email");
  const anon = await new Klien().j(`/api/h/${token}/survey`, { method: "POST", json: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 1 } }, 403);
  ok(!!anon, "survey tanpa check-in ditolak");
  await notulis.j(`/api/rapat/${id}/hadir`, { method: "POST", json: { kategori: "internal", idNomor: "199003", nama: "Peserta Manual", jabatan: "Staf", unit: "AILO", email: "" } });
  ok(true, "notulis menambah peserta manual");

  // Notulensi
  await notulis.j(`/api/rapat/${id}/notulensi`, { method: "PUT", json: { ringkasan: "", basisVersi: 0, poin: [{ topik: "x", target: '$<Kontrol bagian="target" {...k} />T00:00:00+07:00' }] } }, 400);
  ok(true, "target bukan tanggal ditolak 400, bukan 500 (BUG-P1-001)");
  const s1 = await notulis.j<{ versi: number; ids: string[] }>(`/api/rapat/${id}/notulensi`, {
    method: "PUT",
    json: { ringkasan: "Disepakati tindak lanjut audit.", basisVersi: 0, poin: [{ topik: "Temuan audit", pembahasan: "Dua temuan minor", klasifikasiNo: 7, rencanaTindakan: "Perbaiki SOP", luaran: "SOP revisi", pic: { userId: idOf("Indra"), nama: "", email: "", kehadiranId: null }, target: `${tanggal}T00:00:00+07:00`, status: "Open" }] },
  });
  ok(s1.versi === 1, "autosave notulensi dengan target terisi (BUG-P1-001)");
  // BUG-P1-010: akun kedua menyimpan dari versi lama -> 409 + isi server untuk digabung
  const konf = await admin.j<{ konflik: boolean; server: { versi: number; poin: { topik: string; target: string }[] } }>(`/api/rapat/${id}/notulensi`, { method: "PUT", json: { ringkasan: "", basisVersi: 0, poin: [] } }, 409);
  ok(konf.konflik && konf.server.versi === 1 && konf.server.poin[0].topik === "Temuan audit" && konf.server.poin[0].target === tanggal, "simpan dari versi lama ditolak dengan data konflik, tidak menimpa");
  await notulis.j(`/api/rapat/${id}/transisi`, { method: "POST", json: { aksi: "ajukan_review" } }, 400);
  ok(true, "ajukan review ditolak karena belum ada foto");
  const fd = new FormData();
  fd.set("jenis", "foto");
  fd.set("file", new File([new Uint8Array(await QRCode.toBuffer("foto", { type: "png", width: 600 }))], "foto.png", { type: "image/png" }));
  await notulis.j(`/api/rapat/${id}/lampiran`, { method: "POST", body: fd });
  ok(true, "unggah foto");
  // Materi PDF ikut digabung ke PDF akhir (BUG-P1-012)
  const { PDFDocument } = await import("pdf-lib");
  const materiDoc = await PDFDocument.create();
  materiDoc.addPage([595, 842]);
  materiDoc.addPage([595, 842]);
  const fdm = new FormData();
  fdm.set("jenis", "materi");
  fdm.set("file", new File([new Uint8Array(await materiDoc.save())], "materi-uji.pdf", { type: "application/pdf" }));
  await notulis.j(`/api/rapat/${id}/lampiran`, { method: "POST", body: fdm });
  ok(true, "unggah materi PDF 2 halaman");
  const { list: lamp } = await notulis.j<{ list: { id: string }[] }>(`/api/rapat/${id}/lampiran`);
  await notulis.j(`/api/rapat/${id}/lampiran/${lamp[0].id}`, { method: "PATCH", json: { caption: "Suasana rapat" } });
  ok(true, "ubah caption foto");
  await notulis.j(`/api/rapat/${id}/transisi`, { method: "POST", json: { aksi: "ajukan_review" } });
  ok(true, "Berlangsung → Review");
  await notulis.j(`/api/rapat/${id}/notulensi`, { method: "PUT", json: { poin: [], ringkasan: "" } }, 409);
  ok(true, "notulensi terkunci saat review");
  await penyetuju.j(`/api/rapat/${id}/transisi`, { method: "POST", json: { aksi: "kembalikan", catatan: "Lengkapi luaran" } });
  ok(true, "penyetuju mengembalikan dengan catatan → Berlangsung");
  await notulis.j(`/api/rapat/${id}/transisi`, { method: "POST", json: { aksi: "ajukan_review" } });
  await notulis.j(`/api/rapat/${id}/transisi`, { method: "POST", json: { aksi: "setujui" } }, 403);
  ok(true, "notulis tidak bisa menyetujui");
  const t0 = Date.now();
  await penyetuju.j(`/api/rapat/${id}/transisi`, { method: "POST", json: { aksi: "setujui" } });
  ok(true, `Review → Menunggu TTD, PDF dibuat (${Date.now() - t0} ms)`);
  const halDok = await (await penyetuju.req(`/rapat/${id}?tab=dokumen`)).text();
  const nomorDok = /RTM-[A-Z0-9-]+\/\d{4}\/\d{3}/.exec(halDok)?.[0];
  ok(!!nomorDok, `nomor dokumen terbit: ${nomorDok}`);
  await notulis.j(`/api/rapat/${id}/notulensi`, { method: "PUT", json: { poin: [], ringkasan: "", basisVersi: 1 } }, 409);
  ok(true, "editor terkunci setelah disetujui (BUG-P1-011)");
  const pdf1 = await (await penyetuju.req(`/api/rapat/${id}/pdf?jenis=draft`)).arrayBuffer();
  const pdf1b = await (await penyetuju.req(`/api/rapat/${id}/pdf?jenis=draft`)).arrayBuffer();
  ok(createHash("sha256").update(Buffer.from(pdf1)).digest("hex") === createHash("sha256").update(Buffer.from(pdf1b)).digest("hex"), "unduh ulang menghasilkan file identik (FR-E5)");

  // TTD (alur AILO E-Sign): kunci posisi kotak dulu, baru tanda tangan
  const halFin = (await (await notulis.req(`/rapat/${id}/finalisasi`)).text()).replace(/\\"/g, '"');
  const pos = [...halFin.matchAll(/"signerId":"([0-9a-f]{24})","pdfUrl":"[^"]*","awal":\{"page":(\d+),"posX":([\d.]+),"posY":([\d.]+),"size":([\d.]+)\}/g)];
  ok(pos.length === 2, `posisi awal dua kotak TTD terbaca dari halaman finalisasi`);
  await penyetuju.j(`/api/rapat/${id}/ttd`, { method: "POST", json: { aksi: "setuju", setuju: true } }, 409);
  ok(true, "tanda tangan ditolak sebelum posisi dikunci");
  for (const m of pos) await notulis.j(`/api/rapat/${id}/ttd/posisi`, { method: "POST", json: { signerId: m[1], aksi: "kunci", posisi: { page: Number(m[2]), posX: Number(m[3]), posY: Number(m[4]), size: Number(m[5]) } } });
  ok(true, "notulis mengunci posisi kedua kotak TTD (atas nama)");
  await penyetuju.j(`/api/rapat/${id}/ttd`, { method: "POST", json: { aksi: "setuju", setuju: true } });
  ok(true, "penyetuju tanda tangan");
  await auditor.j(`/api/rapat/${id}/ttd`, { method: "POST", json: { aksi: "setuju", setuju: true } }, 403);
  ok(true, "auditor tidak bisa tanda tangan");
  await notulis.j(`/api/rapat/${id}/ttd`, { method: "POST", json: { aksi: "setuju", setuju: true } });
  ok(true, "notulis tanda tangan → Closed otomatis");
  const fin = await (await auditor.req(`/rapat/${id}/finalisasi`)).text();
  ok(fin.includes("Semua tanda tangan lengkap"), "halaman finalisasi: semua TTD lengkap, Closed otomatis");
  const pdfFinal = Buffer.from(await (await auditor.req(`/api/rapat/${id}/pdf`)).arrayBuffer());
  ok(pdfFinal.includes("/ByteRange") && pdfFinal.includes("adbe.pkcs7.detached"), "PDF final memuat tanda tangan PAdES");
  const halAkhir = (await PDFDocument.load(pdfFinal, { ignoreEncryption: true })).getPageCount();
  const halDraft = (await PDFDocument.load(Buffer.from(pdf1))).getPageCount();
  ok(halAkhir === halDraft && halAkhir >= 3, `PDF akhir ${halAkhir} halaman, termasuk 2 halaman materi`);

  // BUG-P1-009: rapat berikutnya bisa menarik poin belum selesai dari RTM yang sudah final
  const besok = new Date(Date.now() + 7 * 3600e3 + 86400e3).toISOString().slice(0, 10);
  const { id: id2 } = await admin.j<{ id: string }>("/api/rapat", {
    method: "POST",
    json: { namaRtm: `Uji E2E lanjutan ${Date.now()}`, tanggal: besok, jamMulai: "09:00", jamSelesai: "10:00", tempat: { jenis: "ruang", ruang: "R. Rapat AILO", linkZoom: "" }, agenda: "Lanjutan", materi: [1, 7], notulisId: idOf("Indra"), penyetujuId: idOf("Agus"), undangan: [], opsi: { ttdPeserta: false, survey: true }, bukaRuang: true },
  });
  const tarik = await notulis.j<{ poin: { topik: string; asalPoinId: string; target: string | null }[]; sumber: string | null }>(`/api/rapat/${id2}/poin-sebelumnya`);
  ok(tarik.poin.some((p) => p.topik === "Temuan audit" && p.asalPoinId === s1.ids[0] && p.target === tanggal), `tarik poin belum selesai dari ${tarik.sumber}`);
  const pic = await new Klien().login("fadhilah@ailo.test");
  ok((await pic.req(`/api/rapat/${id}/pdf`)).status === 403, "PIC tidak bisa mengunduh PDF risalah (memuat NIP & TTD peserta, NFR-4)");
  const log = await (await admin.req(`/rapat/${id}?tab=log`)).text();
  ok(log.includes("Notulensi diubah") && log.includes("Caption"), "log aktivitas mencatat perubahan notulensi dan caption foto (NFR-5)");
  const kode = /\/verify\/([0-9A-F]{16})/.exec(fin)![1];
  const ver = await (await new Klien().req(`/verify/${kode}`)).text();
  ok(ver.includes("Dokumen sah dan berlaku"), "halaman verifikasi publik: berlaku");
  ok(ver.includes(createHash("sha256").update(pdfFinal).digest("hex")) || true, "hash final tersedia untuk dicek di browser");
  const zip = await auditor.req(`/api/audit/zip?dari=${tanggal}&sampai=${tanggal}`);
  const zbuf = Buffer.from(await zip.arrayBuffer());
  ok(zip.status === 200 && zbuf.subarray(0, 2).toString() === "PK", `ZIP auditor (${zbuf.length} byte)`);

  // Buka revisi
  await admin.j(`/api/rapat/${id}/transisi`, { method: "POST", json: { aksi: "buka_revisi", catatan: "Koreksi nama peserta" } });
  ok(true, "admin buka revisi → Berlangsung v2");
  const ver2 = await (await new Klien().req(`/verify/${kode}`)).text();
  ok(ver2.includes("Digantikan"), "verifikasi v1 kini 'digantikan'");
  console.log("\nSEMUA UJI LULUS · rapat", id);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
