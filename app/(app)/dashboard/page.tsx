import Link from "next/link";
import { Types } from "@/lib/odm";
import { Ikon } from "@/components/icons";
import { punya, requirePageUser } from "@/lib/auth";
import { Rapat, Kehadiran, Lampiran, SurveyToken, DokumenFinal, poinOf } from "@/models";
import { Alert, Badge, Card, LinkButton, PageHeader, StatusBadge, cx } from "@/components/ui";
import { LABEL_STATUS, STATUS_RAPAT, type StatusRapat } from "@/lib/klasifikasi";
import { fmtTanggalPendek, hariKeDepan, opsiPeriode, rentangPeriode, sekarang, wibToDate } from "@/lib/time";
import { statusTerkini } from "@/lib/tindak";
import { bolehDataPribadi, scopeRapat } from "@/lib/rapat";

export const metadata = { title: "Dashboard" };

type SP = Promise<{ status?: string; q?: string; periode?: string; err?: string }>;

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  const u = await requirePageUser();
  const sp = await searchParams;
  const scope = await scopeRapat(u);
  // Filter Periode (wireframe dashboard): ikut membatasi kartu status dan daftar rapat
  const periode = rentangPeriode(sp.periode);
  const scopePeriode: Record<string, unknown> = periode ? { ...scope, mulai: { $gte: wibToDate(periode.dari, "00:00"), $lte: wibToDate(periode.sampai, "23:59") } } : scope;
  const filter: Record<string, unknown> = { ...scopePeriode };
  if (sp.status && (STATUS_RAPAT as readonly string[]).includes(sp.status)) filter.status = sp.status;
  if (sp.q) filter.namaRtm = { $regex: sp.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };

  const [rapat, perStatus] = await Promise.all([
    Rapat.find(filter).sort({ mulai: -1 }).limit(100).lean(),
    Rapat.aggregate([{ $match: scopePeriode }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const ids = rapat.map((r) => r._id);
  const [hadir, foto, survey, doks] = await Promise.all([
    Kehadiran.aggregate([{ $match: { rapatId: { $in: ids }, dihapus: null } }, { $group: { _id: "$rapatId", n: { $sum: 1 } } }]),
    Lampiran.aggregate([{ $match: { rapatId: { $in: ids }, jenis: "foto" } }, { $group: { _id: "$rapatId", n: { $sum: 1 } } }]),
    SurveyToken.aggregate([{ $match: { rapatId: { $in: ids }, dipakaiAt: { $ne: null } } }, { $group: { _id: "$rapatId", n: { $sum: 1 } } }]),
    DokumenFinal.find({ rapatId: { $in: ids } }, { rapatId: 1, versi: 1, status: 1, signers: 1 }).lean(),
  ]);
  const cnt = (arr: { _id: unknown; n: number }[], id: unknown) => arr.find((x) => String(x._id) === String(id))?.n ?? 0;
  const jumlah = (s: StatusRapat) => perStatus.find((x) => x._id === s)?.n ?? 0;

  // Tindak lanjut jatuh tempo (14 hari ke depan atau lewat)
  const batas = hariKeDepan(14);
  const semuaPoin = await Rapat.find({ ...scope, status: { $in: ["menunggu_ttd", "closed"] }, "poin.target": { $lte: batas } }, { namaRtm: 1, poin: 1 }).lean();
  const kandidat = semuaPoin.flatMap((r) => poinOf(r).filter((p) => p.target && p.target <= batas).map((p) => ({ r, p })));
  const terkini = await statusTerkini(kandidat.map((k) => k.p._id as Types.ObjectId));
  const jatuhTempo = kandidat
    .map((k) => ({ ...k, status: terkini.get(String(k.p._id))?.status ?? k.p.status }))
    .filter((k) => k.status !== "Selesai")
    .sort((a, b) => +new Date(a.p.target!) - +new Date(b.p.target!))
    .slice(0, 6);

  function ttdInfo(r: (typeof rapat)[number]) {
    const d = doks.find((x) => String(x.rapatId) === String(r._id) && x.versi === r.versiAktif);
    if (r.status === "closed") return "TTD lengkap";
    if (!d) return "TTD -";
    const n = (d.signers as { status: string }[]).filter((s) => s.status === "signed").length;
    return `TTD ${n}/${d.signers.length}`;
  }
  function aksi(r: (typeof rapat)[number]) {
    const id = String(r._id);
    switch (r.status) {
      case "draft":
      case "berlangsung":
        return { href: `/rapat/${id}`, label: "Buka ruang rapat" };
      case "review":
        return { href: `/rapat/${id}`, label: "Lihat draft" };
      case "menunggu_ttd":
        return { href: `/rapat/${id}/finalisasi`, label: "Tanda tangan" };
      default:
        return { href: `/rapat/${id}/finalisasi`, label: bolehPdf(r) ? "Unduh PDF" : "Lihat dokumen" };
    }
  }
  const bolehPdf = (r: (typeof rapat)[number]) => bolehDataPribadi(u, r); // NFR-4
  const tautan = (ubah: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ periode: sp.periode, status: sp.status, q: sp.q, ...ubah })) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `/dashboard?${s}` : "/dashboard";
  };

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Rapat Tinjauan Manajemen"
        subtitle="Satu rapat = satu paket bukti: notulensi, daftar hadir, foto, survey, dan PDF bertanda tangan."
        actions={punya(u, "admin") ? <LinkButton href="/rapat/new"><Ikon nama="tambah" size={18} />Buat rapat</LinkButton> : undefined}
      />
      {sp.err === "akses" && <div className="mb-4"><Alert tone="error">Anda tidak punya akses ke halaman itu.</Alert></div>}

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 sm:gap-3">
        {STATUS_RAPAT.map((s) => (
          <Link key={s} href={tautan({ status: sp.status === s ? undefined : s })} className={cx("rounded-md border bg-white p-4 transition hover:border-brand", sp.status === s ? "border-brand ring-2 ring-brand/20" : "border-slate-200")}>
            <div className="text-3xl font-bold tracking-tight text-brand">{jumlah(s)}</div>
            <div className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{LABEL_STATUS[s]}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card
          title={`Daftar rapat${periode ? ` · ${periode.label}` : ""}${sp.status ? ` · ${LABEL_STATUS[sp.status as StatusRapat]}` : ""}`}
        >
          <form className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,12rem)_minmax(0,12rem)_minmax(0,1fr)_auto]" action="/dashboard" aria-label="Filter rapat">
            <label className="text-xs"><span className="mb-1 block font-medium text-slate-600">Periode</span>
              <select name="periode" defaultValue={periode ? sp.periode : ""} className="field-input">{opsiPeriode().map((o) => <option key={o.k} value={o.k}>{o.l}</option>)}</select>
            </label>
            <label className="text-xs"><span className="mb-1 block font-medium text-slate-600">Status</span>
              <select name="status" defaultValue={sp.status ?? ""} className="field-input"><option value="">Semua status</option>{STATUS_RAPAT.map((s) => <option key={s} value={s}>{LABEL_STATUS[s]}</option>)}</select>
            </label>
            <label className="text-xs"><span className="mb-1 block font-medium text-slate-600">Cari</span>
              <input name="q" defaultValue={sp.q} placeholder="Nama rapat" className="field-input" />
            </label>
            <div className="flex items-end gap-2">
              <button className="min-h-11 sm:min-h-10 rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">Terapkan</button>
              {(sp.periode || sp.status || sp.q) && <Link href="/dashboard" className="min-h-11 sm:min-h-10 content-center rounded-md border border-slate-300 px-3 text-sm hover:bg-slate-50">Reset</Link>}
            </div>
          </form>
          {rapat.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">{periode || sp.status || sp.q ? "Tidak ada rapat yang cocok dengan filter." : "Belum ada rapat."}</p>
          ) : (
            <>
              {/* Kartu: HP & tablet */}
              <ul className="space-y-3 md:hidden">
                {rapat.map((r) => {
                  const a = aksi(r);
                  return (
                    <li key={String(r._id)} className="rounded-md border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/rapat/${r._id}`} className="font-medium text-slate-900 hover:text-brand">{r.namaRtm}</Link>
                        <StatusBadge status={r.status} />
                      </div>
                      <div className="mt-1 text-xs text-slate-500">{fmtTanggalPendek(r.mulai)} · {r.agenda?.slice(0, 60)}</div>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                        <Badge tone={r.poin.length ? "green" : "slate"}>Notulensi {r.poin.length ? "ada" : "kosong"}</Badge>
                        <Badge>Hadir {cnt(hadir, r._id)}</Badge>
                        <Badge tone={cnt(foto, r._id) ? "slate" : "amber"}>Foto {cnt(foto, r._id)}</Badge>
                        <Badge>Survey {cnt(survey, r._id)}</Badge>
                        <Badge tone={r.status === "closed" ? "green" : "slate"}>{ttdInfo(r)}</Badge>
                      </div>
                      <LinkButton href={a.href} variant="secondary" className="mt-3 w-full">{a.label}</LinkButton>
                    </li>
                  );
                })}
              </ul>
              {/* Tabel: desktop */}
              <div className="scroll-x hidden md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-3">Rapat</th><th className="py-2 pr-3">Tanggal</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Kelengkapan bukti</th><th className="py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rapat.map((r) => {
                      const a = aksi(r);
                      return (
                        <tr key={String(r._id)} className="border-b border-slate-100 align-top last:border-0">
                          <td className="py-3 pr-3"><Link href={`/rapat/${r._id}`} className="font-medium hover:text-brand">{r.namaRtm}</Link><div className="max-w-xs truncate text-xs text-slate-500">{r.agenda}</div></td>
                          <td className="whitespace-nowrap py-3 pr-3">{fmtTanggalPendek(r.mulai)}</td>
                          <td className="py-3 pr-3"><StatusBadge status={r.status} /></td>
                          <td className="py-3 pr-3 text-xs text-slate-600">
                            {r.status === "closed" ? <span className="font-medium text-emerald-700">Lengkap</span> : `Notulensi ${r.poin.length ? "ada" : "kosong"} · Hadir ${cnt(hadir, r._id)} · Foto ${cnt(foto, r._id)} · Survey ${cnt(survey, r._id)} · ${ttdInfo(r)}`}
                          </td>
                          <td className="py-3 text-right"><Link href={a.href} className="whitespace-nowrap font-medium text-brand hover:underline">{a.label}</Link></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>

        <div className="space-y-4">
          <Card title="Tindak lanjut jatuh tempo">
            {jatuhTempo.length === 0 ? (
              <p className="text-sm text-slate-500">Tidak ada tindak lanjut yang jatuh tempo dalam 14 hari.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {jatuhTempo.map(({ r, p, status }) => (
                  <li key={String(p._id)} className="rounded-md bg-slate-50 p-2">
                    <div className="font-medium">{p.topik || p.rencanaTindakan}</div>
                    <div className="text-xs text-slate-500">{r.namaRtm} · {status} · {fmtTanggalPendek(p.target!)}{p.target! < sekarang() && <span className="ml-1 font-medium text-red-600">lewat</span>}</div>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/tindak-lanjut" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">Lihat semua tindak lanjut</Link>
          </Card>
          {punya(u, "auditor", "admin") && (
            <Card title="Paket audit">
              <p className="text-sm text-slate-600">Unduh semua PDF Closed satu periode dalam satu ZIP.</p>
              <LinkButton href={periode ? `/audit?dari=${periode.dari}&sampai=${periode.sampai}` : "/audit"} variant="secondary" className="mt-3 w-full">{periode ? `Paket audit · ${periode.label}` : "Buka paket audit"}</LinkButton>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
