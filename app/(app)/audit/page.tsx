import Link from "next/link";
import { Types } from "@/lib/odm";
import { punya, requirePageUser } from "@/lib/auth";
import { DokumenFinal, Rapat, Unit, poinOf } from "@/models";
import { Button, Card, LinkButton, PageHeader, StatusBadge } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { dateToWibYmd, fmtTanggalPendek, wibToDate } from "@/lib/time";
import { statusTerkini } from "@/lib/tindak";
import { scopeRapat } from "@/lib/rapat";

export const metadata = { title: "Paket audit" };

function semesterIni() {
  const now = new Date();
  const y = Number(dateToWibYmd(now).slice(0, 4));
  const m = Number(dateToWibYmd(now).slice(5, 7));
  return m <= 6 ? { dari: `${y}-01-01`, sampai: `${y}-06-30` } : { dari: `${y}-07-01`, sampai: `${y}-12-31` };
}

export default async function Audit({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string; unit?: string }> }) {
  const u = await requirePageUser(["auditor", "admin"]);
  const sp = await searchParams;
  const def = semesterIni();
  const dari = /^\d{4}-\d{2}-\d{2}$/.test(sp.dari ?? "") ? sp.dari! : def.dari;
  const sampai = /^\d{4}-\d{2}-\d{2}$/.test(sp.sampai ?? "") ? sp.sampai! : def.sampai;
  const auditor = punya(u, "auditor");
  const units = auditor ? await Unit.find().sort({ nama: 1 }).lean() : [];
  const filter: Record<string, unknown> = { ...(await scopeRapat(u)), mulai: { $gte: wibToDate(dari, "00:00"), $lte: wibToDate(sampai, "23:59") } };
  if (!auditor) filter.unitId = new Types.ObjectId(u.unitId);
  else if (sp.unit && Types.ObjectId.isValid(sp.unit)) filter.unitId = new Types.ObjectId(sp.unit);
  const rapat = await Rapat.find(filter).sort({ mulai: -1 }).lean();
  const doks = await DokumenFinal.find({ rapatId: { $in: rapat.map((r) => r._id) }, status: "berlaku" }).lean();
  const closed = rapat.filter((r) => r.status === "closed");
  // Rekap tindak lanjut per periode (FR-H4)
  const poin = rapat.filter((r) => ["menunggu_ttd", "closed"].includes(r.status)).flatMap((r) => poinOf(r));
  const st = await statusTerkini(poin.map((p) => p._id));
  const rekap = { Open: 0, "On Progress": 0, Selesai: 0 } as Record<string, number>;
  for (const p of poin) rekap[st.get(String(p._id))?.status ?? p.status ?? "Open"]++;
  const q = new URLSearchParams({ dari, sampai, ...(sp.unit ? { unit: sp.unit } : {}) }).toString();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Paket audit" subtitle="Semua RTM dalam satu periode, read-only. Unduh PDF final bertanda tangan per rapat atau satu ZIP." />
      <Card className="mb-4">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]" action="/audit">
          <label className="text-sm"><span className="mb-1 block font-medium">Dari</span><input type="date" name="dari" defaultValue={dari} className="field-input" /></label>
          <label className="text-sm"><span className="mb-1 block font-medium">Sampai</span><input type="date" name="sampai" defaultValue={sampai} className="field-input" /></label>
          {auditor ? (
            <label className="text-sm"><span className="mb-1 block font-medium">SOTK</span>
              <select name="unit" defaultValue={sp.unit ?? ""} className="field-input"><option value="">Semua unit</option>{units.map((x) => <option key={String(x._id)} value={String(x._id)}>{x.nama}</option>)}</select>
            </label>
          ) : <div className="hidden lg:block" />}
          <button className="min-h-11 sm:min-h-10 self-end rounded-md bg-brand px-4 text-sm font-medium text-white">Terapkan</button>
        </form>
      </Card>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-5">
        <div className="rounded-md border border-slate-200 bg-white p-4"><div className="text-3xl font-bold tracking-tight text-brand">{rapat.length}</div><div className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">RTM pada periode</div></div>
        <div className="rounded-md border border-slate-200 bg-white p-4"><div className="text-3xl font-bold tracking-tight text-brand">{closed.length}</div><div className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Closed (siap audit)</div></div>
        {Object.entries(rekap).map(([k, v]) => <div key={k} className="rounded-md border border-slate-200 bg-white p-4"><div className="text-3xl font-bold tracking-tight text-brand">{v}</div><div className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Tindak lanjut {k}</div></div>)}
      </div>
      <Card title={`Rapat ${fmtTanggalPendek(dari)} sampai ${fmtTanggalPendek(sampai)}`} actions={closed.length ? <LinkButton href={`/api/audit/zip?${q}`}><Ikon nama="unduh" size={18} />Unduh ZIP periode ini</LinkButton> : <span className="flex flex-wrap items-center gap-2"><span className="text-xs text-slate-500">Belum ada rapat Closed pada periode ini</span><Button disabled><Ikon nama="unduh" size={18} />Unduh ZIP periode ini</Button></span>}>
        {!rapat.length ? <p className="py-6 text-center text-sm text-slate-500">Tidak ada rapat pada periode ini.</p> : (
          <ul className="divide-y divide-slate-100">
            {rapat.map((r) => {
              const d = doks.find((x) => String(x.rapatId) === String(r._id));
              return (
                <li key={String(r._id)} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Link href={`/rapat/${r._id}`} className="inline-flex min-h-11 items-center font-medium hover:text-brand">{r.namaRtm}</Link>
                    <div className="text-xs text-slate-500">{fmtTanggalPendek(r.mulai)}{r.nomorDokumen && ` · ${r.nomorDokumen} v${r.versiAktif}`}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={r.status} />
                    {d?.pdfFinalKey ? <a className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline" href={`/api/rapat/${r._id}/pdf?versi=${d.versi}&dl=1`}>Unduh PDF</a> : <span className="text-xs text-slate-500">Belum final</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
