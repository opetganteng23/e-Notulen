import Image from "next/image";
import { cx } from "@/components/ui";

const Garis = ({ className }: { className?: string }) => <span aria-hidden className={cx("h-7 w-px shrink-0", className)} />;

/** Logo Telkom University dan AILO, diikuti nama aplikasi. Bawaan: logo putih untuk latar berwarna; `terang`: logo berwarna untuk latar putih. `tumpuk`: nama di baris kedua (sidebar). */
export function Merek({ sub, tumpuk, ringkas, terang }: { terang?: boolean; sub?: string; tumpuk?: boolean; ringkas?: boolean }) {
  const garis = terang ? "bg-slate-300" : "bg-white/35";
  return (
    <span className={cx("flex items-center gap-x-2.5 gap-y-3 sm:gap-x-3", tumpuk && "flex-wrap")}>
      <Image src={terang ? "/img/telkom-university.png" : "/img/telkom-university-putih.png"} alt="Telkom University" width={412} height={138} sizes="90px" className={cx("h-[26px] w-auto shrink-0", !tumpuk && "sm:h-[30px]")} />
      <Garis className={garis} />
      <Image src={terang ? "/img/ailo-horizontal.png" : "/img/ailo-horizontal-putih.png"} alt="AILO" width={380} height={120} sizes="110px" className={cx("h-[29px] w-auto shrink-0", !tumpuk && "sm:h-[34px]")} />
      {!tumpuk && <Garis className={cx(garis, ringkas && "max-[480px]:hidden")} />}
      <span className={cx("min-w-0 leading-tight", tumpuk && "basis-full", ringkas && "max-[480px]:sr-only")}>
        <span className={cx("block whitespace-nowrap text-[15px] font-semibold", terang ? "text-slate-900" : "text-white")}>e-Notulen</span>
        {sub && <span className={cx("block truncate text-xs font-normal", !tumpuk && "hidden sm:block")}>{sub}</span>}
      </span>
    </span>
  );
}
