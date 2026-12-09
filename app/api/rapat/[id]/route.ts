import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { rapatInput } from "@/lib/validasi";
import { Rapat, User } from "@/models";
import { wibToDate } from "@/lib/time";
import { jendelaDefault } from "@/lib/presensi";
import { isAdminUnit, rapatUntuk } from "@/lib/rapat";
import { catat } from "@/lib/log";
import { bisaJadiNotulis } from "@/lib/hakakses";

/** Ubah identitas rapat: hanya admin unit, hanya saat Draft/Berlangsung. */
export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser(["admin"]);
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id);
  if (!isAdminUnit(u, r)) throw new HttpError(403, "Hanya admin unit.");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Identitas terkunci setelah diajukan review.");
  const b = rapatInput.parse(await req.json());
  const mulai = wibToDate(b.tanggal, b.jamMulai);
  const selesai = wibToDate(b.tanggal, b.jamSelesai);
  if (selesai <= mulai) throw new HttpError(400, "Jam selesai harus setelah jam mulai.");
  const [n, p] = await Promise.all([User.findById(b.notulisId), User.findById(b.penyetujuId)]);
  if (!n || !bisaJadiNotulis(n.roles) || !p?.roles.includes("penyetuju") || String(n.unitId) !== u.unitId || String(p.unitId) !== u.unitId) throw new HttpError(400, "Notulis/penyetuju tidak valid.");
  // FR-B2: jam QR yang diatur admin dipertahankan selama jam rapat tidak berubah.
  const jamSama = +new Date(r.mulai) === +mulai && +new Date(r.selesai) === +selesai;
  const pakaiKustom = jamSama && !!r.presensi?.jendelaKustom;
  const j = pakaiKustom ? { bukaAt: r.presensi!.bukaAt!, tutupAt: r.presensi!.tutupAt! } : jendelaDefault(mulai, selesai);
  await Rapat.updateOne(
    { _id: r._id, status: { $in: ["draft", "berlangsung"] } },
    {
      $set: {
        namaRtm: b.namaRtm, mulai, selesai, tempat: b.tempat, agenda: b.agenda, materi: b.materi,
        notulisId: n._id, penyetujuId: p._id, undangan: b.undangan.filter(Boolean), opsi: b.opsi,
        "presensi.bukaAt": j.bukaAt, "presensi.tutupAt": j.tutupAt, "presensi.jendelaKustom": pakaiKustom,
        ...(b.bukaRuang && r.status === "draft" ? { status: "berlangsung" } : {}),
      },
    },
  );
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "ubah", detail: "Identitas rapat diubah" });
  return ok({ id });
});
