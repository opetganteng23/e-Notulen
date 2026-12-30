import { notFound } from "next/navigation";
import { Types } from "@/lib/odm";
import { requirePageUser } from "@/lib/auth";
import { Masukan, Rapat } from "@/models";
import { bolehEdit, bolehLihat } from "@/lib/rapat";
import { Badge, Card, PageHeader } from "@/components/ui";
import { fmtWaktu } from "@/lib/time";
import { AksiMasukan } from "./AksiMasukan";

export const metadata = { title: "Masukan peserta" };

export default async function MasukanPeserta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requirePageUser(undefined, `/rapat/${id}/masukan`);
  if (!Types.ObjectId.isValid(id)) notFound();
  const r = await Rapat.findById(id).lean();
  if (!r || !(await bolehLihat(u, r)) || !bolehEdit(u, r)) notFound();
  const list = await Masukan.find({ rapatId: r._id }).sort({ createdAt: -1 }).lean();
  const tone = { baru: "amber", diterima: "green", ditolak: "slate" } as const;
  const LABEL = { baru: "Menunggu diperiksa", diterima: "Diterima", ditolak: "Tidak diterima" } as const;
  return (
    <div className="max-w-3xl">
      <PageHeader back={{ href: `/rapat/${id}`, label: r.namaRtm }} title="Masukan peserta" subtitle={"Masukan yang Anda terima tampil ke peserta lain. Yang ditolak tidak."} />
      <Card title={`${list.length} masukan`}>
        {list.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Belum ada masukan dari peserta.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {list.map((m) => (
              <li key={String(m._id)} className="py-4 text-sm first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{m.nama}</span>
                  <Badge tone={tone[m.status]}>{LABEL[m.status]}</Badge>
                  <span className="text-xs text-slate-500">{m.poinNo ? `Poin ${m.poinNo}` : "Umum"} · {fmtWaktu((m as unknown as { createdAt: Date }).createdAt)}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-slate-800">{m.teks}</p>
                {m.status === "baru" && <AksiMasukan rapatId={id} mid={String(m._id)} />}
                {m.catatanNotulis && <p className="mt-1 text-xs text-slate-500">Catatan notulis: {m.catatanNotulis}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
