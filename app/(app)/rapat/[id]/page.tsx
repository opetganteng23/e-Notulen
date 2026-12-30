import Link from "next/link";
import { notFound } from "next/navigation";
import { Types } from "@/lib/odm";
import { getUser, punya, requirePageUser } from "@/lib/auth";
import { Rapat, User, Kehadiran, SurveyRespon, SurveyToken, Log, DokumenFinal, Masukan } from "@/models";
import { poinKeKlien } from "@/lib/notulensi";
import { Alert, Badge, Card, LinkButton, Sorotan, cx } from "@/components/ui";
import { LABEL_STATUS, labelPeran, type StatusRapat } from "@/lib/klasifikasi";
import { Ikon, type NamaIkon } from "@/components/icons";
import { Stepper } from "@/components/rapat/Stepper";
import { RapatActions } from "@/components/rapat/RapatActions";
import { NotulensiEditor, type PoinC } from "@/components/rapat/NotulensiEditor";
import { HadirPanel } from "@/components/rapat/HadirPanel";
import { FotoPanel } from "@/components/rapat/FotoPanel";
import { QrPanel } from "@/components/rapat/QrPanel";
import { KelolaMenu, type ItemKelola } from "@/components/rapat/KelolaMenu";
import { LiveCount } from "@/components/rapat/LiveCount";
import { bolehDataPribadi, bolehEdit, bolehLihat, checklist, hitungBukti, isAdminUnit, isNotulis, isPenyetuju } from "@/lib/rapat";
import { cekOtomatis } from "@/lib/status";
import { presensiAktif } from "@/lib/presensi";
import { pesanAnonimitas, rekapSurvey } from "@/lib/survey";
import { dateToWibHm, dateToWibYmd, fmtHariTanggal, fmtJam, fmtWaktu } from "@/lib/time";
import { linkPresensi, qrDataUrl } from "@/lib/qr";

const TABS = [
  { k: "notulensi", l: "Notulensi", ikon: "tanda" },
  { k: "hadir", l: "Hadir", ikon: "hadir" },
  { k: "foto", l: "Foto", ikon: "foto" },
  { k: "dokumen", l: "Dokumen", ikon: "dokumen" },
] as const;
const KELOLA_JUDUL: Record<string, string> = { qr: "QR presensi", survey: "Survei kepuasan", log: "Log aktivitas" };

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await getUser();
  if (!u || !Types.ObjectId.isValid(id)) return { title: "Ruang rapat" };
  const r = await Rapat.findById(id).lean();
  if (!r || !(await bolehLihat(u, r))) return { title: "Ruang rapat" };
  return { title: r.namaRtm };
}

