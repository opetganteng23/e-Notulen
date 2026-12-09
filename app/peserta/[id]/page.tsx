import Image from "next/image";
import Link from "next/link";
import { Types } from "@/lib/odm";
import { db } from "@/lib/db";
import { Kehadiran, Masukan, Rapat, Unit, poinOf } from "@/models";
import { FormMasukan } from "./FormMasukan";
import { sesiPeserta } from "@/lib/peserta";
import { Alert, Card, StatusBadge } from "@/components/ui";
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
  const kerangka = (isi: React.ReactNode) => (
    <div className="min-h-dvh bg-slate-100">
      <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:py-10">
        <div className="mb-4 flex items-center gap-2">
          <Image src="/img/ailo-logo.png" alt="AILO" width={32} height={32} className="h-8 w-8" />
          <span className="text-sm font-semibold text-slate-700">e-Notulen AILO</span>
        </div>
        {isi}
      </div>
    </div>
  );
  if (!h || !r) {
    return kerangka(
      <Card title="Akses ditolak">
        <p className="text-sm text-slate-700">Notulensi hanya bisa dibuka setelah Anda mengisi daftar hadir lewat QR rapat ini, dari perangkat yang sama. Pindai ulang QR di layar rapat, isi identitas Anda, lalu buka notulensinya.</p>
        <Link href="/login" className="mt-3 inline-block text-sm font-medium text-brand hover:underline">Staf internal? Masuk dengan akun</Link>
      </Card>,
    );
  }
  const unit = await Unit.findById(r.unitId, { nama: 1 }).lean();
  const hadir = await Kehadiran.countDocuments({ rapatId: r._id, dihapus: null });
  const poin = poinOf(r);
  const punyaku = await Masukan.find({ rapatId: r._id, kehadiranId: h._id }).sort({ createdAt: -1 }).lean();
  const diterima = await Masukan.find({ rapatId: r._id, status: "diterima" }).sort({ createdAt: 1 }).lean();
  const materi = (r.materi ?? []).map((n) => KLASIFIKASI.find((k) => k.no === n)?.pendek).filter(Boolean);
  const sedangDisusun = ["draft", "berlangsung"].includes(r.status);
  return kerangka(
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{r.namaRtm}</h1>
        <p className="mt-1 text-sm text-slate-600">{unit?.nama} · {fmtHariTanggal(r.mulai)} · {fmtJam(r.mulai)} sampai {fmtJam(r.selesai)} WIB</p>
        <div className="mt-2"><StatusBadge status={r.status} /></div>
      </div>
      {sedangDisusun && <Alert tone="info">Notulensi masih disusun oleh notulis. Muat ulang halaman ini nanti untuk melihat versi terbaru.</Alert>}
      <Card title="Ringkasan rapat">
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[9rem_1fr]">
          <dt className="text-slate-500">Anda tercatat hadir</dt><dd className="font-medium">{h.nama} pukul {fmtJam(h.checkInAt!)}</dd>
          <dt className="text-slate-500">Jumlah hadir</dt><dd>{hadir} orang</dd>
          {r.agenda && (<><dt className="text-slate-500">Agenda</dt><dd className="whitespace-pre-line">{r.agenda}</dd></>)}
          {materi.length > 0 && (<><dt className="text-slate-500">Materi</dt><dd>{materi.join(", ")}</dd></>)}
        </dl>
      </Card>
      {r.ringkasan && (
        <Card title="Ringkasan notulensi"><p className="whitespace-pre-line text-sm text-slate-800">{r.ringkasan}</p></Card>
      )}
      <Card title={`Poin pembahasan (${poin.length})`}>
        {poin.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada poin yang dicatat.</p>
        ) : (
          <ol className="space-y-4">
            {poin.map((p, i) => (
              <li key={String(p._id)} className="border-l-4 border-brand/30 pl-3 text-sm">
                <div className="font-semibold text-slate-900">{i + 1}. {p.topik || "(tanpa topik)"}</div>
                {p.pembahasan && <p className="mt-1 whitespace-pre-line text-slate-700">{p.pembahasan}</p>}
                {p.rencanaTindakan && <p className="mt-1 text-slate-700"><span className="font-medium">Rencana tindakan:</span> {p.rencanaTindakan}</p>}
                {p.luaran && <p className="text-slate-700"><span className="font-medium">Luaran:</span> {p.luaran}</p>}
                <p className="mt-1 text-xs text-slate-500">PIC: {p.pic?.nama || "belum ditentukan"}{p.target ? ` · target ${fmtTanggalPendek(p.target)}` : ""}</p>
              </li>
            ))}
          </ol>
        )}
      </Card>
      {diterima.length > 0 && (
        <Card title="Masukan peserta yang diterima notulis">
          <ul className="space-y-2 text-sm">
            {diterima.map((m) => (<li key={String(m._id)}><span className="text-xs text-slate-500">{m.poinNo ? `Poin ${m.poinNo}` : "Umum"}: </span>{m.teks}</li>))}
          </ul>
        </Card>
      )}
      {r.status !== "closed" && (
        <Card title="Kirim masukan atau koreksi">
          <p className="mb-3 text-sm text-slate-600">Masukan Anda masuk antrean dan diperiksa notulis. Isi notulen tidak berubah sampai notulis menerimanya.</p>
          <FormMasukan rapatId={String(r._id)} jumlahPoin={poin.length} />
          {punyaku.length > 0 && (
            <ul className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-sm">
              {punyaku.map((m) => (<li key={String(m._id)}><span className="font-medium">{m.status === "baru" ? "Menunggu pemeriksaan" : m.status === "diterima" ? "Diterima" : "Tidak diterima"}:</span> {m.teks}</li>))}
            </ul>
          )}
        </Card>
      )}
      <p className="text-xs text-slate-500">Halaman ini hanya baca dan hanya berlaku di perangkat Anda untuk rapat ini.</p>
    </div>,
  );
}
