import type { Types } from "mongoose";
import { DokumenFinal, Rapat } from "@/models";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/auth";
import { kodeVerifikasi, sha256 } from "@/lib/token";
import { bacaFile, simpanFile } from "@/lib/storage";
import { buatPdfFinal, urlVerifikasi } from "@/lib/pdf/generate";
import { fmtTanggal } from "@/lib/time";
import { catat } from "@/lib/log";
import { bukaRevisi } from "@/lib/status";
import type { Kotak } from "@/lib/sign/stamp";

type Signer = { _id: Types.ObjectId; userId: Types.ObjectId; status: string; peran: string; nama?: string | null; jabatan?: string | null; signedAt?: Date | null; verCode?: string | null };
const sg = (d: { signers: unknown }) => d.signers as unknown as Signer[];

export async function dokumenAktif(rapatId: Types.ObjectId, versi: number) {
  return DokumenFinal.findOne({ rapatId, versi });
}

/** Penanda tangan (wajib login sebagai user yang dituju) menandatangani. */
export async function tandaTangani(dokId: string, u: SessionUser, meta: { ip: string; ua: string }) {
  const dok = await DokumenFinal.findById(dokId);
  if (!dok || dok.status !== "menunggu_ttd") throw new HttpError(409, "Dokumen tidak menunggu tanda tangan.");
  const s = sg(dok).find((x) => String(x.userId) === u.id && x.status === "pending");
  if (!s) throw new HttpError(403, "Anda tidak termasuk penanda tangan yang belum menandatangani dokumen ini.");
  const verCode = kodeVerifikasi();
  const res = await DokumenFinal.updateOne(
    { _id: dok._id, status: "menunggu_ttd", signers: { $elemMatch: { _id: s._id, status: "pending" } } },
    { $set: { "signers.$.status": "signed", "signers.$.signedAt": new Date(), "signers.$.ip": meta.ip, "signers.$.ua": meta.ua.slice(0, 300), "signers.$.verCode": verCode } },
  );
  if (!res.modifiedCount) throw new HttpError(409, "Sudah ditandatangani.");
  await catat({ rapatId: dok.rapatId, userId: u.id, aktor: u.nama, aksi: "ttd", detail: `Menandatangani ${dok.nomorDokumen} v${dok.versi} sebagai ${s.peran}` });
  const fresh = await DokumenFinal.findById(dok._id);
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

/** Semua sudah TTD: stempel QR + PAdES, simpan final, Closed otomatis. */
export async function selesaikanEsign(dokId: Types.ObjectId) {
  const dok = await DokumenFinal.findById(dokId);
  if (!dok || dok.status !== "menunggu_ttd") return;
  const draft = await bacaFile(dok.pdfDraftKey!);
  const kotak = dok.kotak as Record<string, Kotak>;
  const final = await buatPdfFinal(
    draft,
    sg(dok).map((s) => ({
      kotak: kotak[s.peran],
      tanggal: fmtTanggal(s.signedAt!),
      verUrl: urlVerifikasi(dok.kodeVerifikasi, s.verCode ?? undefined),
      nama: s.nama ?? "",
      jabatan: s.jabatan ?? "",
    })),
  );
  const key = await simpanFile(`rapat/${dok.rapatId}/final`, `${dok.nomorDokumen.replace(/\//g, "-")}_v${dok.versi}_ttd.pdf`, final, "application/pdf");
  const upd = await DokumenFinal.findOneAndUpdate(
    { _id: dok._id, status: "menunggu_ttd" },
    { $set: { pdfFinalKey: key, hashFinal: sha256(final), sumberFinal: "esign", status: "berlaku", closedAt: new Date(), diverifikasiOleh: "Sistem (TTD elektronik lengkap)" } },
  );
  if (!upd) return;
  await Rapat.updateOne({ _id: dok.rapatId, status: "menunggu_ttd", versiAktif: dok.versi }, { $set: { status: "closed", closedAt: new Date() } });
  await catat({ rapatId: dok.rapatId, aktor: "sistem", aksi: "status", detail: `Menunggu TTD → Closed (TTD elektronik lengkap, ${dok.nomorDokumen} v${dok.versi})` });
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
  const key = await simpanFile(`rapat/${rapatId}/final`, `upload_v${versi}_${file.nama}`, file.bytes, "application/pdf");
  dok.uploadTtd = { key, hash: sha256(file.bytes), namaFile: file.nama, oleh: u.nama, at: new Date(), status: "menunggu_verifikasi", catatan: "" };
  await dok.save();
  await catat({ rapatId, userId: u.id, aktor: u.nama, aksi: "upload_ttd", detail: `Mengunggah PDF bertanda tangan: ${file.nama}` });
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
  await catat({ rapatId, userId: u.id, aktor: u.nama, aksi: "status", detail: `Menunggu TTD → Closed (file TTD diverifikasi ${u.nama})` });
}
