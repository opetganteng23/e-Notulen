import type { Types } from "@/lib/odm";
import { DokumenFinal, Rapat } from "@/models";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/auth";
import { kodeVerifikasi, sha256 } from "@/lib/token";
import { bacaFile, simpanFile } from "@/lib/storage";
import { stempelPdf, urlVerifikasi } from "@/lib/pdf/generate";
import { padesSign } from "@/lib/sign/pades";
import { fmtTanggal } from "@/lib/time";
import { catat } from "@/lib/log";
import { cekPdfUpload } from "@/lib/pdf/cek-upload";
import { bukaRevisi } from "@/lib/status";
import { clampUkuran, posisiDariKotak, FRAME_WIDTH, type Kotak, type Posisi } from "@/lib/sign/stamp";

type Signer = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  status: string;
  peran: string;
  nama?: string | null;
  jabatan?: string | null;
  signedAt?: Date | null;
  verCode?: string | null;
  posisi?: Posisi | null;
  posisiTerkunci?: boolean | null;
  distempel?: boolean | null;
};
const sg = (d: { signers: unknown }) => d.signers as unknown as Signer[];

export async function dokumenAktif(rapatId: Types.ObjectId, versi: number) {
  return DokumenFinal.findOne({ rapatId, versi });
}

/** Tinggi halaman bingkai pratinjau (A4) untuk validasi posisi. */
const FRAME_HEIGHT = Math.round((FRAME_WIDTH * 841.89) / 595.28);

/** Posisi efektif penanda tangan: yang tersimpan, atau area TTD di template. */
export function posisiSigner(s: Signer, kotak: Record<string, Kotak> | null | undefined): Posisi {
  // Salin ke objek biasa: s.posisi bisa berupa subdokumen Mongoose, dan spread {...subdok} tidak membawa field-nya
  // (posX/posY jadi undefined sehingga NaN saat distempel).
  if (s.posisi?.page) return { page: Number(s.posisi.page), posX: Number(s.posisi.posX), posY: Number(s.posisi.posY), size: Number(s.posisi.size) };
  const k = kotak?.[s.peran];
  return k ? posisiDariKotak(k) : { page: 1, posX: 300, posY: 240, size: 200 };
}

/**
 * Langkah 1 alur AILO E-Sign: kunci (atau buka kunci) posisi kotak TTD.
 * Boleh oleh penanda tangan sendiri, atau admin unit / notulis rapat yang mengatur atas nama penanda tangan.
 */
export async function aturPosisi(dokId: string, signerId: string, u: SessionUser, aksi: "kunci" | "buka", pos: Posisi | null, bolehAtasNama: boolean) {
  const dok = await DokumenFinal.findById(dokId);
  if (!dok || dok.status !== "menunggu_ttd") throw new HttpError(409, "Dokumen tidak menunggu tanda tangan.");
  const s = sg(dok).find((x) => String(x._id) === signerId);
  if (!s) throw new HttpError(404, "Penanda tangan tidak ditemukan.");
  if (s.status !== "pending") throw new HttpError(409, "Penanda tangan ini sudah menandatangani; posisi tidak bisa diubah.");
  const diriSendiri = String(s.userId) === u.id;
  if (!diriSendiri && !bolehAtasNama) throw new HttpError(403, "Hanya penanda tangan, notulis, atau admin yang bisa mengatur posisi.");
  if (aksi === "buka") {
    await DokumenFinal.updateOne({ _id: dok._id, "signers._id": s._id, "signers.status": "pending" }, { $set: { "signers.$.posisiTerkunci": false } });
    await catat({ rapatId: dok.rapatId, userId: u.id, aktor: u.nama, aksi: "ttd_posisi", detail: `Membuka kunci posisi TTD ${s.nama}` });
    return;
  }
  if (!pos) throw new HttpError(400, "Posisi tidak ada.");
  const size = Math.round(clampUkuran(pos.size));
  const page = Math.max(1, Math.min(Math.round(pos.page), dok.halaman ?? 1));
  const posX = Math.max(0, Math.min(pos.posX, FRAME_WIDTH - size));
  const posY = Math.max(0, Math.min(pos.posY, FRAME_HEIGHT - size));
  const res = await DokumenFinal.updateOne(
    { _id: dok._id, status: "menunggu_ttd", signers: { $elemMatch: { _id: s._id, status: "pending" } } },
    { $set: { "signers.$.posisi": { page, posX, posY, size }, "signers.$.posisiTerkunci": true, "signers.$.posisiOleh": u.nama } },
  );
  if (!res.modifiedCount) throw new HttpError(409, "Status penanda tangan sudah berubah. Muat ulang halaman.");
  await catat({ rapatId: dok.rapatId, userId: u.id, aktor: u.nama, aksi: "ttd_posisi", detail: `Kunci posisi TTD ${s.nama}${diriSendiri ? "" : " (atas nama)"}: halaman ${page}` });
}

/**
 * Langkah 2: penanda tangan (wajib login sebagai user yang dituju) menandatangani.
 * Posisi harus sudah dikunci; stempel QR langsung dibubuhkan ke PDF kerja di posisi itu.
 */
