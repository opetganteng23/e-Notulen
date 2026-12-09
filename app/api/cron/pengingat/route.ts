import { timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { HttpError, ok, route } from "@/lib/http";
import { Kehadiran, Pengingat, Rapat, User, poinOf } from "@/models";
import { kunciPengingat, statusTerkini } from "@/lib/tindak";
import { appUrl, kirimEmail } from "@/lib/mail";
import { fmtTanggal } from "@/lib/time";
import { catat } from "@/lib/log";

function izin(req: Request) {
  const s = process.env.CRON_SECRET;
  if (!s) throw new HttpError(503, "CRON_SECRET belum diatur.");
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${s}`);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(401, "Tidak berhak.");
}

/**
 * Pengingat email ke PIC (FR-G3): dijalankan harian oleh Vercel Cron (lihat vercel.json).
 * Mengirim satu email per PIC berisi poin yang jatuh tempo ≤ 3 hari atau sudah lewat target (diulang tiap 7 hari).
 * Alamat email: akun pengguna (PIC internal), lalu email yang diketik notulis, lalu email peserta di daftar hadir.
 */
export const GET = route(async (req) => {
  izin(req);
  await db();
  const now = new Date();
  const rapat = await Rapat.find({ status: { $in: ["menunggu_ttd", "closed"] }, "poin.target": { $ne: null } }, { namaRtm: 1, poin: 1 }).lean();
  const semua = rapat.flatMap((r) => poinOf(r).filter((p) => p.target).map((p) => ({ r, p })));
  const st = await statusTerkini(semua.map((x) => x.p._id));
  const userIds = semua.map((x) => x.p.pic?.userId).filter(Boolean);
  const users = new Map((await User.find({ _id: { $in: userIds }, aktif: true }, { nama: 1, email: 1 }).lean()).map((x) => [String(x._id), x]));
  // PIC yang dipilih dari daftar hadir: pakai email yang diisi peserta saat check-in (bila ada).
  const hadirIds = semua.map((x) => x.p.pic?.kehadiranId).filter(Boolean);
  const hadir = new Map((await Kehadiran.find({ _id: { $in: hadirIds }, dihapus: null }, { nama: 1, email: 1 }).lean()).map((x) => [String(x._id), x]));

  type Item = { poinId: unknown; kunci: string; teks: string };
  const perPic = new Map<string, { nama: string; items: Item[] }>();
  for (const { r, p } of semua) {
    const status = st.get(String(p._id))?.status ?? p.status ?? "Open";
    const kunci = kunciPengingat(p.target, status, now);
    if (!kunci) continue;
    if (await Pengingat.exists({ poinId: p._id, kunci })) continue;
    const usr = p.pic?.userId ? users.get(String(p.pic.userId)) : null;
    const hd = p.pic?.kehadiranId ? hadir.get(String(p.pic.kehadiranId)) : null;
    const email = (usr?.email || p.pic?.email || hd?.email || "").trim().toLowerCase();
    if (!email) continue;
    const label = kunci === "menjelang" ? "jatuh tempo" : "LEWAT TARGET";
    const teks = `- [${label}] ${p.topik || "(tanpa topik)"}, target ${fmtTanggal(p.target!)}, status ${status}\n  Rencana: ${p.rencanaTindakan || "-"}\n  Rapat: ${r.namaRtm}`;
    const g = perPic.get(email) ?? { nama: usr?.nama || p.pic?.nama || hd?.nama || "", items: [] as Item[] };
    g.items.push({ poinId: p._id, kunci, teks });
    perPic.set(email, g);
  }

  let terkirim = 0;
  for (const [email, g] of perPic) {
    const body = `Yth. ${g.nama || "Bapak/Ibu"},\n\nBerikut poin tindak lanjut RTM yang menjadi tanggung jawab Anda dan perlu diperbarui:\n\n${g.items.map((i) => i.teks).join("\n\n")}\n\nPerbarui status dan unggah bukti di: ${appUrl("/tindak-lanjut?saya=1")}\n\nEmail ini dikirim otomatis oleh e-Notulen AILO.`;
    const lewat = g.items.some((i) => i.kunci !== "menjelang");
    await kirimEmail(email, `${lewat ? "[Lewat target] " : ""}Pengingat tindak lanjut RTM (${g.items.length} poin)`, body);
    // Dicatat walau SMTP belum diatur (email masuk log server), agar tidak menumpuk saat SMTP diaktifkan.
    for (const i of g.items) await Pengingat.updateOne({ poinId: i.poinId, kunci: i.kunci }, { $setOnInsert: { ke: email } }, { upsert: true });
    terkirim++;
  }
  if (terkirim) await catat({ aktor: "sistem", aksi: "pengingat_tl", detail: `Pengingat tindak lanjut dikirim ke ${terkirim} PIC` });
  return ok({ pic: terkirim, poin: [...perPic.values()].reduce((s, g) => s + g.items.length, 0) });
});
