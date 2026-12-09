import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { bolehEdit, rapatUntuk } from "@/lib/rapat";
import { unggahTtdBasah } from "@/lib/sign/flow";
import type { Types } from "@/lib/odm";

/** Jalur TTD basah (opsional): notulis/admin unggah PDF bertanda tangan. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id);
  if (!bolehEdit(u, r)) throw new HttpError(403, "Hanya notulis rapat atau admin.");
  if (r.status !== "menunggu_ttd") throw new HttpError(409, "Rapat tidak menunggu tanda tangan.");
  const fd = await req.formData();
  const f = fd.get("file");
  if (!(f instanceof File)) throw new HttpError(400, "File tidak ada.");
  if (f.size > 4 * 1024 * 1024) throw new HttpError(413, "File terlalu besar (maks. 4 MB).");
  const cek = await unggahTtdBasah(r._id as Types.ObjectId, r.versiAktif, { bytes: Buffer.from(await f.arrayBuffer()), nama: f.name.replace(/[^\w.\- ]/g, "_").slice(-100) }, u);
  return ok({ cek });
});