export async function tandaTangani(dokId: string, u: SessionUser, meta: { ip: string; ua: string }) {
  let s: Signer | undefined;
  let dokRapatId: Types.ObjectId | null = null;
  let label = "";
  for (let percobaan = 0; ; percobaan++) {
    const dok = await DokumenFinal.findById(dokId);
    if (!dok || dok.status !== "menunggu_ttd") throw new HttpError(409, "Dokumen tidak menunggu tanda tangan.");
    s = sg(dok).find((x) => String(x.userId) === u.id && x.status === "pending");
    if (!s) throw new HttpError(403, "Anda tidak termasuk penanda tangan yang belum menandatangani dokumen ini.");
    if (!s.posisiTerkunci) throw new HttpError(409, "Kunci posisi tanda tangan terlebih dahulu sebelum menandatangani.");
    const verCode = kodeVerifikasi();
    const now = new Date();
    const dasarKey = dok.pdfKerjaKey ?? null;
    const stamped = await stempelPdf(await bacaFile(dasarKey ?? dok.pdfDraftKey!), [
      { posisi: posisiSigner(s, dok.kotak as Record<string, Kotak>), tanggal: fmtTanggal(now), verUrl: urlVerifikasi(dok.kodeVerifikasi, verCode), nama: s.nama ?? "", jabatan: s.jabatan ?? "" },
    ]);
    const key = await simpanFile(`rapat/${dok.rapatId}/final`, `${dok.nomorDokumen.replace(/\//g, "-")}_v${dok.versi}_kerja.pdf`, stamped, "application/pdf");
    // Optimistik: hanya berhasil bila PDF kerja belum diubah penanda tangan lain sejak dibaca.
    const res = await DokumenFinal.updateOne(
      { _id: dok._id, status: "menunggu_ttd", pdfKerjaKey: dasarKey, signers: { $elemMatch: { _id: s._id, status: "pending", posisiTerkunci: true } } },
      {
        $set: {
          pdfKerjaKey: key,
          "signers.$.status": "signed",
          "signers.$.signedAt": now,
          "signers.$.ip": meta.ip,
          "signers.$.ua": meta.ua.slice(0, 300),
          "signers.$.verCode": verCode,
          "signers.$.distempel": true,
        },
      },
    );
    if (res.modifiedCount) {
      dokRapatId = dok.rapatId as Types.ObjectId;
      label = `${dok.nomorDokumen} v${dok.versi}`;
      break;
    }
    if (percobaan >= 3) throw new HttpError(409, "Dokumen sedang ditandatangani pihak lain. Coba lagi.");
  }
  await catat({ rapatId: dokRapatId, userId: u.id, aktor: u.nama, aksi: "ttd", detail: `Menandatangani ${label} sebagai ${s!.peran} (stempel di posisi terkunci)` });
  const fresh = await DokumenFinal.findById(dokId);
  if (fresh && sg(fresh).every((x) => x.status === "signed")) await cobaSelesaikan(fresh._id as Types.ObjectId);
}

/** Jalankan finalisasi; bila gagal (mis. sertifikat belum diatur) TTD tetap tersimpan dan bisa diproses ulang. */
export async function cobaSelesaikan(dokId: Types.ObjectId) {
  try {
    await selesaikanEsign(dokId);
    return true;
  } catch (e) {
    console.error("Finalisasi e-sign gagal:", e);
    const dok = await DokumenFinal.findById(dokId).lean();
    await catat({ rapatId: dok?.rapatId, aktor: "sistem", aksi: "error", detail: `Semua TTD lengkap tetapi PDF final gagal dibuat: ${(e as Error).message}. Admin dapat menekan "Proses ulang".` });
    return false;
  }
}

/** Semua sudah TTD: PAdES atas PDF kerja yang sudah berisi semua stempel, simpan final, Closed otomatis. */
export async function selesaikanEsign(dokId: Types.ObjectId) {
  const dok = await DokumenFinal.findById(dokId);
  if (!dok || dok.status !== "menunggu_ttd") return;
  const kotak = dok.kotak as Record<string, Kotak>;
  // Penanda tangan dari versi aplikasi sebelumnya (belum distempel saat TTD) distempel di sini.
  const belum = sg(dok).filter((s) => s.status === "signed" && !s.distempel);
  let kerja: Uint8Array = await bacaFile(dok.pdfKerjaKey ?? dok.pdfDraftKey!);
  if (belum.length)
    kerja = await stempelPdf(
      kerja,
      belum.map((s) => ({ posisi: posisiSigner(s, kotak), tanggal: fmtTanggal(s.signedAt!), verUrl: urlVerifikasi(dok.kodeVerifikasi, s.verCode ?? undefined), nama: s.nama ?? "", jabatan: s.jabatan ?? "" })),
    );
  const final = await padesSign(kerja);
  const key = await simpanFile(`rapat/${dok.rapatId}/final`, `${dok.nomorDokumen.replace(/\//g, "-")}_v${dok.versi}_ttd.pdf`, final, "application/pdf");
  const upd = await DokumenFinal.findOneAndUpdate(
    { _id: dok._id, status: "menunggu_ttd" },
    { $set: { pdfFinalKey: key, hashFinal: sha256(final), sumberFinal: "esign", status: "berlaku", closedAt: new Date(), diverifikasiOleh: "Sistem (TTD elektronik lengkap)" } },
  );
  if (!upd) return;
  await Rapat.updateOne({ _id: dok.rapatId, status: "menunggu_ttd", versiAktif: dok.versi }, { $set: { status: "closed", closedAt: new Date() } });
  await catat({ rapatId: dok.rapatId, aktor: "sistem", aksi: "status", detail: `Menunggu TTD menjadi Selesai (TTD elektronik lengkap, ${dok.nomorDokumen} v${dok.versi})` });
}

