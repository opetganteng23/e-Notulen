import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { bolehEdit, rapatUntuk } from "@/lib/rapat";
import { aturPosisi } from "@/lib/sign/flow";
import { DokumenFinal } from "@/models";

/** Kunci / buka kunci posisi kotak TTD (langkah 1 alur AILO E-Sign, sebelum stempel). */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  const b = z
    .object({
      signerId: z.string().min(1),
      aksi: z.enum(["kunci", "buka"]),
      posisi: z.object({ page: z.number().int().min(1), posX: z.number().min(0).max(2000), posY: z.number().min(0).max(3000), size: z.number().min(1).max(1000) }).nullable().default(null),
    })
    .parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id);
  const dok = await DokumenFinal.findOne({ rapatId: r._id, versi: r.versiAktif, status: "menunggu_ttd" }, { _id: 1 }).lean();
  if (!dok) throw new HttpError(409, "Tidak ada dokumen yang menunggu tanda tangan.");
  await aturPosisi(String(dok._id), b.signerId, u, b.aksi, b.posisi, bolehEdit(u, r));
  return ok();
});
