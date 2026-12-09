import { db } from "@/lib/db";
import { hashPassword, requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { User } from "@/models";
import { userInput } from "@/lib/validasi";
import { tolakAuditorBaru } from "@/lib/hakakses";


export const POST = route(async (req) => {
  const u = await requireApiUser(["admin"]);
  const b = userInput.parse(await req.json());
  tolakAuditorBaru(b.roles, []);
  if (!b.password) throw new HttpError(400, "Kata sandi awal wajib (min. 8 karakter).");
  await db();
  try {
    await User.create({ ...b, email: b.email.toLowerCase(), nip: b.nip || null, unitId: u.unitId, passwordHash: await hashPassword(b.password) });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new HttpError(409, "Email sudah terdaftar.");
    throw e;
  }
  return ok();
});
