import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";
import { Kehadiran } from "@/models";
import { bolehDataPribadi, oid, rapatUntuk } from "@/lib/rapat";
import { bacaFile } from "@/lib/storage";

/** Gambar TTD peserta: hanya untuk peran berwenang (NFR-4). */
export const GET = route<{ hid: string }>(async (_req, { params }) => {
  const u = await requireApiUser();
  const { hid } = await params;
  await db();
  const h = await Kehadiran.findById(oid(hid)).lean();
  if (!h?.ttdKey) throw new HttpError(404, "Tidak ada tanda tangan.");
  const r = await rapatUntuk(u, String(h.rapatId));
  if (!bolehDataPribadi(u, r)) throw new HttpError(403, "Tanda tangan peserta hanya bisa dilihat admin, notulis, penyetuju, dan auditor.");
  return new Response(new Uint8Array(await bacaFile(h.ttdKey)), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600" } });
});
