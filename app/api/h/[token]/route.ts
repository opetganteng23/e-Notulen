import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { ok, route } from "@/lib/http";
import { statusPublik } from "@/lib/publik";

/** Status presensi untuk akun yang sedang login (QR hanya berguna setelah login). */
export const GET = route<{ token: string }>(async (_req, { params }) => {
  const u = await requireApiUser();
  const { token } = await params;
  await db();
  return ok(await statusPublik(token, u), { headers: { "Cache-Control": "no-store" } });
});
