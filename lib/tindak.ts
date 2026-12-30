import type { Types } from "@/lib/odm";
import { TindakLanjut } from "@/models";
import { sisaHari } from "@/lib/time";

/** Status terkini tiap poin: entri tindakLanjut terakhir, atau status saat rapat. */
export async function statusTerkini(poinIds: Types.ObjectId[]) {
  if (!poinIds.length) return new Map<string, { status: string; at: Date; catatan: string }>();
  const rows = await TindakLanjut.aggregate([
    { $match: { poinId: { $in: poinIds } } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: "$poinId", status: { $first: "$status" }, at: { $first: "$createdAt" }, catatan: { $first: "$catatan" } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { status: r.status as string, at: r.at as Date, catatan: r.catatan as string }]));
}

export const TENGGAT = [
  { k: "lewat", l: "Lewat target" },
  { k: "7", l: "Jatuh tempo ≤ 7 hari" },
  { k: "30", l: "Jatuh tempo ≤ 30 hari" },
  { k: "tanpa", l: "Tanpa target" },
] as const;

/** Filter tenggat (FR-G1). Poin Selesai tidak dihitung lewat/jatuh tempo. */
export function cocokTenggat(target: Date | string | null | undefined, status: string, tenggat: string | undefined, now = new Date()) {
  if (!tenggat) return true;
  if (tenggat === "tanpa") return !target;
  if (!target || status === "Selesai") return false;
  const t = new Date(target).getTime();
  if (tenggat === "lewat") return t < now.getTime();
  const hari = Number(tenggat);
  if (!Number.isFinite(hari)) return true;
  return t >= now.getTime() && t <= now.getTime() + hari * 864e5;
}

export const PENGINGAT_HARI_SEBELUM = 3;

/**
 * Kunci pengingat email (FR-G3) untuk satu poin pada waktu `now`, atau null bila belum perlu.
 * "menjelang": target dalam ≤ 3 hari ke depan (sekali). "lewat:N": sudah lewat target, diulang tiap 7 hari (N = minggu ke-).
 */
export function kunciPengingat(target: Date | string | null | undefined, status: string, now = new Date()) {
  if (!target || status === "Selesai") return null;
  const t = new Date(target).getTime();
  const selisih = t - now.getTime();
  if (selisih >= 0) return selisih <= PENGINGAT_HARI_SEBELUM * 864e5 ? "menjelang" : null;
  // Target disimpan sebagai awal hari; dianggap lewat setelah hari target berakhir.
  const lewatMs = -selisih - 864e5;
  if (lewatMs < 0) return "menjelang";
  return `lewat:${Math.floor(lewatMs / (7 * 864e5))}`;
}

/** Kelompok tenggat di halaman Tindak lanjut, dihitung per hari kalender WIB (target hari ini belum lewat). */
export const KELOMPOK_TENGGAT = [
  { k: "lewat", l: "Lewat target", judul: "Lewat target" },
  { k: "7", l: "7 hari", judul: "Jatuh tempo dalam 7 hari" },
  { k: "30", l: "8 sampai 30 hari", judul: "Jatuh tempo 8 sampai 30 hari lagi" },
  { k: "lama", l: "Lebih lama", judul: "Lebih dari 30 hari lagi" },
  { k: "tanpa", l: "Tanpa target", judul: "Belum ada target" },
  { k: "selesai", l: "Selesai", judul: "Selesai" },
] as const;
export type KelompokTenggat = (typeof KELOMPOK_TENGGAT)[number]["k"];
export function kelompokTenggat(target: Date | string | null | undefined, status: string, now = new Date()): KelompokTenggat {
  if (status === "Selesai") return "selesai";
  if (!target) return "tanpa";
  const h = sisaHari(target, now);
  return h < 0 ? "lewat" : h <= 7 ? "7" : h <= 30 ? "30" : "lama";
}
