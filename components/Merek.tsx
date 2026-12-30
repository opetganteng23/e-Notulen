import Image from "next/image";
import { cx } from "@/components/ui";

const Garis = ({ className }: { className?: string }) => <span aria-hidden className={cx("h-7 w-px shrink-0 bg-white/35", className)} />;

/** Logo putih Telkom University dan AILO untuk latar teal, diikuti nama aplikasi. `tumpuk`: nama di baris kedua (sidebar). */
export function Merek({ sub, tumpuk, ringkas }: { sub?: string; tumpuk?: boolean; ringkas?: boolean }) {
  return (
    <span className={cx("flex items-center gap-x-2.5 gap-y-3 sm:gap-x-3", tumpuk && "flex-wrap")}>
      <Image src="/img/telkom-university-putih.png" alt="Telkom University" width={412} height={138} sizes="90px" className={cx("h-[26px] w-auto shrink-0", !tumpuk && "sm:h-[30px]")} />
      <Garis />
      <Image src="/img/ailo-horizontal-putih.png" alt="AILO" width={380} height={120} sizes="110px" className={cx("h-[29px] w-auto shrink-0", !tumpuk && "sm:h-[34px]")} />
      {!tumpuk && <Garis className={ringkas ? "max-[480px]:hidden" : undefined} />}
      <span className={cx("min-w-0 leading-tight", tumpuk && "basis-full", ringkas && "max-[480px]:sr-only")}>
        <span className="block whitespace-nowrap text-[15px] font-semibold text-white">e-Notulen</span>
        {sub && <span className={cx("block truncate text-xs font-normal", !tumpuk && "hidden sm:block")}>{sub}</span>}
      </span>
    </span>
  );
}
