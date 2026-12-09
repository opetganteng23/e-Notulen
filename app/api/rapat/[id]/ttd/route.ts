import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { clientIp, HttpError, ok, route } from "@/lib/http";
import { rapatUntuk } from "@/lib/rapat";
import { cobaSelesaikan, tandaTangani, tolakTtd } from "@/lib/sign/flow";
import { isAdminUnit, bolehEdit } from "@/lib/rapat";
import type { Types } from "@/lib/odm";
import { DokumenFinal } from "@/models";
import { sha256 } from "@/lib/token";

export const maxDuration = 60;

/** Tanda tangani / tolak. Wajib login sebagai penanda tangan yang dituju. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  const b = z.object({ aksi: z.enum(["setuju", "tolak", "proses_ulang"]), setuju: z.boolean().optional(), alasan: z.string().max(1000).default(""), token: z.string().max(100).optional() }).parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id);
  const dok = await DokumenFinal.findOne({ rapatId: r._id, versi: r.versiAktif, status: "menunggu_ttd" });
  if (!dok) throw new HttpError(409, "Tidak ada dokumen yang menunggu tanda tangan.");
  // Bila datang dari link email, token harus cocok dengan penanda tangan yang login.
  if (b.token) {
    const s = dok.signers.find((x: { tokenHash?: string | null }) => x.tokenHash === sha256(b.token!));
    if (!s || String(s.userId) !== u.id) throw new HttpError(403, "Link tanda tangan ini bukan untuk akun Anda.");
  }
  if (b.aksi === "proses_ulang") {
    if (!isAdminUnit(u, r) && !bolehEdit(u, r)) throw new HttpError(403, "Hanya admin atau notulis.");
    if (!dok.signers.every((x: { status: string }) => x.status === "signed")) throw new HttpError(409, "Tanda tangan belum lengkap.");
    if (!(await cobaSelesaikan(dok._id as Types.ObjectId))) throw new HttpError(500, "PDF final masih gagal dibuat. Periksa konfigurasi sertifikat (SIGNING_P12_BASE64).");
    return ok();
  }
  if (b.aksi === "tolak") await tolakTtd(String(dok._id), u, b.alasan);
  else {
    if (!b.setuju) throw new HttpError(400, "Centang pernyataan persetujuan dulu.");
    await tandaTangani(String(dok._id), u, { ip: clientIp(req), ua: req.headers.get("user-agent") ?? "" });
  }
  return ok();
});
