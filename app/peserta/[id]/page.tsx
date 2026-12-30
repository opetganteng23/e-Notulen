import Link from "next/link";
import { Types } from "@/lib/odm";
import { db } from "@/lib/db";
import { Kehadiran, Masukan, Rapat, Unit, poinOf } from "@/models";
import { FormMasukan } from "./FormMasukan";
import { sesiPeserta } from "@/lib/peserta";
import { BingkaiPublik } from "@/components/BingkaiPublik";
import { Ikon } from "@/components/icons";
import { Alert, Badge, Card, LinkButton, PoinBadge, Sorotan, StatusBadge } from "@/components/ui";
import { KLASIFIKASI } from "@/lib/klasifikasi";
import { fmtHariTanggal, fmtJam, fmtTanggalPendek } from "@/lib/time";

export const metadata = { title: "Notulensi rapat", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Notulensi untuk PESERTA (tanpa akun). Syarat: sudah check-in lewat QR rapat ini dari perangkat ini
 * (cookie bersesi, terikat satu rapat). Hanya baca. Data pribadi peserta lain, email PIC, dan TTD tidak ditampilkan.
 */
export default async function NotulensiPeserta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kid = Types.ObjectId.isValid(id) ? await sesiPeserta(id) : null;
  await db();
  const h = kid && Types.ObjectId.isValid(kid) ? await Kehadiran.findOne({ _id: new Types.ObjectId(kid), rapatId: new Types.ObjectId(id), dihapus: null }).lean() : null;
  const r = h ? await Rapat.findById(id).lean() : null;
  if (!h || !r) {
    return (
      <BingkaiPublik lebar="max-w-[550px]">
        <Card className="mt-4 px-6 py-9 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand text-white"><Ikon nama="kunci" size={30} /></span>
          <h1 className="mt-4 text-[22px] font-bold text-slate-900">Isi daftar hadir dulu</h1>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-700">Notulensi terbuka setelah kehadiran Anda tercatat, dari perangkat yang sama.</p>
          <LinkButton href="/scan" className="mt-5 min-h-12 w-full">Pindai QR rapat</LinkButton>
          <Link href="/login" className="tautan mt-3 inline-flex min-h-11 items-center text-sm">Staf internal? Masuk dengan akun</Link>
        </Card>
      </BingkaiPublik>
    );
  }
  const unit = await Unit.findById(r.unitId, { nama: 1 }).lean();
  const hadir = await Kehadiran.countDocuments({ rapatId: r._id, dihapus: null });
  const poin = poinOf(r);
  const punyaku = await Masukan.find({ rapatId: r._id, kehadiranId: h._id }).sort({ createdAt: -1 }).lean();
  const diterima = await Masukan.find({ rapatId: r._id, status: "diterima" }).sort({ createdAt: 1 }).lean();
  const materi = (r.materi ?? []).map((n) => KLASIFIKASI.find((k) => k.no === n)?.pendek).filter(Boolean);
  const sedangDisusun = ["draft", "berlangsung"].includes(r.status);
  return (
    <BingkaiPublik lebar="max-w-5xl">
      <Sorotan className="mb-4">
        <StatusBadge status={r.status} />
        <h1 className="mt-2 break-words text-xl font-bold leading-tight text-white sm:text-2xl">{r.namaRtm}</h1>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <li className="flex items-start gap-1.5"><Ikon nama="tanggal" size={17} className="mt-0.5 shrink-0" />{fmtHariTanggal(r.mulai)}, {fmtJam(r.mulai)} sampai {fmtJam(r.selesai)} WIB</li>
          {unit?.nama && <li className="flex items-start gap-1.5"><Ikon nama="gedung" size={17} className="mt-0.5 shrink-0" />{unit.nama}</li>}
          <li className="flex items-start gap-1.5"><Ikon nama="hadir" size={17} className="mt-0.5 shrink-0" />{hadir} orang hadir</li>
        </ul>
        <p className="mt-4 flex items-start gap-2 border-t border-white/20 pt-3 text-sm"><Ikon nama="centang" size={18} className="mt-0.5 shrink-0" />{h.nama}, Anda tercatat hadir pukul {fmtJam(h.checkInAt!)}</p>
      </Sorotan>
      {sedangDisusun && <div className="mb-4"><Alert tone="info">Notulensi masih disusun. Muat ulang halaman ini nanti untuk melihat versi terbaru.</Alert></div>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {r.ringkasan && <Card title="Ringkasan"><p className="whitespace-pre-line break-words text-sm text-slate-700">{r.ringkasan}</p></Card>}
          <Card title={`Poin pembahasan (${poin.length})`}>
            {poin.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada poin yang dicatat.</p>
            ) : (
              <ol className="divide-y divide-slate-200">
                {poin.map((p, i) => (
                  <li key={String(p._id)} className="flex gap-3 py-4 text-sm text-slate-700 first:pt-1 last:pb-0">
                    <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
                    <div className="min-w-0 flex-1 space-y-2 break-words">
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1"><h3 className="text-[15px] font-semibold text-slate-900">{p.topik || "Tanpa topik"}</h3><PoinBadge status={p.status ?? "Open"} /></div>
                      {p.pembahasan && <p className="whitespace-pre-line">{p.pembahasan}</p>}
                      {p.rencanaTindakan && <p className="whitespace-pre-line"><b className="block text-[13px] font-semibold text-slate-900">Rencana tindakan</b>{p.rencanaTindakan}</p>}
                      {p.luaran && <p className="whitespace-pre-line"><b className="block text-[13px] font-semibold text-slate-900">Luaran</b>{p.luaran}</p>}
                      <p className="text-[13px] text-slate-500">PIC: {p.pic?.nama || "belum ditentukan"}{p.target ? `, target ${fmtTanggalPendek(p.target)}` : ""}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          {diterima.length > 0 && (
            <Card title="Masukan peserta yang diterima">
              <ul className="space-y-2 text-sm text-slate-700">{diterima.map((m) => <li key={String(m._id)} className="break-words"><b className="font-semibold text-slate-900">{m.poinNo ? `Poin ${m.poinNo}` : "Umum"}:</b> {m.teks}</li>)}</ul>
            </Card>
          )}
        </div>
        <aside className="space-y-4">
          {r.status !== "closed" && (
            <Card title="Ada yang perlu dikoreksi?" sub="Notulis memeriksa masukan Anda lebih dulu.">
              <FormMasukan rapatId={String(r._id)} jumlahPoin={poin.length} />
              {punyaku.length > 0 && (
                <ul className="mt-4 space-y-3 border-t border-slate-200 pt-3 text-sm">
                  {punyaku.map((m) => <li key={String(m._id)} className="break-words"><Badge tone={m.status === "baru" ? "amber" : m.status === "diterima" ? "green" : "slate"}>{m.status === "baru" ? "Menunggu diperiksa" : m.status === "diterima" ? "Diterima" : "Tidak diterima"}</Badge><p className="mt-1">{m.teks}</p></li>)}
                </ul>
              )}
            </Card>
          )}
          {(r.agenda || materi.length > 0) && (
            <Card title="Agenda dan materi">
              {r.agenda && <p className="whitespace-pre-line break-words text-sm text-slate-700">{r.agenda}</p>}
              {materi.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5">{materi.map((m) => <li key={m}><Badge>{m}</Badge></li>)}</ul>}
            </Card>
          )}
          <p className="px-1 text-xs text-slate-500">Halaman ini hanya bisa dibaca dan hanya terbuka di perangkat Anda.</p>
        </aside>
      </div>
    </BingkaiPublik>
  );
}
