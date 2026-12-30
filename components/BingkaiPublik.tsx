import Link from "next/link";
import type { ReactNode } from "react";
import { Merek } from "@/components/landing/LandingNav";
import { cx } from "@/components/ui";

/** Bingkai halaman tanpa sidebar: bilah teal dengan merek, lalu isi. */
export function BingkaiPublik({ children, lebar = "max-w-xl", href = "/" }: { children: ReactNode; lebar?: string; href?: string }) {
  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="bg-brand text-white">
        <div className={cx("mx-auto flex min-h-16 items-center px-4", lebar)}>
          <Link href={href} className="flex items-center gap-3 font-semibold"><Merek /></Link>
        </div>
      </header>
      <main className={cx("mx-auto w-full px-4 py-5 sm:py-8", lebar)}>{children}</main>
    </div>
  );
}
