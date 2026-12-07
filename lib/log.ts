import { Log } from "@/models";
import type { Types } from "mongoose";

export async function catat(p: { rapatId?: Types.ObjectId | string | null; userId?: Types.ObjectId | string | null; aktor: string; aksi: string; detail?: string }) {
  await Log.create({ rapatId: p.rapatId ?? null, userId: p.userId ?? null, aktor: p.aktor, aksi: p.aksi, detail: p.detail ?? "" });
}
