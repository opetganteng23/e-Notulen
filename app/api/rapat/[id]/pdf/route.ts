import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";
import { DokumenFinal } from "@/models";
import { rapatUntuk } from "@/lib/rapat";
import { bacaFile } from "@/lib/storage";

/** Unduh PDF tersimpan (selalu file yang sama untuk versi yang sama, FR-E5). ?versi=1&jenis=final|draft|upload */
export const GET = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id);
  const url = new URL(req.url);
  const versi = Number(url.searchParams.get("versi") || r.versiAktif);
  const jenis = url.searchParams.get("jenis") || "final";
  const dok = await DokumenFinal.findOne({ rapatId: r._id, versi }).lean();
  if (!dok) throw new HttpError(404, "PDF versi ini belum dibuat.");
  const key = jenis === "draft" ? dok.pdfDraftKey : jenis === "upload" ? dok.uploadTtd?.key : dok.pdfFinalKey ?? dok.pdfDraftKey;
  if (!key) throw new HttpError(404, "File tidak tersedia.");
  const final = jenis !== "draft" && jenis !== "upload" && !!dok.pdfFinalKey;
  const nama = `${dok.nomorDokumen.replace(/\//g, "-")}_v${versi}${final ? "_ttd" : jenis === "upload" ? "_upload" : ""}.pdf`;
  const buf = await bacaFile(key);
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${url.searchParams.get("dl") ? "attachment" : "inline"}; filename="${nama}"`, "Cache-Control": "private, no-store" },
  });
});
