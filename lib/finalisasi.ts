import type { Doc, Types } from "@/lib/odm";
import { Unit, User, Kehadiran, SurveyRespon, Lampiran, DokumenFinal, Rapat, type RapatDoc, type RapatT } from "@/models";
import type { SessionUser } from "@/lib/auth";
import { HttpError } from "@/lib/http";
import type { Snapshot } from "@/lib/snapshot";
import { rekapSurvey } from "@/lib/survey";
import { tahunWib } from "@/lib/time";
import { kodeVerifikasi, sha256, tokenHex } from "@/lib/token";
import { buatPdfDraft } from "@/lib/pdf/generate";
import { bacaFile, simpanFile } from "@/lib/storage";
import { appUrl, kirimEmail } from "@/lib/mail";
import { posisiDariKotak } from "@/lib/sign/stamp";
import { catat } from "@/lib/log";

async function nomorDokumen(unitId: Types.ObjectId, tahun: number) {
  const u = await Unit.findOneAndUpdate({ _id: unitId }, { $inc: { [`counterNomor.${tahun}`]: 1 } }, { returnDocument: "after" });
  if (!u) throw new HttpError(500, "Unit tidak ditemukan");
  const n = u.counterNomor?.[String(tahun)] ?? 1;
  return { nomor: `RTM-${u.kode}/${tahun}/${String(n).padStart(3, "0")}`, n };
}

/**
 * Ambil nomor dokumen untuk rapat ini tanpa membuang nomor bila pembuatan PDF gagal:
 * nomor yang sudah diambil disimpan sebagai `nomorCadangan` di rapat dan dipakai lagi pada percobaan berikutnya.
 * Bila dua klik bersamaan sama-sama mengambil nomor, yang kalah mengembalikan counter (bila masih nomor terakhir).
 */
async function ambilNomor(r: Doc<RapatT>) {
  if (r.nomorDokumen) return r.nomorDokumen;
  if (r.nomorCadangan) return r.nomorCadangan;
  const tahun = tahunWib(r.mulai);
  const { nomor, n } = await nomorDokumen(r.unitId as Types.ObjectId, tahun);
  const simpan = await Rapat.findOneAndUpdate({ _id: r._id, nomorCadangan: null, nomorDokumen: null }, { $set: { nomorCadangan: nomor } }, { returnDocument: "after" });
  if (simpan) return nomor;
  await Unit.findOneAndUpdate({ _id: r.unitId, [`counterNomor.${tahun}`]: n }, { $inc: { [`counterNomor.${tahun}`]: -1 } });
  const kini = await Rapat.findById(r._id).lean();
  const ada = kini?.nomorDokumen ?? kini?.nomorCadangan;
  if (!ada) throw new HttpError(409, "Status rapat sudah berubah. Muat ulang halaman.");
  return ada;
}

/** Jalankan satu tahap finalisasi; galat teknis diubah menjadi pesan yang bisa dibaca penyetuju. */
async function tahap<T>(nama: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) throw e;
    console.error(`[finalisasi] Gagal pada tahap "${nama}":`, e);
    const pesan = e instanceof Error ? e.message.split("\n")[0].slice(0, 200) : String(e);
    throw new HttpError(500, `PDF risalah gagal dibuat (tahap: ${nama}). Status tetap Ditinjau dan nomor dokumen tidak terbuang; coba lagi atau hubungi admin. Rincian: ${pesan}`);
  }
}

export async function susunSnapshot(r: RapatDoc, nomor: string, kode: string, versi: number): Promise<Snapshot> {
  const [unit, notulis, penyetuju, hadir, respon, foto, materi] = await Promise.all([
    Unit.findById(r.unitId).lean(),
    User.findById(r.notulisId).lean(),
    User.findById(r.penyetujuId).lean(),
    Kehadiran.find({ rapatId: r._id, dihapus: null }).sort({ checkInAt: 1 }).lean(),
    SurveyRespon.find({ rapatId: r._id }).lean(),
    Lampiran.find({ rapatId: r._id, jenis: "foto" }).sort({ urutan: 1, createdAt: 1 }).lean(),
    Lampiran.find({ rapatId: r._id, jenis: "materi", mime: "application/pdf" }).sort({ urutan: 1, createdAt: 1 }).lean(),
  ]);
  const picUsers = await User.find({ _id: { $in: r.poin.map((p) => p.pic?.userId).filter(Boolean) } }).lean();
  const namaPic = (p: (typeof r.poin)[number]) => (p.pic?.userId ? picUsers.find((x) => String(x._id) === String(p.pic!.userId))?.nama : p.pic?.nama) ?? "";
  return {
    versi,
    nomorDokumen: nomor,
    kodeVerifikasi: kode,
    unit: { kode: unit!.kode, nama: unit!.nama, induk: unit!.induk ?? "Telkom University", alamat: unit!.alamat ?? "" },
    namaRtm: r.namaRtm,
    mulai: new Date(r.mulai).toISOString(),
    selesai: new Date(r.selesai).toISOString(),
    tempat: { jenis: r.tempat?.jenis ?? "ruang", ruang: r.tempat?.ruang ?? "", linkZoom: r.tempat?.linkZoom ?? "" },
    agenda: r.agenda ?? "",
    materi: [...(r.materi ?? [])].sort((a, b) => a - b),
    notulis: { nama: notulis?.nama ?? "-", jabatan: notulis?.jabatan || "Notulis" },
    penyetuju: { nama: penyetuju?.nama ?? "-", jabatan: penyetuju?.jabatan || "Penyetuju" },
    ringkasan: r.ringkasan ?? "",
    poin: r.poin.map((p, i) => ({
      no: i + 1,
      topik: p.topik ?? "",
      pembahasan: p.pembahasan ?? "",
      klasifikasiNo: p.klasifikasiNo ?? null,
      rencanaTindakan: p.rencanaTindakan ?? "",
      luaran: p.luaran ?? "",
      pic: namaPic(p),
      target: p.target ? new Date(p.target).toISOString() : null,
      status: p.status ?? "Open",
    })),
    hadir: hadir.map((h) => ({ nama: h.nama, idNomor: h.idNomor ?? "", jabatan: h.jabatan ?? "", unit: h.unit ?? "", checkInAt: new Date(h.checkInAt!).toISOString(), sumber: h.sumber ?? "qr", ttdKey: h.ttdKey ?? null })),
    survey: r.opsi?.survey === false ? null : rekapSurvey(respon, hadir.length, r.surveyLabel),
    foto: foto.map((f) => ({ key: f.key, caption: f.caption ?? "" })),
    materiPdf: materi.map((m) => ({ key: m.key, namaFile: m.namaFile ?? "materi.pdf" })),
    disetujuiAt: new Date().toISOString(),
  };
}

