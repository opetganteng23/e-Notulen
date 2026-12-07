import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";
import { Lampiran } from "@/models";
import { oid, rapatUntuk } from "@/lib/rapat";
import { bacaFile } from "@/lib/storage";

export const GET = route<{ lid: string }>(async (_req, { params }) => {
  const u = await requireApiUser();
  const { lid } = await params;
  await db();
  const l = await Lampiran.findById(oid(lid)).lean();
  if (!l) throw new HttpError(404, "File tidak ditemukan.");
  await rapatUntuk(u, String(l.rapatId));
  const buf = await bacaFile(l.key);
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": l.mime ?? "application/octet-stream", "Content-Disposition": `inline; filename="${encodeURIComponent(l.namaFile ?? "file")}"`, "Cache-Control": "private, max-age=3600" },
  });
});
