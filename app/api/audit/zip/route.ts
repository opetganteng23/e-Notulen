import { ZipArchive } from "archiver";
import { PassThrough, Readable } from "stream";
import { db } from "@/lib/db";
import { punya, requireApiUser } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";
import { DokumenFinal, Rapat } from "@/models";
import { bacaFile } from "@/lib/storage";
import { wibToDate } from "@/lib/time";
import { Types } from "@/lib/odm";

export const maxDuration = 300;

/** Paket audit: semua PDF final (Closed) dalam satu periode, dikirim streaming sebagai ZIP. */
export const GET = route(async (req) => {
  const u = await requireApiUser(["auditor", "admin"]);
  const url = new URL(req.url);
  const dari = url.searchParams.get("dari");
  const sampai = url.searchParams.get("sampai");
  const unit = url.searchParams.get("unit");
  if (!dari || !sampai) throw new HttpError(400, "Periode wajib diisi.");
  await db();
  const filter: Record<string, unknown> = { status: "closed", mulai: { $gte: wibToDate(dari, "00:00"), $lte: wibToDate(sampai, "23:59") } };
  if (!punya(u, "auditor")) filter.unitId = new Types.ObjectId(u.unitId);
  else if (unit && Types.ObjectId.isValid(unit)) filter.unitId = new Types.ObjectId(unit);
  const rapat = await Rapat.find(filter).sort({ mulai: 1 }).lean();
  if (!rapat.length) throw new HttpError(404, "Tidak ada rapat selesai pada periode ini.");
  const docs = await DokumenFinal.find({ rapatId: { $in: rapat.map((r) => r._id) }, status: "berlaku" }).lean();
  const zip = new ZipArchive({ zlib: { level: 6 } });
  const pass = new PassThrough();
  zip.pipe(pass);
  (async () => {
    const indeks = ["No;Nomor dokumen;Versi;Nama RTM;Tanggal;Sumber TTD;SHA-256"];
    let i = 0;
    for (const r of rapat) {
      const d = docs.find((x) => String(x.rapatId) === String(r._id));
      if (!d?.pdfFinalKey) continue;
      i++;
      const nama = `${String(i).padStart(3, "0")}_${d.nomorDokumen.replace(/\//g, "-")}_v${d.versi}.pdf`;
      zip.append(await bacaFile(d.pdfFinalKey), { name: nama });
      indeks.push(`${i};${d.nomorDokumen};${d.versi};"${r.namaRtm.replace(/"/g, "'")}";${new Date(r.mulai).toISOString().slice(0, 10)};${d.sumberFinal};${d.hashFinal}`);
    }
    zip.append(indeks.join("\n"), { name: "indeks.csv" });
    await zip.finalize();
  })().catch((e) => zip.destroy(e));
  return new Response(Readable.toWeb(pass) as ReadableStream, {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="paket-audit_${dari}_${sampai}.zip"` },
  });
});
