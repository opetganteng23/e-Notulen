import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Rapat } from "@/models";
import { bolehEdit, rapatUntuk } from "@/lib/rapat";
import { tokenBase62 } from "@/lib/token";
import { catat } from "@/lib/log";

/** Buka/tutup manual, kembali ke otomatis, atau ganti token QR. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  const { aksi } = z.object({ aksi: z.enum(["buka", "tutup", "auto", "ganti"]) }).parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id);
  if (!bolehEdit(u, r)) throw new HttpError(403, "Hanya admin atau notulis rapat.");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Presensi sudah dikunci.");
  const set: Record<string, unknown> = aksi === "ganti" ? { "presensi.token": tokenBase62(12) } : { "presensi.override": aksi };
  if (aksi === "buka" && r.status === "draft") set.status = "berlangsung";
  await Rapat.updateOne({ _id: r._id }, { $set: set });
  const label = { buka: "dibuka manual", tutup: "ditutup manual", auto: "kembali ke jadwal otomatis", ganti: "QR diganti (link lama tidak berlaku)" }[aksi];
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "presensi", detail: `Presensi ${label}` });
  return ok();
});
