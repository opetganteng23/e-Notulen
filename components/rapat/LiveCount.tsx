"use client";
import { useEffect, useState } from "react";

export function LiveCount({ rapatId, awal, aktif }: { rapatId: string; awal: { total: number; survey: number; terakhir: { nama: string; at: string } | null }; aktif: boolean }) {
  const [d, setD] = useState(awal);
  useEffect(() => {
    if (!aktif) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/rapat/${rapatId}/live`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      if (r) setD(r);
    }, 5000);
    return () => clearInterval(t);
  }, [rapatId, aktif]);
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="rounded-lg bg-slate-50 p-3"><div className="text-2xl font-semibold">{d.total}</div><div className="text-xs text-slate-600">Hadir{aktif && " (live)"}</div></div>
      <div className="rounded-lg bg-slate-50 p-3"><div className="text-2xl font-semibold">{d.survey}</div><div className="text-xs text-slate-600">Survey terisi</div></div>
      {d.terakhir && <div className="col-span-2 truncate text-xs text-slate-500">Terakhir: {d.terakhir.nama} · {new Date(d.terakhir.at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}</div>}
    </div>
  );
}
