import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { ok, route } from "@/lib/http";
import { rapatUntuk } from "@/lib/rapat";
import { transisi } from "@/lib/status";

export const maxDuration = 120; // Setujui merender PDF dengan Chromium

export const POST = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  const b = z.object({ aksi: z.enum(["buka", "ajukan_review", "kembalikan", "setujui", "buka_revisi"]), catatan: z.string().max(2000).default("") }).parse(await req.json());
  await db();
  await rapatUntuk(u, id);
  await transisi(id, b.aksi, u, b.catatan);
  return ok();
});
