import type { Types } from "mongoose";
import { TindakLanjut } from "@/models";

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
