import Link from "next/link";
import { Types } from "@/lib/odm";
import { punya, requirePageUser } from "@/lib/auth";
import { Kehadiran, Rapat, SurveyRespon, Unit } from "@/models";
import { Card, PageHeader } from "@/components/ui";
import { scopeRapat } from "@/lib/rapat";
import { dateToWibYmd, fmtTanggalPendek, wibToDate } from "@/lib/time";
import { MIN_RESPONDEN, pesanAnonimitas, rekapLintas } from "@/lib/survey";

export const metadata = { title: "Rekap survey" };

function semesterIni() {
  const now = dateToWibYmd(new Date());
  const y = Number(now.slice(0, 4));
  return Number(now.slice(5, 7)) <= 6 ? { dari: `${y}-01-01`, sampai: `${y}-06-30` } : { dari: `${y}-07-01`, sampai: `${y}-12-31` };
}

/** FR-I7: rekap survey kepuasan lintas rapat per periode, bahan Materi 6 (Umpan balik pihak berkepentingan). */
export default async function RekapSurveyPage({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string; unit?: string }> }) {
  const u = await requirePageUser(["admin", "notulis", "penyetuju", "auditor"]);
  const sp = await searchParams;
  const def = semesterIni();
  const dari = /^\d{4}-\d{2}-\d{2}$/.test(sp.dari ?? "") ? sp.dari! : def.dari;
  const sampai = /^\d{4}-\d{2}-\d{2}$/.test(sp.sampai ?? "") ? sp.sampai! : def.sampai;
  const auditor = punya(u, "auditor");
  const units = auditor ? await Unit.find().sort({ nama: 1 }).lean() : [];
  const unitId = auditor ? (sp.unit && Types.ObjectId.isValid(sp.unit) ? sp.unit : null) : u.unitId;
  const filter: Record<string, unknown> = { ...(await scopeRapat(u)), mulai: { $gte: wibToDate(dari, "00:00"), $lte: wibToDate(sampai, "23:59") }, "opsi.survey": { $ne: false } };
  if (unitId) filter.unitId = new Types.ObjectId(unitId);
  const rapat = await Rapat.find(filter, { namaRtm: 1, mulai: 1, unitId: 1 }).sort({ mulai: 1 }).lean();
  const ids = rapat.map((r) => r._id);
  const [respon, hadirAgg, unit] = await Promise.all([
    SurveyRespon.find({ rapatId: { $in: ids } }).lean(),
    Kehadiran.aggregate([{ $match: { rapatId: { $in: ids }, dihapus: null } }, { $group: { _id: "$rapatId", n: { $sum: 1 } } }]),
    unitId ? Unit.findById(unitId, { surveyPertanyaan: 1, nama: 1 }).lean() : null,
  ]);
  const hadir = new Map(hadirAgg.map((x) => [String(x._id), x.n as number]));
  const rk = rekapLintas(
    rapat.map((r) => ({ id: String(r._id), nama: `${r.namaRtm} (${fmtTanggalPendek(r.mulai)})`, respon: respon.filter((x) => String(x.rapatId) === String(r._id)), hadir: hadir.get(String(r._id)) ?? 0 })),
    unit?.surveyPertanyaan,
  );
  const periode = `${fmtTanggalPendek(dari)} sampai ${fmtTanggalPendek(sampai)}`;
  const ringkas = rk.tampil
    ? [
        `Rekap survey kepuasan peserta RTM ${unit?.nama ?? "semua unit"}, periode ${periode}:`,
        `- ${rk.jumlahRapat} rapat, ${rk.responden} responden dari ${rk.totalHadir} kehadiran (${rk.totalHadir ? Math.round((rk.responden / rk.totalHadir) * 100) : 0}%).`,
        `- Indeks kepuasan: ${rk.indeks}%.`,
        ...rk.rata.map((x) => `- ${x.label}: ${x.nilai.toFixed(1)} / 5`),
        ...(rk.rata.length ? [`- Aspek terendah: ${[...rk.rata].sort((a, b) => a.nilai - b.nilai)[0].label}.`] : []),
      ].join("\n")
    : "";

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Rekap survey" subtitle="Kepuasan peserta lintas rapat per periode. Siap dipakai sebagai bahan Materi 6 (Umpan balik pihak berkepentingan) di RTM berikutnya." />
      <Card className="mb-4">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]" action="/survey">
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
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-md border border-slate-200 bg-white p-4"><div className="text-3xl font-bold tracking-tight text-brand">{rk.jumlahRapat}</div><div className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Rapat dengan survey</div></div>
        <div className="rounded-md border border-slate-200 bg-white p-4"><div className="text-3xl font-bold tracking-tight text-brand">{rk.responden} / {rk.totalHadir}</div><div className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Responden / kehadiran</div></div>
        <div className="rounded-md border border-slate-200 bg-white p-4"><div className="text-3xl font-bold tracking-tight text-brand">{rk.indeks !== null ? `${rk.indeks}%` : "-"}</div><div className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Indeks kepuasan</div></div>
        <div className="rounded-md border border-slate-200 bg-white p-4"><div className="text-3xl font-bold tracking-tight text-brand">{rk.perRapat.filter((r) => r.responden >= MIN_RESPONDEN).length}</div><div className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Rapat dengan rincian (≥ {MIN_RESPONDEN} responden)</div></div>
      </div>
      {!rk.tampil ? (
        <Card><div role="status" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><b>Rincian periode ini disembunyikan demi anonimitas.</b> {pesanAnonimitas(rk.responden)}</div></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title={`Rata-rata per aspek · ${periode}`}>
            <ul className="space-y-2">
              {rk.rata.map((x) => (
                <li key={x.key} className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm">
                  <span>{x.label}</span><b>{x.nilai.toFixed(1)}</b>
                  <span className="col-span-2 h-2 rounded bg-slate-100"><span className="block h-2 rounded bg-brand" style={{ width: `${(x.nilai / 5) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
            {!unitId && <p className="mt-3 text-xs text-slate-500">Label memakai teks bawaan; unit dengan template sendiri tetap dihitung per nomor pertanyaan.</p>}
          </Card>
          <Card title="Ringkasan untuk Materi 6">
            <textarea readOnly className="field-input h-48 font-mono text-xs" value={ringkas} />
            <p className="mt-1 text-xs text-slate-500">Salin teks ini ke poin notulensi berklasifikasi 6 pada RTM berikutnya.</p>
          </Card>
        </div>
      )}
      <Card title="Per rapat" className="mt-4">
        {!rk.perRapat.length ? <p className="py-4 text-center text-sm text-slate-500">Tidak ada rapat dengan survey pada periode ini.</p> : (
          <>
          <ul className="space-y-3 md:hidden">
            {rk.perRapat.map((r) => (
              <li key={r.id} className="rounded-md border border-slate-200 p-3 text-sm">
                <Link className="inline-flex min-h-11 items-center font-medium text-brand" href={`/rapat/${r.id}?tab=survey`}>{r.nama}</Link>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>Responden {r.responden} / {r.hadir}</span>
                  <span>{r.indeks !== null ? `Indeks ${r.indeks}%` : `Indeks disembunyikan (kurang dari ${MIN_RESPONDEN} responden)`}</span>
                </div>
                {r.masukan.length > 0 && <ul className="mt-2 list-disc pl-4 text-xs text-slate-600">{r.masukan.map((m, i) => <li key={i}>{m}</li>)}</ul>}
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
            <table className="w-full table-fixed border-collapse text-sm">
              <colgroup><col style={{ width: "30%" }} /><col style={{ width: "13%" }} /><col style={{ width: "19%" }} /><col style={{ width: "38%" }} /></colgroup>
              <thead><tr className="border-b border-slate-300 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-600"><th scope="col" className="px-3 py-2.5">Rapat</th><th scope="col" className="px-3 py-2.5">Responden</th><th scope="col" className="px-3 py-2.5">Indeks</th><th scope="col" className="px-3 py-2.5">Masukan (tanpa nama)</th></tr></thead>
              <tbody>
                {rk.perRapat.map((r) => (
                  <tr key={r.id} className="border-b border-slate-200 align-top last:border-0 hover:bg-brand-soft/50">
                    <td className="break-words px-3 py-2.5"><Link className="font-medium text-brand hover:underline" href={`/rapat/${r.id}?tab=survey`}>{r.nama}</Link></td>
                    <td className="px-3 py-2.5">{r.responden} / {r.hadir}</td>
                    <td className="px-3 py-2.5">{r.indeks !== null ? <b>{r.indeks}%</b> : <span className="text-xs text-slate-500" title={pesanAnonimitas(r.responden)}>Disembunyikan: kurang dari {MIN_RESPONDEN} responden</span>}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">{r.masukan.length ? <ul className="list-disc space-y-0.5 pl-4">{r.masukan.map((m, i) => <li key={i} className="break-words">{m}</li>)}</ul> : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>
    </div>
  );
}
