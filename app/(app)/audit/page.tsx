import Link from "next/link";
import { Types } from "@/lib/odm";
import { punya, requirePageUser } from "@/lib/auth";
import { DokumenFinal, Kehadiran, Lampiran, Rapat, SurveyToken, Unit, poinOf } from "@/models";
import { ArtPaket } from "@/components/ilustrasi";
import { FormPeriode, PeriodeBar } from "@/components/PeriodeBar";
import { Button, Card, Cek, KotakTanggal, LinkButton, PageHeader, Sorotan, StatusBadge, cx } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { fmtTanggalPendek, semester, wibToDate } from "@/lib/time";
import { statusTerkini } from "@/lib/tindak";
import { scopeRapat } from "@/lib/rapat";

export const metadata = { title: "Paket audit" };

export default async function Audit({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string; unit?: string; atur?: string }> }) {
  const u = await requirePageUser(["auditor", "admin"]);
  const sp = await searchParams;
  const def = semester();
  const dari = /^\d{4}-\d{2}-\d{2}$/.test(sp.dari ?? "") ? sp.dari! : def.dari;
  const sampai = /^\d{4}-\d{2}-\d{2}$/.test(sp.sampai ?? "") ? sp.sampai! : def.sampai;
  const auditor = punya(u, "auditor");
  const units = auditor ? await Unit.find().sort({ nama: 1 }).lean() : [];
  const filter: Record<string, unknown> = { ...(await scopeRapat(u)), mulai: { $gte: wibToDate(dari, "00:00"), $lte: wibToDate(sampai, "23:59") } };
  if (!auditor) filter.unitId = new Types.ObjectId(u.unitId);
  else if (sp.unit && Types.ObjectId.isValid(sp.unit)) filter.unitId = new Types.ObjectId(sp.unit);
  const rapat = await Rapat.find(filter).sort({ mulai: -1 }).lean();
  const doks = await DokumenFinal.find({ rapatId: { $in: rapat.map((r) => r._id) }, status: { $in: ["berlaku", "menunggu_ttd"] } }).lean();
  const closed = rapat.filter((r) => r.status === "closed");
  const ids = rapat.map((r) => r._id);
  const [hadir, foto, survei] = await Promise.all([
    Kehadiran.aggregate([{ $match: { rapatId: { $in: ids }, dihapus: null } }, { $group: { _id: "$rapatId", n: { $sum: 1 } } }]),
    Lampiran.aggregate([{ $match: { rapatId: { $in: ids }, jenis: "foto" } }, { $group: { _id: "$rapatId", n: { $sum: 1 } } }]),
    SurveyToken.aggregate([{ $match: { rapatId: { $in: ids }, dipakaiAt: { $ne: null } } }, { $group: { _id: "$rapatId", n: { $sum: 1 } } }]),
  ]);
  const cnt = (arr: { _id: unknown; n: number }[], id: unknown) => arr.find((x) => String(x._id) === String(id))?.n ?? 0;
  // Rekap tindak lanjut per periode (FR-H4)
  const poin = rapat.filter((r) => ["menunggu_ttd", "closed"].includes(r.status)).flatMap((r) => poinOf(r));
  const st = await statusTerkini(poin.map((p) => p._id));
  const rekap = { Open: 0, "On Progress": 0, Selesai: 0 } as Record<string, number>;
  for (const p of poin) rekap[st.get(String(p._id))?.status ?? p.status ?? "Open"]++;
  const q = new URLSearchParams({ dari, sampai, ...(sp.unit ? { unit: sp.unit } : {}) }).toString();

  type R = (typeof rapat)[number];
  const dokOf = (r: R) => doks.find((x) => String(x.rapatId) === String(r._id) && x.versi === r.versiAktif);
  const nTtd = (r: R) => (dokOf(r)?.signers ?? []).filter((x) => x.status === "signed").length;
  const URUT = ["menunggu_ttd", "review", "berlangsung", "draft"];
  const belum = rapat.filter((r) => r.status !== "closed").sort((a, b) => URUT.indexOf(a.status) - URUT.indexOf(b.status));
  const nMenunggu = belum.filter((r) => r.status === "menunggu_ttd").length;
  const siapPdf = closed.filter((r) => dokOf(r)?.pdfFinalKey);
  function kurang(r: R) {
    if (r.status === "menunggu_ttd") return dokOf(r)?.uploadTtd?.status === "menunggu_verifikasi" ? "Menunggu verifikasi unggahan admin" : `Kurang ${Math.max(0, 2 - nTtd(r))} tanda tangan`;
    if (r.status === "review") return "Menunggu persetujuan";
    if (r.status === "draft") return "Rapat belum dimulai";
    const x = [!r.poin.length && "notulensi", !cnt(hadir, r._id) && "daftar hadir", !cnt(foto, r._id) && "foto"].filter(Boolean);
    return x.length ? `Belum ada ${x.join(", ")}` : "Belum dikirim untuk ditinjau";
  }
  const bukti = (r: R) => (
    <ul className="mt-1 flex flex-wrap gap-x-3.5 gap-y-1 text-[13px]">
      {[
        { l: "Notulensi", ok: r.poin.length > 0 },
        { l: `Hadir ${cnt(hadir, r._id)}`, ok: cnt(hadir, r._id) > 0 },
        { l: `Foto ${cnt(foto, r._id)}`, ok: cnt(foto, r._id) > 0 },
        ...(r.opsi?.survey === false ? [] : [{ l: `Survei ${cnt(survei, r._id)}`, ok: cnt(survei, r._id) > 0 }]),
        r.status === "closed" ? { l: "TTD lengkap", ok: true } : { l: `TTD ${nTtd(r)}/2`, ok: false },
      ].map((x) => <li key={x.l} className="inline-flex items-center gap-1.5"><Cek ok={x.ok} />{x.l}</li>)}
    </ul>
  );
  const baris = (r: R, aksi: React.ReactNode, siap: boolean) => (
    <li key={String(r._id)} className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 gap-3.5">
        <KotakTanggal tanggal={r.mulai} tone={siap ? "hijau" : "netral"} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><Link href={`/rapat/${r._id}`} className="break-words text-[15px] font-semibold text-slate-900 hover:underline">{r.namaRtm}</Link>{!siap && <StatusBadge status={r.status} />}</div>
          {siap ? <div className="break-words text-[13px] text-slate-500">{r.nomorDokumen} v{r.versiAktif}</div> : <div className="text-[13px] font-semibold text-aksen-teks">{kurang(r)}</div>}
          {bukti(r)}
        </div>
      </div>
      {aksi}
    </li>
  );
  const WARNA = { siap: "bg-[#8fdcb0]", ttd: "bg-aksen-pucat", proses: "bg-white/25" };
  const totalTl = poin.length;

  return (
    <div>
      <PageHeader title="Paket audit" subtitle={`Risalah bertanda tangan, ${fmtTanggalPendek(dari)} sampai ${fmtTanggalPendek(sampai)}`} actions={<PeriodeBar path="/audit" dari={dari} sampai={sampai} unit={sp.unit} atur={!!sp.atur} />} />
      <FormPeriode path="/audit" dari={dari} sampai={sampai} unit={sp.unit} units={units.map((x) => ({ id: String(x._id), nama: x.nama }))} tampilTanggal={!!sp.atur} />
      <Sorotan className="mb-4 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex items-center gap-6">
          <ArtPaket className="hidden h-20 shrink-0 md:block" />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-white sm:text-[22px]">{rapat.length ? `${closed.length} dari ${rapat.length} RTM siap audit` : "Belum ada RTM pada periode ini"}</h2>
            <div className="my-3 flex max-w-md gap-1" aria-hidden>{[...closed.map(() => WARNA.siap), ...belum.map((r) => (r.status === "menunggu_ttd" ? WARNA.ttd : WARNA.proses))].map((c, i) => <i key={i} className={cx("h-2.5 min-w-0 flex-1 rounded-full", c)} />)}</div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
              {[["Siap", closed.length, WARNA.siap], ["Menunggu TTD", nMenunggu, WARNA.ttd], ["Masih proses", belum.length - nMenunggu, WARNA.proses]].map(([l, n, c]) => <li key={l} className="inline-flex items-center gap-1.5"><i className={cx("h-3 w-3 rounded-[3px]", c as string)} aria-hidden />{l} {n}</li>)}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/20 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <h2 className="text-[15px] font-semibold text-white">Tindak lanjut dari rapat ini</h2>
          <div className="my-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/25" aria-hidden>{totalTl > 0 && <><i className={cx("g-bar", WARNA.siap)} style={{ width: `${(rekap.Selesai / totalTl) * 100}%` }} /><i className={cx("g-bar", WARNA.ttd)} style={{ width: `${(rekap["On Progress"] / totalTl) * 100}%` }} /></>}</div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
            {[["Selesai", rekap.Selesai, WARNA.siap], ["Berjalan", rekap["On Progress"], WARNA.ttd], ["Belum mulai", rekap.Open, WARNA.proses]].map(([l, n, c]) => <li key={l} className="inline-flex items-center gap-1.5"><i className={cx("h-3 w-3 rounded-[3px]", c as string)} aria-hidden />{l} {n}</li>)}
          </ul>
          <Link href="/tindak-lanjut" className="mt-1 inline-flex min-h-10 items-center text-sm font-semibold text-white underline underline-offset-4">Buka tindak lanjut</Link>
        </div>
      </Sorotan>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="order-2 min-w-0 space-y-4 xl:order-1">
          <Card title={<>Siap diunduh <span className="text-sm font-normal text-slate-500">{closed.length}</span></>} sub="Sudah disetujui dan ditandatangani.">
            {closed.length ? (
              <ul className="divide-y divide-slate-200">{closed.map((r) => baris(r, dokOf(r)?.pdfFinalKey ? <LinkButton variant="secondary" prefetch={false} href={`/api/rapat/${r._id}/pdf?versi=${dokOf(r)!.versi}&dl=1`}><Ikon nama="unduh" size={18} />PDF</LinkButton> : null, true))}</ul>
            ) : <p className="py-3 text-sm text-slate-500">Belum ada rapat yang selesai pada periode ini.</p>}
          </Card>
          {belum.length > 0 && (
            <Card title={<>Belum siap <span className="text-sm font-normal text-slate-500">{belum.length}</span></>} sub="Diurutkan dari yang paling dekat selesai.">
              <ul className="divide-y divide-slate-200">{belum.map((r) => baris(r, <LinkButton variant="secondary" href={`/rapat/${r._id}`}>Buka rapat</LinkButton>, false))}</ul>
            </Card>
          )}
        </div>
        <Card krem title="Isi paket" sub="Semua berkas digabung dalam satu ZIP." className="order-1 xl:sticky xl:top-4 xl:order-2">
          <div className="rounded-lg bg-white p-4 text-[13px]">
            <div className="flex items-center gap-2.5 font-semibold text-slate-900"><Ikon nama="dokumen" size={18} className="shrink-0 text-aksen-teks" />Paket audit {fmtTanggalPendek(dari)} - {fmtTanggalPendek(sampai)}</div>
            <ul className="ml-2 mt-2 space-y-2 border-l border-dashed border-[#f3a878] pl-4">
              {siapPdf.slice(0, 6).map((r) => <li key={String(r._id)} className="flex items-start gap-2"><Ikon nama="rapat" size={16} className="mt-0.5 shrink-0 text-link" /><span className="min-w-0 break-words">{r.namaRtm}.pdf</span></li>)}
              {siapPdf.length > 6 && <li>dan {siapPdf.length - 6} risalah lain</li>}
              <li className="flex items-start gap-2"><Ikon nama="daftar" size={16} className="mt-0.5 shrink-0 text-link" />indeks.csv</li>
            </ul>
          </div>
          {siapPdf.length ? <LinkButton prefetch={false} href={`/api/audit/zip?${q}`} className="mt-4 w-full"><Ikon nama="unduh" size={18} />Unduh {siapPdf.length} risalah</LinkButton> : <><Button disabled className="mt-4 w-full"><Ikon nama="unduh" size={18} />Unduh ZIP</Button><p className="mt-2 text-center text-[13px]">Belum ada risalah selesai pada periode ini.</p></>}
        </Card>
      </div>
    </div>
  );
}