/** Setujui: kunci isi, nomor dokumen, snapshot, PDF draft + hash, undangan TTD, status Menunggu TTD. */
export async function buatVersiFinal(r: Doc<RapatT>, u: SessionUser) {
  const versi = r.versiAktif;
  const lama = await DokumenFinal.findOne({ rapatId: r._id, versi });
  if (lama) {
    if (lama.status !== "menunggu_ttd" || r.status !== "review") throw new HttpError(409, "Versi ini sudah difinalisasi.");
    await lama.deleteOne(); // sisa percobaan yang gagal
  }
  const nomor = await ambilNomor(r);
  const kode = kodeVerifikasi();
  const snap = await tahap("menyusun isi risalah", () => susunSnapshot(r.toObject() as RapatDoc, nomor, kode, versi));
  const pdf = await tahap("membuat PDF", () => buatPdfDraft(snap, bacaFile));
  const key = await tahap("menyimpan PDF", () => simpanFile(`rapat/${r._id}/final`, `${nomor.replace(/\//g, "-")}_v${versi}_draft.pdf`, pdf.bytes, "application/pdf"));
  const [notulis, penyetuju] = await Promise.all([User.findById(r.notulisId).lean(), User.findById(r.penyetujuId).lean()]);
  const tokens = { penyetuju: tokenHex(), notulis: tokenHex() };
  const dok = await tahap("mencatat dokumen", () => DokumenFinal.create({
    rapatId: r._id,
    versi,
    nomorDokumen: nomor,
    kodeVerifikasi: kode,
    snapshot: snap,
    pdfDraftKey: key,
    hashDraft: sha256(pdf.bytes),
    halaman: pdf.halaman,
    kotak: pdf.kotak,
    signers: [
      // Posisi awal = area TTD di template; penanda tangan bisa menyeret lalu mengunci sebelum TTD (alur AILO E-Sign).
      { peran: "penyetuju", userId: penyetuju!._id, nama: penyetuju!.nama, jabatan: penyetuju!.jabatan, email: penyetuju!.email, tokenHash: sha256(tokens.penyetuju), posisi: posisiDariKotak(pdf.kotak.penyetuju) },
      { peran: "notulis", userId: notulis!._id, nama: notulis!.nama, jabatan: notulis!.jabatan, email: notulis!.email, tokenHash: sha256(tokens.notulis), posisi: posisiDariKotak(pdf.kotak.notulis) },
    ],
  }));
  const upd = await Rapat.findOneAndUpdate(
    { _id: r._id, status: "review" },
    { $set: { status: "menunggu_ttd", lockedAt: new Date(), nomorDokumen: nomor, nomorCadangan: null } },
    { returnDocument: "after" },
  );
  if (!upd) {
    await dok.deleteOne();
    throw new HttpError(409, "Status rapat sudah berubah. Muat ulang halaman.");
  }
  for (const s of dok.signers) {
    const t = tokens[s.peran as "penyetuju" | "notulis"];
    await kirimEmail(
      s.email ?? "",
      `[e-Notulen AILO] Mohon tanda tangan: ${r.namaRtm} (${nomor} v${versi})`,
      `Yth. ${s.nama},\n\nRisalah "${r.namaRtm}" (${nomor} versi ${versi}) telah disetujui dan menunggu tanda tangan Anda sebagai ${s.peran === "penyetuju" ? "Penyetuju (Disetujui oleh)" : "Notulis (Dibuat oleh)"}.\n\nBuka tautan berikut (perlu login):\n${appUrl(`/sign/${t}`)}\n\nTerima kasih.`,
    );
  }
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "finalisasi", detail: `PDF ${nomor} v${versi} dibuat (${pdf.halaman} halaman), undangan TTD dikirim` });
  return dok;
}
