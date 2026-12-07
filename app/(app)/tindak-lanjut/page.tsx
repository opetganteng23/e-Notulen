import Link from "next/link";
import { Types } from "mongoose";
import { punya, requirePageUser } from "@/lib/auth";
import { Rapat, User, poinOf } from "@/models";
import { Badge, Card, PageHeader } from "@/components/ui";
import { statusTerkini } from "@/lib/tindak";
import { fmtTanggalPendek } from "@/lib/time";
import { UpdateTL } from "./UpdateTL";

export const metadata = { title: "Tindak lanjut" };

export default async function TindakLanjutPage({ searchParams }: { searchParams: Promise<{ status?: string; saya?: string }> }) {
  const u = await requirePageUser();
  const sp = await searchParams;
  const scope: Record<string, unknown> = punya(u, "auditor") ? {} : { unitId: new Types.ObjectId(u.unitId) };
  const rapat = await Rapat.find({ ...scope, status: { $in: ["menunggu_ttd", "closed"] } }, { namaRtm: 1, mulai: 1, poin: 1, notulisId: 1, unitId: 1 }).sort({ mulai: -1 }).limit(200).lean();
  const semua = rapat.flatMap((r) => poinOf(r).map((p) => ({ r, p })));
  const st = await statusTerkini(semua.map((x) => x.p._id));
  const users = await User.find({ _id: { $in: semua.map((x) => x.p.pic?.userId).filter(Boolean) } }, { nama: 1 }).lean();
  let rows = semua.map(({ r, p }) => {
    const t = st.get(String(p._id));
    return { r, p, status: t?.status ?? p.status ?? "Open", catatan: t?.catatan ?? "", pic: p.pic?.userId ? users.find((x) => String(x._id) === String(p.pic!.userId))?.nama ?? "" : p.pic?.nama ?? "" };
  });
  if (sp.status) rows = rows.filter((x) => x.status === sp.status);
  if (sp.saya) rows = rows.filter((x) => String(x.p.pic?.userId) === u.id);
  rows.sort((a, b) => (a.status === "Selesai" ? 1 : 0) - (b.status === "Selesai" ? 1 : 0) || +new Date(a.p.target ?? 8.64e15) - +new Date(b.p.target ?? 8.64e15));
  const f = (q: Record<string, string>) => `/tindak-lanjut?${new URLSearchParams(q).toString()}`;
  const now = new Date();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Tindak lanjut" subtitle="Poin notulensi lintas rapat. Status di PDF tetap seperti saat rapat; pembaruan dicatat sebagai riwayat di sini." />
      <div className="scroll-x mb-4 flex gap-2 text-sm">
        {[{ l: "Semua", q: {} }, { l: "Open", q: { status: "Open" } }, { l: "On Progress", q: { status: "On Progress" } }, { l: "Selesai", q: { status: "Selesai" } }, { l: "PIC saya", q: { saya: "1" } }].map((x) => (
          <Link key={x.l} href={f(x.q as Record<string, string>)} className="whitespace-nowrap rounded-full border border-slate-300 bg-white px-3 py-1.5 hover:border-brand">{x.l}</Link>
        ))}
      </div>
      <Card>
        {!rows.length ? <p className="py-6 text-center text-sm text-slate-500">Tidak ada poin.</p> : (
          <ul className="divide-y divide-slate-100">
            {rows.map(({ r, p, status, catatan, pic }) => {
              const lewat = p.target && new Date(p.target) < now && status !== "Selesai";
              const bisa = String(p.pic?.userId) === u.id || String(r.notulisId) === u.id || (punya(u, "admin") && String(r.unitId) === u.unitId);
              return (
                <li key={String(p._id)} className="grid gap-2 py-3 md:grid-cols-[1fr_auto] md:items-start">
                  <div className="min-w-0">
                    <div className="font-medium">{p.topik || "(tanpa topik)"}</div>
                    <div className="text-sm text-slate-600">{p.rencanaTindakan}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <Badge tone={status === "Selesai" ? "green" : status === "On Progress" ? "blue" : "amber"}>{status}</Badge>
                      <span>PIC: {pic || "-"}</span>·<span className={lewat ? "font-medium text-red-600" : ""}>Target {p.target ? fmtTanggalPendek(p.target) : "-"}{lewat && " (lewat)"}</span>·<Link className="text-brand" href={`/rapat/${r._id}`}>{r.namaRtm}</Link>
                    </div>
                    {catatan && <div className="mt-1 text-xs text-slate-600">Catatan terakhir: {catatan}</div>}
                  </div>
                  {bisa && <UpdateTL rapatId={String(r._id)} poinId={String(p._id)} status={status} />}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
