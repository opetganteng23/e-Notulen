import { db } from "@/lib/db";
import { ok, route } from "@/lib/http";
import { statusPublik } from "@/lib/publik";

export const GET = route<{ token: string }>(async (_req, { params }) => {
  const { token } = await params;
  await db();
  return ok(await statusPublik(token), { headers: { "Cache-Control": "no-store" } });
});
