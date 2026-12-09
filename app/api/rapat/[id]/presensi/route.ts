import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Rapat } from "@/models";
import { bolehEdit, isAdminUnit, rapatUntuk } from "@/lib/rapat";
import { tokenBase62 } from "@/lib/token";
import { catat } from "@/lib/log";
import { cekJendela, jendelaDefault } from "@/lib/presensi";
import { fmtWaktu } from "@/lib/time";

const input = z.discriminatedUnion("aksi", [
  z.object({ aksi: z.enum(["buka", "tutup", "auto", "ganti", "jadwal_default"]) }),
  // Waktu lokal WIB dari <input type="datetime-local">, mis. "2026-12-09T08:30"
  z.object({ aksi: z.literal("jadwal"), bukaAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/), tutupAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/) }),
]);
const wib = (s: string) => new Date(`${s}:00+07:00`);

/** Buka/tutup manual, kembali ke otomatis, ganti token QR, atau (admin) atur jam buka/tutup QR (FR-B2). */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  const b = input.parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id);
  if (!bolehEdit(u, r)) throw new HttpError(403, "Hanya admin atau notulis rapat.");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Presensi sudah dikunci.");

  if (b.aksi === "jadwal" || b.aksi === "jadwal_default") {
    if (!isAdminUnit(u, r)) throw new HttpError(403, "Hanya admin unit yang boleh mengatur jam QR presensi.");
    const j = b.aksi === "jadwal" ? { bukaAt: wib(b.bukaAt), tutupAt: wib(b.tutupAt) } : jendelaDefault(new Date(r.mulai), new Date(r.selesai));
    const galat = cekJendela(j.bukaAt, j.tutupAt, new Date(r.mulai), new Date(r.selesai));
    if (galat) throw new HttpError(400, galat);
    await Rapat.updateOne({ _id: r._id }, { $set: { "presensi.bukaAt": j.bukaAt, "presensi.tutupAt": j.tutupAt, "presensi.jendelaKustom": b.aksi === "jadwal" } });
    await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "presensi", detail: `Jam QR presensi ${b.aksi === "jadwal" ? "diatur" : "dikembalikan ke bawaan"}: ${fmtWaktu(j.bukaAt)} – ${fmtWaktu(j.tutupAt)} WIB` });
    return ok();
  }

  const aksi = b.aksi;
  const set: Record<string, unknown> = aksi === "ganti" ? { "presensi.token": tokenBase62(12) } : { "presensi.override": aksi };
  if (aksi === "buka" && r.status === "draft") set.status = "berlangsung";
  await Rapat.updateOne({ _id: r._id }, { $set: set });
  const label = { buka: "dibuka manual", tutup: "ditutup manual", auto: "kembali ke jadwal otomatis", ganti: "QR diganti (link lama tidak berlaku)" }[aksi];
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "presensi", detail: `Presensi ${label}` });
  return ok();
});
