import Link from "next/link";
import { notFound } from "next/navigation";
import { Types } from "@/lib/odm";
import { punya, requirePageUser } from "@/lib/auth";
import { Rapat, User, Kehadiran, SurveyRespon, SurveyToken, Log, poinOf } from "@/models";
import { Card, LinkButton, PageHeader, StatusBadge, cx } from "@/components/ui";
import { Stepper } from "@/components/rapat/Stepper";
import { RapatActions } from "@/components/rapat/RapatActions";
import { NotulensiEditor, type PoinC } from "@/components/rapat/NotulensiEditor";
import { HadirPanel } from "@/components/rapat/HadirPanel";
import { FotoPanel } from "@/components/rapat/FotoPanel";
import { QrPanel } from "@/components/rapat/QrPanel";
import { LiveCount } from "@/components/rapat/LiveCount";
import { bolehDataPribadi, bolehEdit, bolehLihat, checklist, hitungBukti, isAdminUnit, isNotulis, isPenyetuju } from "@/lib/rapat";
import { cekOtomatis } from "@/lib/status";
import { presensiAktif } from "@/lib/presensi";
import { pesanAnonimitas, rekapSurvey } from "@/lib/survey";
import { dateToWibHm, dateToWibYmd, fmtHariTanggal, fmtJam, fmtWaktu } from "@/lib/time";
import { linkPresensi, qrDataUrl } from "@/lib/qr";

