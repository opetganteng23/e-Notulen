import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";
import { DokumenFinal } from "@/models";
import { bolehDataPribadi, rapatUntuk } from "@/lib/rapat";
import { catat } from "@/lib/log";
import { bacaFile } from "@/lib/storage";

/**
 * Unduh PDF tersimpan (selalu file yang sama untuk versi yang sama, FR-E5). ?versi=1&jenis=final|draft|upload
 * NFR-4: PDF risalah memuat NIP lengkap dan tanda tangan peserta, jadi hanya admin unit, notulis & penyetuju
 * rapat ini, dan auditor yang boleh membuka. PIC memantau tugasnya lewat halaman Tindak lanjut.
 */
export const GET = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id);
  if (!bolehDataPribadi(u, r)) throw new HttpError(403, "PDF risalah memuat NIP dan tanda tangan peserta, jadi hanya bisa dibuka admin, notulis, penyetuju, dan auditor.");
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
  if (url.searchParams.get("dl")) await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "unduh_pdf", detail: `Mengunduh PDF ${dok.nomorDokumen} v${versi}${final ? " (bertanda tangan)" : jenis === "upload" ? " (upload TTD)" : " (draft)"}` });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${url.searchParams.get("dl") ? "attachment" : "inline"}; filename="${nama}"`, "Cache-Control": "private, no-store" },
  });
});