/** Penanda tangan menolak: sama seperti buka revisi (versi naik). */
export async function tolakTtd(dokId: string, u: SessionUser, alasan: string) {
  if (!alasan.trim()) throw new HttpError(400, "Alasan penolakan wajib diisi.");
  const dok = await DokumenFinal.findById(dokId);
  if (!dok || dok.status !== "menunggu_ttd") throw new HttpError(409, "Dokumen tidak menunggu tanda tangan.");
  const s = sg(dok).find((x) => String(x.userId) === u.id && x.status === "pending");
  if (!s) throw new HttpError(403, "Anda bukan penanda tangan dokumen ini.");
  await DokumenFinal.updateOne({ _id: dok._id, "signers._id": s._id }, { $set: { "signers.$.status": "rejected", "signers.$.alasanTolak": alasan } });
  await bukaRevisi(dok.rapatId as Types.ObjectId, "menunggu_ttd", dok.versi, `Tanda tangan ditolak oleh ${u.nama}`, u.nama, alasan);
}

/** Jalur TTD basah: unggah PDF hasil scan/TTD digital lain. */
export async function unggahTtdBasah(rapatId: Types.ObjectId, versi: number, file: { bytes: Buffer; nama: string }, u: SessionUser) {
  const dok = await DokumenFinal.findOne({ rapatId, versi, status: "menunggu_ttd" });
  if (!dok) throw new HttpError(409, "Tidak ada dokumen yang menunggu TTD.");
  if (file.bytes.subarray(0, 5).toString() !== "%PDF-") throw new HttpError(400, "File harus PDF.");
  const lain = await DokumenFinal.find({ rapatId, versi: { $ne: versi } }, { versi: 1, kodeVerifikasi: 1 }).lean();
  const cek = await cekPdfUpload(file.bytes, { nomor: dok.nomorDokumen, versi, kode: dok.kodeVerifikasi, kodeLain: Object.fromEntries(lain.map((d) => [d.kodeVerifikasi, d.versi])) });
  const key = await simpanFile(`rapat/${rapatId}/final`, `upload_v${versi}_${file.nama}`, file.bytes, "application/pdf");
  dok.uploadTtd = { key, hash: sha256(file.bytes), namaFile: file.nama, oleh: u.nama, at: new Date(), status: "menunggu_verifikasi", catatan: "", cek };
  await dok.save();
  await catat({ rapatId, userId: u.id, aktor: u.nama, aksi: "upload_ttd", detail: `Mengunggah PDF bertanda tangan: ${file.nama} · cek nomor: ${cek.pesan}` });
  return cek;
}

export async function verifikasiUpload(rapatId: Types.ObjectId, versi: number, terima: boolean, catatan: string, u: SessionUser) {
  const dok = await DokumenFinal.findOne({ rapatId, versi, status: "menunggu_ttd" });
  if (!dok?.uploadTtd || dok.uploadTtd.status !== "menunggu_verifikasi") throw new HttpError(409, "Tidak ada unggahan yang menunggu verifikasi.");
  if (!terima) {
    dok.uploadTtd.status = "ditolak";
    dok.uploadTtd.catatan = catatan;
    dok.markModified("uploadTtd");
    await dok.save();
    await catat({ rapatId, userId: u.id, aktor: u.nama, aksi: "upload_ttd", detail: `File TTD ditolak: ${catatan}` });
    return;
  }
  const upd = await DokumenFinal.findOneAndUpdate(
    { _id: dok._id, status: "menunggu_ttd" },
    { $set: { pdfFinalKey: dok.uploadTtd.key, hashFinal: dok.uploadTtd.hash, sumberFinal: "upload", status: "berlaku", closedAt: new Date(), diverifikasiOleh: u.nama, "uploadTtd.status": "diterima" } },
  );
  if (!upd) throw new HttpError(409, "Status dokumen sudah berubah.");
  await Rapat.updateOne({ _id: rapatId, status: "menunggu_ttd" }, { $set: { status: "closed", closedAt: new Date() } });
  await catat({ rapatId, userId: u.id, aktor: u.nama, aksi: "status", detail: `Menunggu TTD menjadi Selesai (file TTD diverifikasi ${u.nama})` });
}
