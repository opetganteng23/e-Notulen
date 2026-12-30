import Link from "next/link";
import { Types } from "@/lib/odm";
import { Ikon } from "@/components/icons";
import { punya, requirePageUser } from "@/lib/auth";
import { Rapat, Kehadiran, Lampiran, SurveyToken, DokumenFinal, User, poinOf } from "@/models";
import { ArtPaket } from "@/components/ilustrasi";
import { PilihKirim } from "@/components/PilihKirim";
import { Alert, Card, Cek, KotakTanggal, LingkarHari, LinkButton, PageHeader, Sorotan, StatusBadge, cx } from "@/components/ui";
import { LABEL_STATUS, STATUS_RAPAT, type StatusRapat } from "@/lib/klasifikasi";
import { fmtHariTanggal, fmtJam, fmtTanggalPendek, hariKeDepan, opsiPeriode, rentangPeriode, sekarang, sisaHari, wibToDate } from "@/lib/time";
import { statusTerkini } from "@/lib/tindak";
import { bolehDataPribadi, bolehEdit, isPenyetuju, scopeRapat } from "@/lib/rapat";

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
  // Sorotan: rapat yang sedang berlangsung (terbaru), tidak terpengaruh filter
  const kini = await Rapat.findOne({ ...scope, status: "berlangsung" }).sort({ mulai: -1 }).lean();
  const ids = [...rapat.map((r) => r._id), ...(kini && !rapat.some((r) => String(r._id) === String(kini._id)) ? [kini._id] : [])];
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
    .map((k) => ({ ...k, sisa: sisaHari(k.p.target!) }))
    .sort((a, b) => a.sisa - b.sisa);
  const lewat = jatuhTempo.filter((k) => k.sisa < 0).length;
  const dekat = jatuhTempo.filter((k) => k.sisa >= 0).slice(0, 5);
  const pic = await User.find({ _id: { $in: dekat.map((k) => k.p.pic?.userId).filter(Boolean) } }, { nama: 1 }).lean();
  const namaPic = (p: (typeof dekat)[number]["p"]) => (p.pic?.userId ? pic.find((x) => String(x._id) === String(p.pic!.userId))?.nama : p.pic?.nama?.trim()) || "Belum ada PIC";

  type R = (typeof rapat)[number];
  const dokAktif = (r: R) => doks.find((x) => String(x.rapatId) === String(r._id) && x.versi === r.versiAktif);
  function ttd(r: R) {
    if (r.status === "closed") return "2/2";
    const d = dokAktif(r);
    if (!d || r.status !== "menunggu_ttd") return "";
    return `${d.signers.filter((s) => s.status === "signed").length}/${d.signers.length}`;
  }
  /** Satu langkah berikutnya per rapat, sesuai peran pengguna di rapat itu. */
  function langkah(r: R): { href: string; label: string; utama?: boolean } {
    const ruang = `/rapat/${r._id}`;
    const final = `${ruang}/finalisasi`;
    if (r.status === "closed") return { href: final, label: bolehPdf(r) ? "Unduh PDF" : "Lihat dokumen" };
    if (r.status === "menunggu_ttd") return dokAktif(r)?.signers.some((s) => String(s.userId) === u.id && s.status === "pending") ? { href: final, label: "Tanda tangani", utama: true } : { href: final, label: "Lihat status TTD" };
    if (r.status === "review") return isPenyetuju(u, r) ? { href: ruang, label: "Tinjau risalah", utama: true } : { href: ruang, label: "Lihat risalah" };
    if (!bolehEdit(u, r)) return { href: ruang, label: "Lihat rapat" };
    if (r.status === "draft") return { href: ruang, label: "Siapkan rapat" };
    if ((r.revisiCatatan ?? []).at(-1)?.jenis === "kembalikan") return { href: ruang, label: "Perbaiki catatan" };
    if (!r.poin.length) return { href: ruang, label: "Isi notulensi" };
    if (!cnt(hadir, r._id)) return { href: `${ruang}?tab=qr`, label: "Tampilkan QR" };
    if (!cnt(foto, r._id)) return { href: `${ruang}?tab=foto`, label: "Tambah foto" };
    if (poinOf(r).some((p) => !p.pic?.userId && !p.pic?.nama?.trim())) return { href: ruang, label: "Lengkapi PIC" };
    return { href: ruang, label: "Kirim untuk ditinjau" };
  }
  const bolehPdf = (r: R) => bolehDataPribadi(u, r); // NFR-4
  const tautan = (ubah: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ periode: sp.periode, status: sp.status, q: sp.q, ...ubah })) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `/dashboard?${s}` : "/dashboard";
  };

  const jamKini = Number(fmtJam(sekarang()).slice(0, 2));
  const salam = jamKini < 11 ? "pagi" : jamKini < 15 ? "siang" : jamKini < 18 ? "sore" : "malam";
  const semua = STATUS_RAPAT.reduce((n, s) => n + jumlah(s), 0);
  const adaFilter = !!(periode || sp.status || sp.q);
  const tempat = (r: R) => (r.tempat?.jenis === "zoom" ? "Zoom" : r.tempat?.jenis === "hybrid" ? `${r.tempat.ruang || "Ruang"} + Zoom` : r.tempat?.ruang) || "Tempat belum diisi";
  const bukti = kini
    ? [
        { l: "Notulensi", ok: kini.poin.length > 0, isi: `${kini.poin.length} poin` },
        { l: "Daftar hadir", ok: cnt(hadir, kini._id) > 0, isi: `${cnt(hadir, kini._id)} orang` },
        ...(kini.opsi?.survey === false ? [] : [{ l: "Survei", ok: cnt(survey, kini._id) > 0, isi: `${cnt(survey, kini._id)} isian` }]),
        { l: "Foto kegiatan", ok: cnt(foto, kini._id) > 0, isi: `${cnt(foto, kini._id)} foto` },
        { l: "Tanda tangan", ok: false, isi: "" },
      ]
    : [];
  const nBukti = bukti.filter((b) => b.ok).length;
  const editKini = !!kini && bolehEdit(u, kini);

  return (
    <div>
      <PageHeader
        title={`Selamat ${salam}, ${u.nama.trim().split(/\s+/)[0]}`}
        subtitle={`${fmtHariTanggal(sekarang())}. ${jumlah("berlangsung")} rapat berlangsung, ${jumlah("menunggu_ttd")} menunggu tanda tangan${periode ? ` (${periode.label})` : ""}.`}
        actions={punya(u, "admin") ? <LinkButton href="/rapat/new" className="whitespace-nowrap"><Ikon nama="tambah" size={20} />Buat rapat</LinkButton> : undefined}
      />
      {sp.err === "akses" && <div className="mb-4"><Alert tone="error">Anda tidak punya akses ke halaman itu.</Alert></div>}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_296px]">
        <div className="min-w-0 space-y-4">
          {kini && (
            <Sorotan className="grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_286px]">
              <div className="min-w-0">
                <StatusBadge status="berlangsung" />
                <h2 className="mb-2 mt-2.5 break-words text-xl font-bold text-white sm:text-[22px]">{kini.namaRtm}</h2>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5"><Ikon nama="tanggal" size={17} />{fmtTanggalPendek(kini.mulai)}, {fmtJam(kini.mulai)}</span>
                  <span className="inline-flex items-center gap-1.5"><Ikon nama="lokasi" size={17} />{tempat(kini)}</span>
                </p>
                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                  <LinkButton href={`/rapat/${kini._id}`}>Buka ruang rapat</LinkButton>
                  {editKini && <LinkButton href={`/rapat/${kini._id}?tab=qr`} variant="terang"><Ikon nama="qr" size={18} />Tampilkan QR</LinkButton>}
                </div>
              </div>
              <div className="rounded-lg bg-white p-4 text-slate-700 shadow-[0_16px_30px_-14px_rgba(0,20,26,.6)]">
                <div className="mb-2 flex justify-between text-sm font-semibold text-slate-900"><span>Paket bukti</span><span>{nBukti} dari {bukti.length}</span></div>
                <div className="mb-2 flex gap-1" aria-hidden>{bukti.map((b, i) => <i key={b.l} className={cx("h-1.5 flex-1 rounded-full", i < nBukti ? "bg-aksen" : "bg-slate-100")} />)}</div>
                <ul className="text-[13.5px]">
                  {bukti.map((b) => (
                    <li key={b.l} className="flex min-h-8 items-center gap-2.5"><Cek ok={b.ok} />{b.l}
                      {b.ok ? <b className="ml-auto font-semibold text-slate-900">{b.isi}</b> : b.l === "Tanda tangan" ? <span className="ml-auto text-[13px] text-slate-500">Setelah ditinjau</span> : b.l === "Foto kegiatan" && editKini ? <Link href={`/rapat/${kini._id}?tab=foto`} className="ml-auto inline-flex min-h-8 items-center rounded-full bg-aksen-muda px-3 text-[13px] font-semibold text-[#8f3907] hover:bg-[#f9cfae]">Tambah</Link> : <span className="ml-auto text-[13px] text-slate-500">Belum ada</span>}
                    </li>
                  ))}
                </ul>
              </div>
            </Sorotan>
          )}

          <section className="@container overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-label="Daftar rapat">
            <nav className="tanpa-bilah grid grid-cols-[repeat(6,minmax(86px,1fr))] overflow-x-auto px-2 pb-3 pt-4 sm:px-3.5" aria-label="Saring menurut status">
              {[{ k: undefined, l: "Semua", n: semua }, ...STATUS_RAPAT.map((s) => ({ k: s as string | undefined, l: LABEL_STATUS[s], n: jumlah(s) }))].map((x, i) => {
                const pilih = (sp.status || undefined) === x.k;
                return (
                  <Link key={x.l} href={tautan({ status: x.k })} scroll={false} aria-current={pilih ? "true" : undefined} className={cx("group relative grid justify-items-center gap-1.5 rounded-md py-1 text-center text-[13px]", pilih ? "font-semibold text-slate-900" : "font-medium")}>
                    {i > 1 && <span aria-hidden className="absolute right-1/2 top-[25px] w-full border-t-2 border-dashed border-[#f3a878]" />}
                    <b className={cx("relative z-10 grid h-[42px] w-[42px] place-items-center rounded-full text-base ring-[5px] ring-white", pilih ? "bg-brand text-white" : x.n ? "bg-slate-100 text-brand group-hover:bg-slate-200" : "bg-slate-100 font-medium text-slate-500")}>{x.n}</b>
                    {x.l}
                  </Link>
                );
              })}
            </nav>
            <form action="/dashboard" aria-label="Filter rapat" className="flex flex-col gap-2.5 px-3 pb-3.5 sm:flex-row sm:px-4">
              {sp.status && <input type="hidden" name="status" value={sp.status} />}
              <div className="relative min-w-0 flex-1">
                <input type="search" name="q" defaultValue={sp.q} aria-label="Cari rapat" placeholder="Cari nama rapat" className="field-input" style={{ paddingRight: "3rem" }} />
                <button className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 hover:text-link" aria-label="Cari"><Ikon nama="cari" size={20} /></button>
              </div>
              <PilihKirim name="periode" aria-label="Periode" defaultValue={periode ? sp.periode : ""} className="field-input sm:w-auto">{opsiPeriode().map((o) => <option key={o.k} value={o.k}>{o.l}</option>)}</PilihKirim>
            </form>
            {rapat.length === 0 ? (
              <div className="border-t border-slate-200 px-5 py-9 text-center text-sm">
                <b className="block text-base text-slate-900">{adaFilter ? "Tidak ada rapat yang cocok" : "Belum ada rapat"}</b>
                {adaFilter ? "Coba kata kunci, status, atau periode lain." : "Rapat yang melibatkan Anda akan tampil di sini."}
                {adaFilter && <div><LinkButton href="/dashboard" variant="secondary" className="mt-3.5">Tampilkan semua rapat</LinkButton></div>}
              </div>
            ) : (
              <div role="table" aria-label="Daftar rapat" className="text-sm">
                <div role="row" className="sr-only border-y border-slate-200 bg-slate-50 text-[12.5px] text-slate-500 @2xl:not-sr-only @2xl:grid @2xl:grid-cols-[minmax(0,1fr)_repeat(5,54px)_164px] @2xl:px-4 @2xl:py-2">
                  {["Rapat", "Notulen", "Hadir", "Foto", "Survei", "TTD", "Langkah berikutnya"].map((h, i) => <span key={h} role="columnheader" className={i ? "text-center" : undefined}>{h}</span>)}
                </div>
                {rapat.map((r) => {
                  const a = langkah(r);
                  const sel = [
                    { l: "Notulen", v: r.poin.length ? <Cek ok /> : null },
                    { l: "Hadir", v: cnt(hadir, r._id) || null },
                    { l: "Foto", v: cnt(foto, r._id) || null },
                    { l: "Survei", v: cnt(survey, r._id) || null },
                    { l: "TTD", v: ttd(r) || null },
                  ];
                  return (
                    <div role="row" key={String(r._id)} className="grid grid-cols-5 items-center gap-y-3 border-t border-slate-200 px-3 py-3.5 first:border-t-0 hover:bg-slate-50/60 @2xl:grid-cols-[minmax(0,1fr)_repeat(5,54px)_164px] @2xl:px-4 @2xl:py-2.5">
                      <div role="cell" className="col-span-5 flex min-w-0 items-center gap-3.5 @2xl:col-span-1">
                        <KotakTanggal tanggal={r.mulai} tone={sisaHari(r.mulai) === 0 ? "aksen" : "netral"} />
                        <div className="min-w-0">
                          <Link href={`/rapat/${r._id}`} className="break-words text-[15px] font-semibold leading-snug text-slate-900 hover:underline">{r.namaRtm}</Link>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500"><StatusBadge status={r.status} />{fmtTanggalPendek(r.mulai).slice(-4)}</p>
                        </div>
                      </div>
                      {sel.map((x) => (
                        <div role="cell" key={x.l} className="grid justify-items-center gap-0.5 text-center tabular-nums">
                          {x.v ? <span className="font-semibold text-slate-900">{x.v}</span> : <span className="text-slate-500"><span aria-hidden>–</span><span className="sr-only">Belum ada</span></span>}
                          <span aria-hidden className="text-xs text-slate-500 @2xl:hidden">{x.l}</span>
                        </div>
                      ))}
                      <div role="cell" className="col-span-5 @2xl:col-span-1 @2xl:pl-2.5">
                        <LinkButton href={a.href} variant={a.utama ? "primary" : "secondary"} className={cx("w-full whitespace-nowrap @2xl:min-h-10 @2xl:px-2 @2xl:text-[13px]", !a.utama && "border-slate-200 text-brand")}>{a.label}</LinkButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-1">
          <Card title="Tindak lanjut jatuh tempo">
            {lewat > 0 && <Link href="/tindak-lanjut?tenggat=lewat" className="mb-1 flex min-h-11 items-center rounded-md bg-red-100 px-3.5 text-[13px] font-semibold text-red-700 hover:underline">{lewat} sudah lewat target</Link>}
            {dekat.length === 0 ? (
              <p className="py-2 text-sm text-slate-500">Tidak ada yang jatuh tempo dalam 14 hari ke depan.</p>
            ) : (
              <ul className="divide-y divide-slate-200 text-sm">
                {dekat.map(({ p, sisa }) => (
                  <li key={String(p._id)} className="flex items-center gap-3 py-3">
                    <LingkarHari hari={sisa} />
                    <div className="min-w-0"><b className="line-clamp-2 break-words font-semibold leading-snug text-slate-900">{p.topik || p.rencanaTindakan || "(tanpa topik)"}</b><span className="text-[13px] text-slate-500">{namaPic(p)}, {fmtTanggalPendek(p.target!)}</span></div>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/tindak-lanjut" className="tautan mt-1 inline-flex min-h-11 items-center text-sm">Lihat semua tindak lanjut</Link>
          </Card>
          {punya(u, "auditor", "admin") && (
            <Card krem>
              <ArtPaket className="mb-2.5 block h-[92px]" />
              <h2 className="text-[17px] font-bold text-slate-900">Paket audit</h2>
              <p className="mt-1 text-sm">Unduh semua risalah yang sudah selesai dalam satu periode.</p>
              <LinkButton href={periode ? `/audit?dari=${periode.dari}&sampai=${periode.sampai}` : "/audit"} variant="secondary" className="mt-3.5 w-full bg-transparent">Buka paket audit</LinkButton>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
