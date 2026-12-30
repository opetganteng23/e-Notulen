import { STATUS_RAPAT, LABEL_STATUS } from "@/lib/klasifikasi";
import { Ikon } from "@/components/icons";
import { cx } from "@/components/ui";

/** Lima tahap rapat, dipakai di panel gelap. Di HP hanya label tahap aktif yang tampil, tanpa scroll. */
export function Stepper({ status }: { status: string }) {
  const idx = Math.max(0, STATUS_RAPAT.indexOf(status as (typeof STATUS_RAPAT)[number]));
  const tuntas = status === "closed";
  return (
    <ol className="flex items-center gap-1.5 text-[13px] sm:gap-2 sm:text-sm" aria-label="Tahap rapat">
      {STATUS_RAPAT.map((s, i) => {
        const lewat = i < idx || tuntas;
        const kini = i === idx;
        return (
          <li key={s} aria-current={kini ? "step" : undefined} className={cx("relative flex items-center gap-1.5 sm:gap-2", kini && "shrink-0", i < STATUS_RAPAT.length - 1 && "flex-1")}>
            <span className={cx("grid h-6 w-6 shrink-0 sm:h-7 sm:w-7 place-items-center rounded-full text-xs font-bold sm:text-[13px]", lewat ? "bg-emerald-100 text-emerald-800" : kini ? "bg-aksen text-aksen-tinta" : "border border-white/45 font-semibold text-white")}>{lewat ? <Ikon nama="centang" size={15} strokeWidth={2.6} /> : i + 1}</span>
            <span className={cx("whitespace-nowrap", kini ? "font-semibold text-white" : "sr-only md:not-sr-only")}>{LABEL_STATUS[s]}</span>
            {i < STATUS_RAPAT.length - 1 && <span aria-hidden className={cx("min-w-1 flex-1 max-[350px]:hidden border-t-2 border-dashed", i < idx ? "border-[#f3a878]" : "border-white/30")} />}
          </li>
        );
      })}
    </ol>
  );
}
