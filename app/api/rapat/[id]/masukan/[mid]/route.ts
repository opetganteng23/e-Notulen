import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Masukan } from "@/models";
import { oid, rapatUntuk } from "@/lib/rapat";
import { catat } from "@/lib/log";

/** Notulis atau admin menerima atau menolak masukan peserta. */
export const PATCH = route<{ id: string; mid: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id, mid } = await params;
  const b = z.object({ status: z.enum(["diterima", "ditolak"]), catatan: z.string().max(500).default("") }).parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id, "edit");
  const m = await Masukan.findOne({ _id: oid(mid), rapatId: r._id });
  if (!m) throw new HttpError(404, "Masukan tidak ditemukan.");
  m.status = b.status;
  m.catatanNotulis = b.catatan;
  await m.save();
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "masukan", detail: `Masukan peserta ${b.status}${m.poinNo ? ` (poin ${m.poinNo})` : ""}` });
  return ok();
});
