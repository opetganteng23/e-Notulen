import Link from "next/link";
import { punya, requirePageUser } from "@/lib/auth";
import { Rapat, TindakLanjut, User, poinOf } from "@/models";
import { Badge, Card, PageHeader } from "@/components/ui";
import { scopeRapat } from "@/lib/rapat";
import { TENGGAT, cocokTenggat, statusTerkini } from "@/lib/tindak";
import { fmtTanggalPendek, fmtWaktu } from "@/lib/time";
import { UpdateTL } from "./UpdateTL";

export const metadata = { title: "Tindak lanjut" };

type SP = { status?: string; saya?: string; pic?: string; tenggat?: string };

export default async function TindakLanjutPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requirePageUser();
  const sp = await searchParams;
  const scope = await scopeRapat(u);
  const rapat = await Rapat.find({ ...scope, status: { $in: ["menunggu_ttd", "closed"] } }, { namaRtm: 1, mulai: 1, poin: 1, notulisId: 1, unitId: 1 }).sort({ mulai: -1 }).limit(200).lean();
  const semua = rapat.flatMap((r) => poinOf(r).map((p) => ({ r, p })));
  const poinIds = semua.map((x) => x.p._id);
  const [st, users, riwayat] = await Promise.all([
    statusTerkini(poinIds),
    User.find({ _id: { $in: semua.map((x) => x.p.pic?.userId).filter(Boolean) } }, { nama: 1 }).lean(),
    TindakLanjut.find({ poinId: { $in: poinIds } }).sort({ createdAt: -1 }).lean(),
  ]);
  const riwayatPer = new Map<string, typeof riwayat>();
  for (const t of riwayat) {
    const k = String(t.poinId);
    riwayatPer.set(k, [...(riwayatPer.get(k) ?? []), t]);
  }
  const all = semua.map(({ r, p }) => {
    const t = st.get(String(p._id));
    const pic = p.pic?.userId ? users.find((x) => String(x._id) === String(p.pic!.userId))?.nama ?? "" : p.pic?.nama ?? "";
    return { r, p, status: t?.status ?? p.status ?? "Open", catatan: t?.catatan ?? "", pic, picKey: p.pic?.userId ? `u:${p.pic.userId}` : pic ? `n:${pic.trim().toLowerCase()}` : "" };
  });
  const daftarPic = [...new Map(all.filter((x) => x.picKey).map((x) => [x.picKey, x.pic])).entries()].sort((a, b) => a[1].localeCompare(b[1], "id"));
  const now = new Date();
  let rows = all;
  if (sp.status) rows = rows.filter((x) => x.status === sp.status);
  if (sp.saya) rows = rows.filter((x) => String(x.p.pic?.userId) === u.id);
  if (sp.pic) rows = rows.filter((x) => x.picKey === sp.pic);
  if (sp.tenggat) rows = rows.filter((x) => cocokTenggat(x.p.target, x.status, sp.tenggat, now));
  rows.sort((a, b) => (a.status === "Selesai" ? 1 : 0) - (b.status === "Selesai" ? 1 : 0) || +new Date(a.p.target ?? 8.64e15) - +new Date(b.p.target ?? 8.64e15));
  const aktifFilter = !!(sp.status || sp.saya || sp.pic || sp.tenggat);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Tindak lanjut" subtitle="Poin notulensi lintas rapat. Status di PDF tetap seperti saat rapat; pembaruan dan bukti dicatat sebagai riwayat di sini." />
      <form method="get" className="mb-4 grid gap-2 rounded-md border border-slate-200 bg-white p-3 text-sm sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto_auto]">
        <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Status</span>
          <select name="status" defaultValue={sp.status ?? ""} className="field-input"><option value="">Semua status</option><option>Open</option><option>On Progress</option><option>Selesai</option></select>
        </label>
        <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">PIC</span>
          <select name="pic" defaultValue={sp.pic ?? ""} className="field-input"><option value="">Semua PIC</option>{daftarPic.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        </label>
        <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Tenggat</span>
          <select name="tenggat" defaultValue={sp.tenggat ?? ""} className="field-input"><option value="">Semua tenggat</option>{TENGGAT.map((t) => <option key={t.k} value={t.k}>{t.l}</option>)}</select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2"><input type="checkbox" name="saya" value="1" defaultChecked={!!sp.saya} /> PIC saya</label>
        <div className="flex gap-2 self-end">
          <button type="submit" className="inline-flex min-h-11 sm:min-h-10 items-center rounded-md bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark">Terapkan</button>
          {aktifFilter && <Link href="/tindak-lanjut" className="inline-flex min-h-11 sm:min-h-10 items-center rounded-md px-3 text-sm text-slate-600 hover:bg-slate-100">Reset</Link>}
        </div>
      </form>
      <Card title={`${rows.length} poin`}>
        {!rows.length ? (
          <div className="py-6 text-center text-sm text-slate-500">
            <p className="font-medium text-slate-700">{aktifFilter ? "Tidak ada poin yang cocok dengan filter." : "Belum ada poin tindak lanjut."}</p>
            <p className="mx-auto mt-1 max-w-xl">Poin muncul di sini setelah notulensi disetujui (status Menunggu TTD atau Closed).{sp.saya || sp.pic ? " Poin yang belum diberi PIC tidak ikut filter PIC; minta notulis mengisi kolom PIC di notulensi." : " Poin tanpa PIC tetap tampil dengan PIC kosong."}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map(({ r, p, status, catatan, pic }) => {
              const lewat = p.target && new Date(p.target) < now && status !== "Selesai";
              const bisa = String(p.pic?.userId) === u.id || String(r.notulisId) === u.id || (punya(u, "admin") && String(r.unitId) === u.unitId);
              const hist = riwayatPer.get(String(p._id)) ?? [];
              const nBukti = hist.filter((h) => h.buktiKey).length;
              return (
                <li key={String(p._id)} className="grid gap-2 py-3 md:grid-cols-[1fr_auto] md:items-start">
                  <div className="min-w-0">
                    <div className="font-medium">{p.topik || "(tanpa topik)"}</div>
                    <div className="text-sm text-slate-600">{p.rencanaTindakan}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <Badge tone={status === "Selesai" ? "green" : status === "On Progress" ? "blue" : "amber"}>{status}</Badge>
                      <span>PIC: {pic || <span className="font-medium text-amber-700">belum ditentukan</span>}</span>·<span className={lewat ? "font-medium text-red-600" : ""}>Target {p.target ? fmtTanggalPendek(p.target) : "-"}{lewat && " (lewat)"}</span>·<Link className="inline-flex min-h-11 items-center text-brand" href={`/rapat/${r._id}`}>{r.namaRtm}</Link>
                      {nBukti > 0 && <Badge tone="green">{nBukti} bukti</Badge>}
                    </div>
                    {catatan && <div className="mt-1 text-xs text-slate-600">Catatan terakhir: {catatan}</div>}
                    {hist.length > 0 && (
                      <details className="mt-1 text-xs">
                        <summary className="inline-flex min-h-11 cursor-pointer items-center text-slate-600 hover:text-brand">Riwayat ({hist.length})</summary>
                        <ol className="mt-1 space-y-1 border-l border-slate-200 pl-3">
                          {hist.map((h) => (
                            <li key={String(h._id)} className="text-slate-600">
                              <span className="text-slate-400">{fmtWaktu(h.createdAt)}</span> · <b>{h.status}</b> · {h.oleh}
                              {h.catatan && <> · {h.catatan}</>}
                              {h.buktiKey && <> · <a className="text-brand underline" href={`/api/file/bukti/${h._id}`} target="_blank" rel="noopener">{h.buktiNama || "bukti"}</a></>}
                            </li>
                          ))}
                        </ol>
                      </details>
                    )}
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
