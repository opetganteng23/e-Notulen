import { STATUS_RAPAT, LABEL_STATUS } from "@/lib/klasifikasi";
import { cx } from "@/components/ui";

export function Stepper({ status }: { status: string }) {
  const idx = STATUS_RAPAT.indexOf(status as (typeof STATUS_RAPAT)[number]);
  return (
    <ol className="scroll-x flex gap-1 pb-1 text-xs">
      {STATUS_RAPAT.map((s, i) => (
        <li key={s} className={cx("flex min-w-max flex-1 items-center gap-1.5 rounded-lg px-2.5 py-1.5", i < idx ? "bg-emerald-50 text-emerald-800" : i === idx ? "bg-brand text-white" : "bg-slate-100 text-slate-500")}>
          <span className={cx("flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold", i < idx ? "bg-emerald-600 text-white" : i === idx ? "bg-white text-brand" : "bg-white text-slate-500")}>{i < idx ? "✓" : i + 1}</span>
          {LABEL_STATUS[s]}
        </li>
      ))}
    </ol>
  );
}
