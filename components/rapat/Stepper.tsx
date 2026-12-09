import { STATUS_RAPAT, LABEL_STATUS } from "@/lib/klasifikasi";
import { Ikon } from "@/components/icons";
import { cx } from "@/components/ui";

/** Lima tahap rapat. Di HP: satu baris kotak sama lebar dengan nomor, label tahap aktif ditulis di bawahnya (tanpa scroll). */
export function Stepper({ status }: { status: string }) {
  const idx = Math.max(0, STATUS_RAPAT.indexOf(status as (typeof STATUS_RAPAT)[number]));
  return (
    <div>
      <ol className="grid grid-cols-5 gap-1 text-xs" aria-label="Tahap rapat">
        {STATUS_RAPAT.map((s, i) => (
          <li key={s} aria-current={i === idx ? "step" : undefined} className={cx("flex min-h-9 items-center justify-center gap-1.5 rounded-md px-1 py-1.5 font-semibold sm:justify-start sm:px-2.5", i < idx ? "bg-emerald-50 text-emerald-800" : i === idx ? "bg-brand text-white" : "border border-slate-200 bg-white text-slate-500")}>
            <span className={cx("flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-[10px]", i < idx ? "bg-emerald-600 text-white" : i === idx ? "bg-white text-brand" : "bg-slate-100 text-slate-500")}>{i < idx ? <Ikon nama="centang" size={12} /> : i + 1}</span>
            <span className="hidden truncate sm:inline">{LABEL_STATUS[s]}</span>
          </li>
        ))}
      </ol>
      <p className="mt-1.5 text-xs font-medium text-slate-600 sm:hidden">Tahap {idx + 1} dari {STATUS_RAPAT.length}: {LABEL_STATUS[STATUS_RAPAT[idx]]}</p>
    </div>
  );
}
