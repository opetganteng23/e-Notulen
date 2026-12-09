import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";
import { TindakLanjut } from "@/models";
import { oid, rapatUntuk } from "@/lib/rapat";
import { bacaFile } from "@/lib/storage";

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** File bukti tindak lanjut (FR-G2): siapa pun yang boleh melihat rapatnya. */
export const GET = route<{ tid: string }>(async (_req, { params }) => {
  const u = await requireApiUser();
  const { tid } = await params;
  await db();
  const t = await TindakLanjut.findById(oid(tid)).lean();
  if (!t?.buktiKey) throw new HttpError(404, "Bukti tidak ditemukan.");
  await rapatUntuk(u, String(t.rapatId));
  const nama = t.buktiNama ?? "bukti";
  const ext = nama.split(".").pop()?.toLowerCase() ?? "";
  const mime = MIME[ext] ?? "application/octet-stream";
  const inline = mime === "application/pdf" || mime.startsWith("image/");
  return new Response(new Uint8Array(await bacaFile(t.buktiKey)), {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(nama)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
});
