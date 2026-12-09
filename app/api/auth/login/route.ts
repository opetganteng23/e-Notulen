import { z } from "zod";
import { db } from "@/lib/db";
import { User } from "@/models";
import { buatSesi, cekPassword } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { batasLajuBersama } from "@/lib/laju";

export const POST = route(async (req) => {
  const b = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(await req.json());
  await db();
  if (!(await batasLajuBersama(`login:${b.email.toLowerCase()}`, 8, 5 * 60_000))) throw new HttpError(429, "Terlalu banyak percobaan. Coba lagi 5 menit lagi.");
  const u = await User.findOne({ email: b.email.toLowerCase(), aktif: true });
  if (!u || !(await cekPassword(b.password, u.passwordHash))) throw new HttpError(401, "Email atau kata sandi salah.");
  await buatSesi(String(u._id));
  return ok();
});
