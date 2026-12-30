import { Types } from "@/lib/odm";
import { punya, requirePageUser } from "@/lib/auth";
import { Kehadiran, Rapat, SurveyRespon, Unit } from "@/models";
import { FormPeriode, PeriodeBar } from "@/components/PeriodeBar";
import { SalinTeks } from "@/components/SalinTeks";
import { Wajah } from "@/components/Wajah";
import { Ikon } from "@/components/icons";
import { Badge, Card, KotakTanggal, LinkButton, PageHeader, Sorotan } from "@/components/ui";
import { scopeRapat } from "@/lib/rapat";
import { fmtTanggalPendek, semester, wibToDate } from "@/lib/time";
import { MIN_RESPONDEN, pesanAnonimitas, rekapLintas } from "@/lib/survey";

export const metadata = { title: "Rekap survei" };

/** FR-I7: rekap survey kepuasan lintas rapat per periode, bahan Materi 6 (Umpan balik pihak berkepentingan). */
export default async function RekapSurveyPage({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string; unit?: string; atur?: string }> }) {
  const u = await requirePageUser(["admin", "notulis", "penyetuju", "auditor"]);
  const sp = await searchParams;
  const def = semester();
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
    rapat.map((r) => ({ id: String(r._id), nama: r.namaRtm, respon: respon.filter((x) => String(x.rapatId) === String(r._id)), hadir: hadir.get(String(r._id)) ?? 0 })),
    unit?.surveyPertanyaan,
  );
  const periode = `${fmtTanggalPendek(dari)} sampai ${fmtTanggalPendek(sampai)}`;
  const ringkas = rk.tampil
    ? [
        `Rekap survei kepuasan peserta RTM ${unit?.nama ?? "semua unit"}, periode ${periode}:`,
        `- ${rk.jumlahRapat} rapat, ${rk.responden} responden dari ${rk.totalHadir} kehadiran (${rk.totalHadir ? Math.round((rk.responden / rk.totalHadir) * 100) : 0}%).`,
        `- Indeks kepuasan: ${rk.indeks}%.`,
        ...rk.rata.map((x) => `- ${x.label}: ${x.nilai.toFixed(1)} / 5`),
        ...(rk.rata.length ? [`- Aspek terendah: ${[...rk.rata].sort((a, b) => a.nilai - b.nilai)[0].label}.`] : []),
      ].join("\n")
    : "";

  const persen = rk.totalHadir ? Math.round((rk.responden / rk.totalHadir) * 100) : 0;
  const terendah = rk.rata.length ? Math.min(...rk.rata.map((x) => x.nilai)) : 0;
  const adaBeda = rk.rata.some((x) => x.nilai !== terendah);
  const koma = (x: number) => x.toFixed(1).replace(".", ",");
  const tglRapat = new Map(rapat.map((r) => [String(r._id), r.mulai]));

  return (
    <div>
      <PageHeader title="Rekap survei" subtitle={`Kepuasan peserta, ${periode}`} actions={<PeriodeBar path="/survey" dari={dari} sampai={sampai} unit={sp.unit} atur={!!sp.atur} />} />
      <FormPeriode path="/survey" dari={dari} sampai={sampai} unit={sp.unit} units={units.map((x) => ({ id: String(x._id), nama: x.nama }))} tampilTanggal={!!sp.atur} />
      <Sorotan className="mb-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.1fr_1fr] lg:gap-0 lg:divide-x lg:divide-white/20">
        <div className="flex items-center gap-5 sm:col-span-2 lg:col-span-1">
          <span className="g-melayang inline-block" style={{ "--naik": "-6px" } as React.CSSProperties}><Wajah nilai={rk.indeks === null ? 3 : Math.max(1, Math.min(5, Math.round(rk.indeks / 20)))} ukuran={80} redup={rk.indeks === null} /></span>
          <div><div>Indeks kepuasan</div><div className="text-4xl font-bold leading-tight text-white">{rk.indeks !== null ? `${rk.indeks}%` : "-"}</div>{rk.indeks === null && <div className="text-[13px]">Tampil setelah {MIN_RESPONDEN} isian</div>}</div>
        </div>
        <div className="lg:px-6"><div>Mengisi survei</div><div className="text-[26px] font-bold leading-tight text-white">{persen}%</div><div className="my-2 h-2 overflow-hidden rounded-full bg-white/20" aria-hidden><i className="g-bar block h-full rounded-full bg-aksen-pucat" style={{ width: `${Math.min(100, persen)}%` }} /></div><div className="text-[13px]">{rk.responden} dari {rk.totalHadir} peserta</div></div>
        <div className="lg:pl-6"><div>Rapat dengan survei</div><div className="text-[26px] font-bold leading-tight text-white">{rk.jumlahRapat}</div><div className="text-[13px]">{rk.perRapat.filter((r) => r.responden >= MIN_RESPONDEN).length} punya rincian (minimal {MIN_RESPONDEN} isian)</div></div>
      </Sorotan>
      {!rk.tampil ? (
        <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><b>Rincian periode ini disembunyikan demi anonimitas.</b> {pesanAnonimitas(rk.responden)}</div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[1.35fr_1fr]">
          <Card title="Nilai per aspek" sub={`Rata-rata dari ${rk.responden} isian, skala 1 sampai 5.`}>
            <ul className="space-y-4">
              {rk.rata.map((x) => {
                const rendah = adaBeda && x.nilai === terendah;
                return (
                  <li key={x.key} className="text-sm">
                    <div className="mb-1.5 flex items-center justify-between gap-3"><span className="flex min-w-0 flex-wrap items-center gap-2 font-medium text-slate-900">{x.label}{rendah && <Badge tone="orange">Terendah</Badge>}</span><b className="text-base text-slate-900">{koma(x.nilai)}</b></div>
                    <div className="h-3 overflow-hidden rounded bg-slate-100" aria-hidden><i className={`g-bar block h-full rounded ${rendah ? "bg-[#dc5b10]" : "bg-[#00819f]"}`} style={{ width: `${(x.nilai / 5) * 100}%` }} /></div>
                  </li>
                );
              })}
            </ul>
            {!unitId && <p className="mt-3 text-xs text-slate-500">Label memakai teks bawaan. Unit dengan pertanyaan sendiri tetap dihitung per nomor pertanyaan.</p>}
          </Card>
          <Card krem title="Bahan Materi 6" sub="Umpan balik pihak berkepentingan, siap dibahas di RTM.">
            <p className="max-h-72 overflow-y-auto whitespace-pre-line rounded-lg bg-white p-4 text-[13.5px]" tabIndex={0}>{ringkas}</p>
            <SalinTeks teks={ringkas} />
          </Card>
        </div>
      )}
      <Card title="Per rapat" sub="Buka rapat untuk melihat masukannya. Masukan tampil tanpa nama." className="mt-4">
        {!rk.perRapat.length ? <p className="py-4 text-center text-sm text-slate-500">Tidak ada rapat dengan survei pada periode ini.</p> : (
          <ul className="divide-y divide-slate-200">
            {rk.perRapat.map((r) => (
              <li key={r.id}>
                <details className="group">
                  <summary className="grid cursor-pointer list-none grid-cols-[48px_minmax(0,1fr)_20px] items-center gap-x-4 gap-y-2 py-3 md:grid-cols-[48px_minmax(0,1.5fr)_minmax(0,1fr)_9rem_20px]">
                    <KotakTanggal tanggal={tglRapat.get(r.id)!} />
                    <span className="min-w-0 break-words text-[15px] font-semibold text-slate-900">{r.nama}</span>
                    <span className="col-start-2 text-[13px] md:col-start-auto">{r.responden} dari {r.hadir} mengisi<span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden><i className="g-bar block h-full rounded-full bg-[#00819f]" style={{ width: `${r.hadir ? Math.min(100, (r.responden / r.hadir) * 100) : 0}%` }} /></span></span>
                    <span className="col-start-2 flex items-center gap-2.5 md:col-start-auto">{r.indeks !== null ? <><Wajah nilai={Math.max(1, Math.round(r.indeks / 20))} ukuran={28} /><b className="text-lg text-slate-900">{r.indeks}%</b></> : <span className="text-[13px] text-slate-500">{r.responden ? `Kurang dari ${MIN_RESPONDEN} isian` : "Belum ada isian"}</span>}</span>
                    <Ikon nama="buka" size={20} className="col-start-3 row-start-1 text-link transition group-open:rotate-180 md:col-start-auto md:row-start-auto" />
                  </summary>
                  <div className="pb-4 text-sm md:pl-16">
                    {r.indeks === null ? <p>{pesanAnonimitas(r.responden)}</p> : r.masukan.length ? <ul className="list-disc space-y-1 pl-5">{r.masukan.map((m, i) => <li key={i} className="break-words">{m}</li>)}</ul> : <p className="text-slate-500">Tidak ada masukan tertulis.</p>}
                    <LinkButton href={`/rapat/${r.id}?tab=survey`} variant="secondary" className="mt-3">Lihat rincian survei</LinkButton>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
