import { requirePageUser } from "@/lib/auth";
import { Types } from "@/lib/odm";
import { Kehadiran, Rapat } from "@/models";
import { Card, KotakTanggal, PageHeader } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { fmtJam } from "@/lib/time";
import { Pemindai } from "./Pemindai";

export const metadata = { title: "Pindai presensi" };

export default async function Scan() {
  const u = await requirePageUser(undefined, "/scan");
  const hadir = await Kehadiran.find({ userId: new Types.ObjectId(u.id), dihapus: null }).sort({ checkInAt: -1 }).limit(5).lean();
  const rapat = await Rapat.find({ _id: { $in: hadir.map((h) => h.rapatId) } }, { namaRtm: 1, mulai: 1 }).lean();
  return (
    <div>
      <PageHeader title="Pindai presensi" subtitle="Anda sudah masuk, jadi kehadiran tercatat atas nama akun Anda." />
      <Pemindai>
        <Card title="Presensi saya">
          {hadir.length ? (
            <ul className="divide-y divide-slate-200">
              {hadir.map((h) => {
                const r = rapat.find((x) => String(x._id) === String(h.rapatId));
                return r && (
                  <li key={String(h._id)} className="flex items-center gap-3.5 py-2.5"><KotakTanggal tanggal={r.mulai} /><div className="min-w-0 flex-1"><b className="block break-words font-semibold text-slate-900">{r.namaRtm}</b><span className="text-[13px] text-slate-500">Hadir pukul {fmtJam(h.checkInAt)}</span></div><Ikon nama="centang" size={20} className="shrink-0 text-emerald-700" /></li>
                );
              })}
            </ul>
          ) : <p className="text-sm text-slate-500">Belum ada presensi yang tercatat dengan akun ini.</p>}
        </Card>
      </Pemindai>
    </div>
  );
}
