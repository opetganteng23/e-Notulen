import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { ok, route } from "@/lib/http";
import { Unit } from "@/models";
import { catat } from "@/lib/log";

/** FR-I8: admin mengubah template 5 pertanyaan survey untuk unitnya. Berlaku untuk rapat yang dibuat sesudahnya. */
export const PUT = route(async (req) => {
  const u = await requireApiUser(["admin"]);
  const { pertanyaan } = z.object({ pertanyaan: z.array(z.string().trim().max(120)).length(5) }).parse(await req.json());
  await db();
  const simpan = pertanyaan.every((x) => !x) ? [] : pertanyaan;
  await Unit.updateOne({ _id: u.unitId }, { $set: { surveyPertanyaan: simpan } });
  await catat({ userId: u.id, aktor: u.nama, aksi: "template_survey", detail: simpan.length ? `Pertanyaan survei diubah: ${simpan.join(" | ")}` : "Pertanyaan survei dikembalikan ke bawaan" });
  return ok();
});