export default async function RuangRapat({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab = "notulensi" } = await searchParams;
  const u = await requirePageUser(undefined, `/rapat/${id}`);
  if (!Types.ObjectId.isValid(id)) notFound();
  let r = await Rapat.findById(id).lean();
  if (!r || !(await bolehLihat(u, r))) notFound();
  if (await cekOtomatis(r)) r = (await Rapat.findById(id).lean())!;

  const [notulis, penyetuju, bukti, users, hadir, nSurvey] = await Promise.all([
    User.findById(r.notulisId).lean(),
    User.findById(r.penyetujuId).lean(),
    hitungBukti(r._id),
    User.find({ unitId: r.unitId, aktif: true }).sort({ nama: 1 }).lean(),
    Kehadiran.find({ rapatId: r._id, dihapus: null }).sort({ checkInAt: 1 }).lean(),
    SurveyToken.countDocuments({ rapatId: r._id, dipakaiAt: { $ne: null } }),
  ]);
  const editable = ["draft", "berlangsung"].includes(r.status) && bolehEdit(u, r);
  // Link/QR presensi dan log hanya untuk pengelola rapat; peserta biasa tidak melihatnya (QR tidak bisa diteruskan).
  const lihatQr = bolehEdit(u, r);
  const lihatLog = bolehDataPribadi(u, r);
  const aktif = presensiAktif(r.presensi ?? {}, r.status);
  const link = linkPresensi(r.presensi!.token);
  const qr = await qrDataUrl(link);
  const bedaHari = dateToWibYmd(r.presensi!.bukaAt!) !== dateToWibYmd(r.mulai) || dateToWibYmd(r.presensi!.tutupAt!) !== dateToWibYmd(r.mulai);
  const jendela = bedaHari ? `${fmtWaktu(r.presensi!.bukaAt!)} sampai ${fmtWaktu(r.presensi!.tutupAt!)} WIB` : `${fmtJam(r.presensi!.bukaAt!)}-${fmtJam(r.presensi!.tutupAt!)} WIB`;
  // FR-B2: hanya admin unit yang boleh mengatur jam QR
  const jadwal = editable && isAdminUnit(u, r) ? { buka: `${dateToWibYmd(r.presensi!.bukaAt!)}T${dateToWibHm(r.presensi!.bukaAt!)}`, tutup: `${dateToWibYmd(r.presensi!.tutupAt!)}T${dateToWibHm(r.presensi!.tutupAt!)}`, kustom: !!r.presensi?.jendelaKustom } : undefined;
  const cl = checklist(r, bukti);
  const terakhir = hadir.at(-1);
  const tempat = r.tempat?.jenis === "zoom" ? "Zoom" : r.tempat?.jenis === "hybrid" ? `${r.tempat?.ruang} + Zoom` : r.tempat?.ruang;
  const poinC = poinKeKlien(r) as PoinC[];

  const nMasukan = bolehEdit(u, r) ? await Masukan.countDocuments({ rapatId: r._id, status: "baru" }) : 0;
  const hitung = <LiveCount rapatId={id} aktif={aktif} tampilSurvei={r.opsi?.survey !== false} awal={{ total: bukti.hadir, survey: nSurvey, terakhir: terakhir ? { nama: terakhir.nama, at: new Date(terakhir.checkInAt!).toISOString() } : null }} />;
  let konten: React.ReactNode = null;
  if (tab === "hadir") konten = <HadirPanel rapatId={id} bolehTambah={editable} admin={isAdminUnit(u, r)} live={aktif} undangan={r.undangan ?? []} jumlahAwal={bukti.hadir} />;
  else if (tab === "foto") konten = <FotoPanel rapatId={id} editable={editable} zoom={r.tempat?.jenis !== "ruang"} jumlahFotoAwal={bukti.foto} />;
  else if (tab === "qr" && lihatQr) konten = <div className="mx-auto max-w-sm"><QrPanel hitung={hitung} rapatId={id} qr={qr} link={link} aktif={aktif} jendela={jendela} override={r.presensi?.override ?? "auto"} bolehAtur={editable} jadwal={jadwal} /></div>;
  else if (tab === "dokumen") {
    const dok = await DokumenFinal.findOne({ rapatId: r._id, versi: r.versiAktif }).lean();
    const bolehPdf = bolehDataPribadi(u, r);
    const sg = (dok?.signers ?? []) as { _id: unknown; peran: string; nama?: string; status: string }[];
    konten = !dok ? (
      <Alert>Dokumen PDF dibuat otomatis setelah penyetuju menyetujui notulensi. Status rapat saat ini: <b>{LABEL_STATUS[r.status as StatusRapat] ?? r.status}</b>.</Alert>
    ) : (
      <div className="space-y-4">
        <div className="rounded-md border border-slate-200 p-3">
          <div className="text-sm font-semibold text-slate-900">{dok.nomorDokumen}</div>
          <div className="text-xs text-slate-600">Versi {dok.versi}, {dok.halaman} halaman</div>
        </div>
        <ul className="divide-y divide-slate-200 rounded-md border border-slate-200">
          {sg.map((s) => (
            <li key={String(s._id)} className="flex items-center justify-between gap-3 p-3 text-sm">
              <div className="min-w-0"><div className="truncate font-medium">{s.nama}</div><div className="text-xs text-slate-500">{labelPeran(s.peran)}</div></div>
              <Badge tone={s.status === "signed" ? "green" : s.status === "rejected" ? "red" : "amber"}>{s.status === "signed" ? "Sudah tanda tangan" : s.status === "rejected" ? "Menolak" : "Menunggu"}</Badge>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 sm:flex-row">
          <LinkButton href={`/rapat/${id}/finalisasi`}><Ikon nama="tanda" size={18} />Buka halaman tanda tangan</LinkButton>
          {bolehPdf && <LinkButton variant="secondary" href={`/api/rapat/${id}/pdf?versi=${dok.versi}&jenis=${dok.pdfFinalKey ? "final" : "draft"}`} target="_blank"><Ikon nama="berkas" size={18} />Lihat PDF</LinkButton>}
          <LinkButton variant="ghost" href={`/verify/${dok.kodeVerifikasi}`} target="_blank">Verifikasi publik</LinkButton>
        </div>
        {!bolehPdf && <p className="text-xs text-slate-500">PDF memuat NIP dan tanda tangan peserta, jadi hanya dibuka oleh admin, notulis, penyetuju, dan auditor.</p>}
      </div>
    );
  } else if (tab === "survey") {
    const respon = await SurveyRespon.find({ rapatId: r._id }).lean();
    const s = rekapSurvey(respon, hadir.length, r.surveyLabel);
    konten =
      r.opsi?.survey === false ? (
        <p className="text-sm text-slate-500">Survei tidak diaktifkan untuk rapat ini.</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <div className="rounded-md bg-slate-50 p-3"><div className="text-2xl font-semibold">{s.responden} / {s.totalHadir}</div><div className="text-xs text-slate-600">Responden</div></div>
            <div className="rounded-md bg-slate-50 p-3"><div className="text-2xl font-semibold">{s.indeks !== null ? `${s.indeks}%` : "-"}</div><div className="text-xs text-slate-600">Indeks kepuasan</div></div>
          </div>
          {!s.tampil ? (
            <div role="status" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><b>Rincian survei disembunyikan demi anonimitas.</b> {pesanAnonimitas(s.responden)}</div>
          ) : (
            <>
              <ul className="space-y-2">
                {s.rata.map((x) => (
                  <li key={x.key} className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm sm:grid-cols-[16rem_1fr_auto]">
                    <span>{x.label}</span>
                    <span className="order-3 col-span-2 h-2 rounded bg-slate-100 sm:order-none sm:col-span-1"><span className="g-bar block h-2 rounded bg-brand" style={{ width: `${(x.nilai / 5) * 100}%` }} /></span>
                    <b>{x.nilai.toFixed(1)}</b>
                  </li>
                ))}
              </ul>
              <div>
                <h3 className="mb-1 text-sm font-semibold">Masukan peserta (tanpa nama)</h3>
                {s.masukan.length ? <ol className="list-decimal space-y-1 pl-5 text-sm">{s.masukan.map((m, i) => <li key={i}>{m}</li>)}</ol> : <p className="text-sm text-slate-500">Belum ada masukan tertulis.</p>}
              </div>
            </>
          )}
          <p className="text-xs text-slate-500">Jawaban survei disimpan terpisah dari identitas peserta; sistem hanya menyimpan bahwa peserta sudah mengisi.</p>
        </div>
      );
  } else if (tab === "log" && lihatLog) {
    const logs = await Log.find({ rapatId: r._id }).sort({ at: -1 }).limit(200).lean();
    konten = (
      <ul className="space-y-2 text-sm">
        {logs.map((l) => (
          <li key={String(l._id)} className="rounded-md bg-slate-50 p-2"><span className="text-xs text-slate-500">{fmtWaktu((l as unknown as { at: Date }).at)} · {l.aktor}</span><div>{l.detail || l.aksi}</div></li>
        ))}
      </ul>
    );
  } else {
    konten = (
      <NotulensiEditor
        rapatId={id}
        poin={poinC}
        ringkasan={r.ringkasan ?? ""}
        materi={r.materi ?? []}
        users={editable ? users.map((x) => ({ id: String(x._id), nama: x.nama })) : []}
        hadir={hadir.map((h) => ({ id: String(h._id), nama: h.nama, adaEmail: !!h.email }))}
        editable={editable}
        updatedAt={r.notulensiUpdatedAt ? new Date(r.notulensiUpdatedAt).toISOString() : null}
        versi={r.notulensiVersi ?? 0}
      />
    );
  }

  const meta: { ikon: NamaIkon; t: string }[] = [
    { ikon: "tanggal", t: `${fmtHariTanggal(r.mulai)}, ${fmtJam(r.mulai)} sampai ${fmtJam(r.selesai)} WIB` },
    { ikon: r.tempat?.jenis === "zoom" ? "video" : "lokasi", t: tempat || "Tempat belum diisi" },
    { ikon: "ubah", t: `Notulis: ${notulis?.nama ?? "-"}` },
    { ikon: "hadir", t: `Penyetuju: ${penyetuju?.nama ?? "-"}` },
    ...(r.nomorDokumen ? [{ ikon: "rapat" as const, t: `${r.nomorDokumen} v${r.versiAktif}` }] : []),
  ];
  const kelola: ItemKelola[] = [
    ...(lihatQr ? [{ href: `/rapat/${id}?tab=qr`, label: "QR presensi", ikon: "qr" as const }] : []),
    ...(punya(u, "admin", "notulis", "penyetuju", "auditor") ? [{ href: `/rapat/${id}?tab=survey`, label: "Survei kepuasan", ikon: "survey" as const }] : []),
    ...(lihatLog ? [{ href: `/rapat/${id}?tab=log`, label: "Log aktivitas", ikon: "riwayat" as const }] : []),
    ...(isAdminUnit(u, r) && ["draft", "berlangsung"].includes(r.status) ? [{ href: `/rapat/${id}/edit`, label: "Ubah identitas", ikon: "ubah" as const, pisah: true }] : []),
    ...(isAdminUnit(u, r) ? [{ href: `/rapat/new?dari=${id}`, label: "Duplikat sebagai templat", ikon: "tambah" as const }] : []),
  ];

  const adaQr = lihatQr && ["draft", "berlangsung"].includes(r.status);
  const jumlahTab: Record<string, number | undefined> = { notulensi: r.poin.length, hadir: bukti.hadir, foto: bukti.foto };

  return (
    <div>
      <Link href="/dashboard" className="-mt-2 mb-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-link hover:underline"><Ikon nama="kembali" size={18} />Semua rapat</Link>
      <Sorotan className="mb-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h1 className="break-words text-xl font-bold leading-tight text-white sm:text-2xl">{r.namaRtm}</h1>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">{meta.map((m) => <li key={m.t} className="flex min-w-0 items-start gap-1.5"><Ikon nama={m.ikon} size={17} className="mt-0.5 shrink-0" /><span className="min-w-0 break-words">{m.t}</span></li>)}</ul>
          </div>
          <div className="flex shrink-0 gap-2.5">
            {adaQr && <LinkButton href={`/qr/${id}`} target="_blank" className="flex-1 whitespace-nowrap"><Ikon nama="qr" size={18} />Tampilkan QR</LinkButton>}
            {kelola.length > 0 && <div className="flex-1"><KelolaMenu items={kelola} /></div>}
          </div>
        </div>
        <div className="mt-4 border-t border-white/20 pt-4"><Stepper status={r.status} /></div>
      </Sorotan>
      {/* RES-02: mulai 1280 px panel samping berdiri di kanan dan menempel saat digulir, jadi tidak tertimbun editor. */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_304px]">
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white">
          {KELOLA_JUDUL[tab] ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2 sm:px-5">
              <h2 className="text-[17px] font-bold text-slate-900">{KELOLA_JUDUL[tab]}</h2>
              <Link href={`/rapat/${id}`} className="tautan inline-flex min-h-11 items-center text-sm">Kembali ke notulensi</Link>
            </div>
          ) : (
            <nav className="grid grid-cols-4 border-b border-slate-200 sm:flex sm:px-2.5" aria-label="Bagian rapat">
              {TABS.map((t) => (
                <Link key={t.k} href={`/rapat/${id}?tab=${t.k}`} scroll={false} aria-current={tab === t.k ? "page" : undefined} className={cx("-mb-px flex min-h-14 flex-col items-center justify-center gap-0.5 border-b-[3px] px-1 text-xs font-semibold sm:flex-row sm:gap-2 sm:px-4 sm:text-sm", tab === t.k ? "border-aksen text-brand" : "border-transparent text-slate-500 hover:text-slate-900")}>
                  <Ikon nama={t.ikon} size={19} className="hidden sm:block" />
                  {t.l}
                  {jumlahTab[t.k] !== undefined && <span className={cx("rounded-full px-2 text-xs leading-5", !jumlahTab[t.k] && adaQr ? "bg-aksen-muda text-[#8f3907]" : "bg-slate-100 text-slate-700")}>{jumlahTab[t.k]}</span>}
                </Link>
              ))}
            </nav>
          )}
          <div key={tab} className="g-pudar p-3 sm:p-4.5">{konten}</div>
        </section>
        <aside className="tanpa-bilah grid items-start gap-4 md:grid-cols-2 xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:grid-cols-1 xl:overflow-y-auto xl:overscroll-contain">
          <Card>
            <RapatActions
              id={id}
              status={r.status}
              peran={{ admin: isAdminUnit(u, r), notulis: isNotulis(u, r), penyetuju: isPenyetuju(u, r) }}
              checklist={cl}
              revisi={((r.revisiCatatan ?? []) as { oleh?: string; catatan?: string; at?: Date; jenis?: string }[]).map((x) => ({ oleh: x.oleh ?? "", catatan: x.catatan ?? "", at: x.at ? new Date(x.at).toISOString() : "", jenis: x.jenis ?? "" }))}
            />
          </Card>
          {tab !== "qr" && (
            <Card>
              {adaQr ? <QrPanel rapatId={id} qr={qr} link={link} aktif={aktif} jendela={jendela} override={r.presensi?.override ?? "auto"} bolehAtur={editable} jadwal={jadwal} kecil hitung={hitung} /> : hitung}
            </Card>
          )}
          {bolehEdit(u, r) && (
            <Card>
              <div className="flex items-center gap-3">
                <Ikon nama="pesan" size={20} className="shrink-0 text-link" />
                <p className="flex-1 text-sm leading-snug">{nMasukan ? <><b className="block font-semibold text-slate-900">{nMasukan} masukan peserta</b>menunggu diperiksa</> : <><b className="block font-semibold text-slate-900">Masukan peserta</b>Tidak ada yang menunggu</>}</p>
                <Link href={`/rapat/${id}/masukan`} className="tautan inline-flex min-h-11 items-center text-[13px]">{nMasukan ? "Periksa" : "Buka"}</Link>
              </div>
            </Card>
          )}
          {punya(u, "auditor") && !punya(u, "admin", "notulis", "penyetuju") && <p className="text-xs text-slate-500">Mode auditor: hanya baca.</p>}
        </aside>
      </div>
    </div>
  );
}