const TABS = [
  { k: "notulensi", l: "Notulensi" },
  { k: "hadir", l: "Daftar hadir" },
  { k: "foto", l: "Foto & materi" },
  { k: "survey", l: "Survey" },
  { k: "qr", l: "QR presensi" },
  { k: "log", l: "Log" },
] as const;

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
  const jendela = bedaHari ? `${fmtWaktu(r.presensi!.bukaAt!)} – ${fmtWaktu(r.presensi!.tutupAt!)} WIB` : `${fmtJam(r.presensi!.bukaAt!)}–${fmtJam(r.presensi!.tutupAt!)} WIB`;
  // FR-B2: hanya admin unit yang boleh mengatur jam QR
  const jadwal = editable && isAdminUnit(u, r) ? { buka: `${dateToWibYmd(r.presensi!.bukaAt!)}T${dateToWibHm(r.presensi!.bukaAt!)}`, tutup: `${dateToWibYmd(r.presensi!.tutupAt!)}T${dateToWibHm(r.presensi!.tutupAt!)}`, kustom: !!r.presensi?.jendelaKustom } : undefined;
  const cl = checklist(r, bukti);
  const terakhir = hadir.at(-1);
  const tempat = r.tempat?.jenis === "zoom" ? "Zoom" : r.tempat?.jenis === "hybrid" ? `${r.tempat?.ruang} + Zoom` : r.tempat?.ruang;
  const poinC: PoinC[] = poinOf(r).map((p) => ({
    _id: String(p._id),
    key: String(p._id),
    topik: p.topik ?? "",
    pembahasan: p.pembahasan ?? "",
    klasifikasiNo: p.klasifikasiNo ?? null,
    rencanaTindakan: p.rencanaTindakan ?? "",
    luaran: p.luaran ?? "",
    pic: { userId: p.pic?.userId ? String(p.pic.userId) : null, nama: p.pic?.nama ?? "", email: p.pic?.email ?? "", kehadiranId: p.pic?.kehadiranId ? String(p.pic.kehadiranId) : null },
    target: p.target ? dateToWibYmd(p.target) : null,
    status: (p.status ?? "Open") as PoinC["status"],
    asalPoinId: p.asalPoinId ? String(p.asalPoinId) : null,
  }));

  let konten: React.ReactNode = null;
  if (tab === "hadir") konten = <HadirPanel rapatId={id} bolehTambah={editable} admin={isAdminUnit(u, r)} live={aktif} undangan={r.undangan ?? []} />;
  else if (tab === "foto") konten = <FotoPanel rapatId={id} editable={editable} zoom={r.tempat?.jenis !== "ruang"} />;
  else if (tab === "qr" && lihatQr) konten = <div className="mx-auto max-w-sm"><QrPanel rapatId={id} qr={qr} link={link} aktif={aktif} jendela={jendela} override={r.presensi?.override ?? "auto"} bolehAtur={editable} jadwal={jadwal} /></div>;
  else if (tab === "survey") {
    const respon = await SurveyRespon.find({ rapatId: r._id }).lean();
    const s = rekapSurvey(respon, hadir.length, r.surveyLabel);
    konten =
      r.opsi?.survey === false ? (
        <p className="text-sm text-slate-500">Survey tidak diaktifkan untuk rapat ini.</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <div className="rounded-lg bg-slate-50 p-3"><div className="text-2xl font-semibold">{s.responden} / {s.totalHadir}</div><div className="text-xs text-slate-600">Responden</div></div>
            <div className="rounded-lg bg-slate-50 p-3"><div className="text-2xl font-semibold">{s.indeks !== null ? `${s.indeks}%` : "–"}</div><div className="text-xs text-slate-600">Indeks kepuasan</div></div>
          </div>
          {!s.tampil ? (
            <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><b>Rincian survey disembunyikan demi anonimitas.</b> {pesanAnonimitas(s.responden)}</div>
          ) : (
            <>
              <ul className="space-y-2">
                {s.rata.map((x) => (
                  <li key={x.key} className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm sm:grid-cols-[16rem_1fr_auto]">
                    <span>{x.label}</span>
                    <span className="order-3 col-span-2 h-2 rounded bg-slate-100 sm:order-none sm:col-span-1"><span className="block h-2 rounded bg-brand" style={{ width: `${(x.nilai / 5) * 100}%` }} /></span>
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
          <p className="text-xs text-slate-500">Jawaban survey disimpan terpisah dari identitas peserta; sistem hanya menyimpan bahwa peserta sudah mengisi.</p>
        </div>
      );
  } else if (tab === "log" && lihatLog) {
    const logs = await Log.find({ rapatId: r._id }).sort({ at: -1 }).limit(200).lean();
    konten = (
      <ul className="space-y-2 text-sm">
        {logs.map((l) => (
          <li key={String(l._id)} className="rounded-lg bg-slate-50 p-2"><span className="text-xs text-slate-500">{fmtWaktu((l as unknown as { at: Date }).at)} · {l.aktor}</span><div>{l.detail || l.aksi}</div></li>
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
      />
    );
  }

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        back={{ href: "/dashboard", label: "Dashboard" }}
        title={<span className="flex flex-wrap items-center gap-2">{r.namaRtm} <StatusBadge status={r.status} /></span>}
        subtitle={`${fmtHariTanggal(r.mulai)} · ${fmtJam(r.mulai)}–${fmtJam(r.selesai)} WIB · ${tempat || "-"} · Notulis: ${notulis?.nama ?? "-"} · Penyetuju: ${penyetuju?.nama ?? "-"}${r.nomorDokumen ? ` · ${r.nomorDokumen} v${r.versiAktif}` : ""}`}
        actions={
          isAdminUnit(u, r) ? (
            <div className="flex flex-wrap gap-2">
              <LinkButton variant="secondary" href={`/rapat/new?dari=${id}`} title="Salin agenda, materi, peserta, dan petugas ke rapat baru">Duplikat sebagai template</LinkButton>
              {["draft", "berlangsung"].includes(r.status) && <LinkButton variant="secondary" href={`/rapat/${id}/edit`}>Ubah identitas</LinkButton>}
            </div>
          ) : undefined
        }
      />
      <div className="mb-4"><Stepper status={r.status} /></div>
      <div className={cx("grid gap-4", tab === "notulensi" ? "2xl:grid-cols-[minmax(0,1fr)_300px]" : "lg:grid-cols-[minmax(0,1fr)_300px]")}>
        <div className="min-w-0">
          <nav className="scroll-x mb-3 flex gap-1 border-b border-slate-200" aria-label="Bagian rapat">
            {TABS.filter((t) => (t.k !== "qr" || lihatQr) && (t.k !== "log" || lihatLog)).map((t) => (
              <Link key={t.k} href={`/rapat/${id}?tab=${t.k}`} scroll={false} className={cx("whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold", tab === t.k ? "border-brand text-brand" : "border-transparent text-slate-600 hover:text-slate-900")}>
                {t.l}{t.k === "hadir" && ` (${bukti.hadir})`}{t.k === "foto" && ` (${bukti.foto})`}{t.k === "survey" && ` (${nSurvey})`}
              </Link>
            ))}
          </nav>
          <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">{konten}</div>
        </div>
        <aside className={cx("space-y-4", tab === "notulensi" && "md:grid md:grid-cols-2 md:gap-4 md:space-y-0 2xl:block 2xl:space-y-4")}>
          {lihatQr && ["draft", "berlangsung"].includes(r.status) && tab !== "qr" && (
            <Card title="QR presensi">
              <QrPanel rapatId={id} qr={qr} link={link} aktif={aktif} jendela={jendela} override={r.presensi?.override ?? "auto"} bolehAtur={editable} jadwal={jadwal} kecil />
            </Card>
          )}
          <Card title="Kehadiran">
            <LiveCount rapatId={id} aktif={aktif} awal={{ total: bukti.hadir, survey: nSurvey, terakhir: terakhir ? { nama: terakhir.nama, at: new Date(terakhir.checkInAt!).toISOString() } : null }} />
          </Card>
          <Card title="Langkah berikutnya">
            <RapatActions
              id={id}
              status={r.status}
              peran={{ admin: isAdminUnit(u, r), notulis: isNotulis(u, r), penyetuju: isPenyetuju(u, r) }}
              checklist={cl}
              revisi={((r.revisiCatatan ?? []) as { oleh?: string; catatan?: string; at?: Date; jenis?: string }[]).map((x) => ({ oleh: x.oleh ?? "", catatan: x.catatan ?? "", at: x.at ? new Date(x.at).toISOString() : "", jenis: x.jenis ?? "" }))}
            />
          </Card>
          {punya(u, "auditor") && !punya(u, "admin", "notulis", "penyetuju") && <p className="text-xs text-slate-500">Mode auditor: hanya baca.</p>}
        </aside>
      </div>
    </div>
  );
}
