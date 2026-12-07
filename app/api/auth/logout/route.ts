import { hapusSesi } from "@/lib/auth";
import { ok, route } from "@/lib/http";

export const POST = route(async () => {
  await hapusSesi();
  return ok();
});
