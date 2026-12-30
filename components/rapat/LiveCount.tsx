"use client";
import { useEffect, useState } from "react";

export function LiveCount({ rapatId, awal, aktif, tampilSurvei = true }: { tampilSurvei?: boolean; rapatId: string; awal: { total: number; survey: number; terakhir: { nama: string; at: string } | null }; aktif: boolean }) {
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
    <div className="min-w-0">
      <div className="text-3xl font-bold leading-tight text-slate-900" aria-live="polite">{d.total}</div>
      <div className="text-sm">orang hadir</div>
      {tampilSurvei && <div className="text-[13px] text-slate-500">{d.survey} sudah mengisi survei</div>}
      {d.terakhir && <div className="mt-0.5 truncate text-xs text-slate-500">Terakhir {d.terakhir.nama}, {new Date(d.terakhir.at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(":", ".")}</div>}
    </div>
  );
}
