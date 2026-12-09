import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { isAdminUnit, rapatUntuk } from "@/lib/rapat";
import { verifikasiUpload } from "@/lib/sign/flow";
import type { Types } from "@/lib/odm";

export const POST = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser(["admin"]);
  const { id } = await params;
  const b = z.object({ terima: z.boolean(), catatan: z.string().max(1000).default("") }).parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id);
  if (!isAdminUnit(u, r)) throw new HttpError(403, "Hanya admin unit yang memverifikasi.");
  if (!b.terima && !b.catatan.trim()) throw new HttpError(400, "Alasan penolakan wajib diisi.");
  await verifikasiUpload(r._id as Types.ObjectId, r.versiAktif, b.terima, b.catatan, u);
  return ok();
});
