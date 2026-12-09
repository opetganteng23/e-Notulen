import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { rapatInput } from "@/lib/validasi";
import { Rapat, Unit, User } from "@/models";
import { wibToDate } from "@/lib/time";
import { jendelaDefault } from "@/lib/presensi";
import { tokenBase62 } from "@/lib/token";
import { catat } from "@/lib/log";
import { bisaJadiNotulis } from "@/lib/hakakses";

export const POST = route(async (req) => {
  const u = await requireApiUser(["admin"]);
  const b = rapatInput.parse(await req.json());
  await db();
  const mulai = wibToDate(b.tanggal, b.jamMulai);
  const selesai = wibToDate(b.tanggal, b.jamSelesai);
  if (selesai <= mulai) throw new HttpError(400, "Jam selesai harus setelah jam mulai.");
  const [n, p, unit] = await Promise.all([User.findById(b.notulisId), User.findById(b.penyetujuId), Unit.findById(u.unitId, { surveyPertanyaan: 1 }).lean()]);
  if (!n || !bisaJadiNotulis(n.roles) || String(n.unitId) !== u.unitId) throw new HttpError(400, "Notulis tidak valid.");
  if (!p?.roles.includes("penyetuju") || String(p.unitId) !== u.unitId) throw new HttpError(400, "Penyetuju tidak valid.");
  const r = await Rapat.create({
    unitId: u.unitId,
    namaRtm: b.namaRtm,
    mulai,
    selesai,
    tempat: b.tempat,
    agenda: b.agenda,
    materi: b.materi,
    notulisId: n._id,
    penyetujuId: p._id,
    undangan: b.undangan.filter(Boolean),
    opsi: b.opsi,
    surveyLabel: unit?.surveyPertanyaan ?? [],
    status: b.bukaRuang ? "berlangsung" : "draft",
    presensi: { token: tokenBase62(12), ...jendelaDefault(mulai, selesai), override: "auto" },
    dibuatOleh: u.id,
  });
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "buat", detail: `Rapat dibuat${b.bukaRuang ? " dan ruang rapat dibuka" : " (draft)"}` });
  return ok({ id: String(r._id) });
});
