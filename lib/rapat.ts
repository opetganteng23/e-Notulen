import { Types } from "@/lib/odm";
import { HttpError } from "@/lib/http";
import { punya, type SessionUser } from "@/lib/auth";
import { Rapat, Kehadiran, Lampiran } from "@/models";

export function oid(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new HttpError(404, "Data tidak ditemukan.");
  return new Types.ObjectId(id);
}

export type RapatLean = NonNullable<Awaited<ReturnType<typeof ambilRapat>>>;
export async function ambilRapat(id: string) {
  return Rapat.findById(oid(id)).lean();
}

/** Hak lihat: auditor semua unit; peran lain hanya unitnya sendiri. */
export function bolehLihat(u: SessionUser, r: { unitId: unknown; notulisId: unknown; penyetujuId: unknown }) {
  if (punya(u, "auditor")) return true;
  return String(r.unitId) === u.unitId && punya(u, "admin", "notulis", "penyetuju", "pic");
}
export function isNotulis(u: SessionUser, r: { notulisId: unknown }) {
  return String(r.notulisId) === u.id;
}
export function isPenyetuju(u: SessionUser, r: { penyetujuId: unknown }) {
  return String(r.penyetujuId) === u.id;
}
export function isAdminUnit(u: SessionUser, r: { unitId: unknown }) {
  return punya(u, "admin") && String(r.unitId) === u.unitId;
}
/**
 * NFR-4: data pribadi peserta (NIP/ID lengkap, email, gambar TTD) hanya untuk peran yang berwenang:
 * admin unit, notulis & penyetuju rapat ini, dan auditor. Peran lain (mis. PIC) melihat nama, jabatan, unit, jam.
 */
export function bolehDataPribadi(u: SessionUser, r: { unitId: unknown; notulisId: unknown; penyetujuId: unknown }) {
  return punya(u, "auditor") || isAdminUnit(u, r) || isNotulis(u, r) || isPenyetuju(u, r);
}
/** Samarkan NIP/ID: sisakan 2 karakter awal dan 2 akhir. */
export function samarkanId(s: string | null | undefined) {
  const v = (s ?? "").trim();
  if (!v) return "";
  if (v.length <= 4) return "•".repeat(v.length);
  return v.slice(0, 2) + "•".repeat(Math.min(v.length - 4, 8)) + v.slice(-2);
}

/** Boleh mengubah isi (notulensi, foto, peserta manual): notulis rapat atau admin unit. */
export function bolehEdit(u: SessionUser, r: { unitId: unknown; notulisId: unknown }) {
  return isNotulis(u, r) || isAdminUnit(u, r);
}

export async function rapatUntuk(u: SessionUser, id: string, mode: "lihat" | "edit" = "lihat") {
  const r = await ambilRapat(id);
  if (!r) throw new HttpError(404, "Rapat tidak ditemukan.");
  if (!bolehLihat(u, r)) throw new HttpError(403, "Anda tidak punya akses ke rapat ini.");
  if (mode === "edit" && !bolehEdit(u, r)) throw new HttpError(403, "Hanya notulis rapat atau admin yang boleh mengubah.");
  return r;
}

export async function hitungBukti(rapatId: Types.ObjectId) {
  const [hadir, foto] = await Promise.all([
    Kehadiran.countDocuments({ rapatId, dihapus: null }),
    Lampiran.countDocuments({ rapatId, jenis: "foto" }),
  ]);
  return { hadir, foto };
}

export function checklist(r: { namaRtm?: string; mulai?: unknown; notulisId?: unknown; penyetujuId?: unknown; poin?: { topik?: string; pic?: { userId?: unknown; nama?: string } }[] }, c: { hadir: number; foto: number }) {
  const poin = r.poin ?? [];
  const tanpaPic = poin.map((p, i) => ({ i, p })).filter(({ p }) => !p.pic?.userId && !p.pic?.nama?.trim());
  return [
    { label: "Identitas rapat lengkap", ok: !!(r.namaRtm && r.mulai) },
    { label: `${poin.length} poin notulensi (min. 1)`, ok: poin.length > 0 && poin.every((p) => (p.topik ?? "").trim()) },
    { label: `${c.hadir} peserta hadir (min. 1)`, ok: c.hadir > 0 },
    { label: `${c.foto} foto kegiatan (min. 1)`, ok: c.foto > 0 },
    { label: "Notulis & penyetuju terisi", ok: !!(r.notulisId && r.penyetujuId) },
    { label: tanpaPic.length ? `PIC poin ${tanpaPic.map((x) => x.i + 1).join(", ")} belum diisi` : "Semua poin punya PIC", ok: tanpaPic.length === 0 },
  ];
}
