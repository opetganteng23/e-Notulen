import { Types } from "@/lib/odm";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/auth";
import { Rapat, DokumenFinal } from "@/models";
import type { StatusRapat } from "@/lib/klasifikasi";
import { catat } from "@/lib/log";
import { checklist, hitungBukti, isAdminUnit, isNotulis, isPenyetuju } from "@/lib/rapat";
import { buatVersiFinal } from "@/lib/finalisasi";

/**
 * Satu-satunya tempat status rapat diubah. Update memakai filter status lama
 * sehingga dua klik bersamaan tidak menghasilkan transisi ganda.
 */
async function pindah(id: Types.ObjectId, dari: StatusRapat | StatusRapat[], ke: StatusRapat, set: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  const r = await Rapat.findOneAndUpdate(
    { _id: id, status: Array.isArray(dari) ? { $in: dari } : dari },
    { $set: { status: ke, ...set }, ...extra },
    { returnDocument: "after" },
  );
  if (!r) throw new HttpError(409, "Status rapat sudah berubah. Muat ulang halaman.");
  return r;
}

/** Draft -> Berlangsung otomatis saat jendela QR terbuka (dicek saat halaman dibuka, tanpa cron). */
export async function cekOtomatis(r: { _id: Types.ObjectId; status: string; presensi?: { bukaAt?: Date | null; override?: string | null } | null }) {
  if (r.status !== "draft") return false;
  const buka = r.presensi?.override === "buka" || (r.presensi?.bukaAt && new Date() >= new Date(r.presensi.bukaAt));
  if (!buka) return false;
  const x = await Rapat.findOneAndUpdate({ _id: r._id, status: "draft" }, { $set: { status: "berlangsung" } });
  if (x) await catat({ rapatId: r._id, aktor: "sistem", aksi: "status", detail: "Draf menjadi Berlangsung (jendela presensi terbuka)" });
  return !!x;
}

export type Aksi = "buka" | "ajukan_review" | "kembalikan" | "setujui" | "buka_revisi";

export async function transisi(rapatId: string, aksi: Aksi, u: SessionUser, catatan = "") {
  const r = await Rapat.findById(rapatId);
  if (!r) throw new HttpError(404, "Rapat tidak ditemukan.");
  const id = r._id as Types.ObjectId;
  const log = (detail: string) => catat({ rapatId: id, userId: u.id, aktor: u.nama, aksi: "status", detail });

  switch (aksi) {
    case "buka": {
      if (!isAdminUnit(u, r) && !isNotulis(u, r)) throw new HttpError(403, "Hanya admin atau notulis yang bisa membuka ruang rapat.");
      await pindah(id, "draft", "berlangsung");
      await log("Draf menjadi Berlangsung (ruang rapat dibuka)");
      return;
    }
    case "ajukan_review": {
      if (!isNotulis(u, r) && !isAdminUnit(u, r)) throw new HttpError(403, "Hanya notulis atau admin yang bisa mengajukan review.");
      const c = checklist(r.toObject(), await hitungBukti(id));
      const kurang = c.filter((x) => !x.ok);
      if (kurang.length) throw new HttpError(400, "Belum lengkap: " + kurang.map((x) => x.label).join("; "));
      await pindah(id, "berlangsung", "review", { "presensi.override": "tutup" });
      await log("Berlangsung menjadi Ditinjau (diajukan ke penyetuju; presensi ditutup)");
      return;
    }
    case "kembalikan": {
      if (!isPenyetuju(u, r)) throw new HttpError(403, "Hanya penyetuju rapat ini yang bisa mengembalikan.");
      if (!catatan.trim()) throw new HttpError(400, "Catatan revisi wajib diisi.");
      await pindah(id, "review", "berlangsung", {}, { $push: { revisiCatatan: { oleh: u.nama, catatan, at: new Date(), jenis: "kembalikan" } } });
      await log(`Ditinjau menjadi Berlangsung (dikembalikan): ${catatan}`);
      return;
    }
    case "setujui": {
      if (!isPenyetuju(u, r)) throw new HttpError(403, "Hanya penyetuju rapat ini yang bisa menyetujui.");
      if (r.status !== "review") throw new HttpError(409, "Rapat tidak dalam status Ditinjau.");
      await buatVersiFinal(r, u);
      await log(`Ditinjau menjadi Menunggu TTD (disetujui, PDF v${r.versiAktif} dikunci)`);
      return;
    }
    case "buka_revisi": {
      if (!isAdminUnit(u, r)) throw new HttpError(403, "Hanya admin unit yang bisa membuka revisi.");
      if (!catatan.trim()) throw new HttpError(400, "Alasan buka revisi wajib diisi.");
      await bukaRevisi(id, r.status as StatusRapat, r.versiAktif, `Buka revisi oleh ${u.nama}: ${catatan}`, u.nama, catatan);
      return;
    }
  }
}

/** Dipakai oleh admin "Buka revisi" dan oleh penanda tangan yang menolak. Versi naik. */
export async function bukaRevisi(id: Types.ObjectId, dari: StatusRapat, versi: number, logDetail: string, oleh: string, catatan: string) {
  if (!["menunggu_ttd", "closed"].includes(dari)) throw new HttpError(409, "Buka revisi hanya untuk rapat Menunggu TTD atau Selesai.");
  await pindah(id, dari, "berlangsung", { lockedAt: null, closedAt: null, "presensi.override": "tutup" }, {
    $inc: { versiAktif: 1 },
    $push: { revisiCatatan: { oleh, catatan, at: new Date(), jenis: "revisi" } },
  });
  await DokumenFinal.updateOne({ rapatId: id, versi }, { $set: { status: dari === "closed" ? "digantikan" : "dibatalkan" } });
  await catat({ rapatId: id, aktor: oleh, aksi: "revisi", detail: `${logDetail} (v${versi} ke v${versi + 1})` });
}
