"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cx } from "@/components/ui";

const LINKS = [
  { href: "#fitur", label: "Fitur" },
  { href: "#alur", label: "Alur Kerja" },
  { href: "#tindak-lanjut", label: "Tindak Lanjut" },
  { href: "#verifikasi", label: "Cek Risalah" },
];

/** Navigasi landing: lengket di atas, berbayang saat digulir, menu lipat di layar kecil. */
export function LandingNav({ masuk }: { masuk: { href: string; label: string } }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cx(
        "sticky top-0 z-50 border-b backdrop-blur-md transition-colors",
        scrolled || open ? "border-slate-200 bg-white/90" : "border-transparent bg-cloud/80",
        open && "shadow-[0_12px_24px_-12px_rgba(15,35,64,0.18)]",
      )}
    >
      <div className="mx-auto flex min-h-16 w-full max-w-6xl flex-wrap items-center gap-x-8 px-4 sm:px-6 md:h-[68px] md:flex-nowrap">
        <Link href="/" className="flex h-16 items-center gap-2.5 text-[1.02rem] text-slate-900" onClick={() => setOpen(false)}>
          <Image src="/img/ailo-logo.png" alt="AILO" width={34} height={34} priority className="h-[34px] w-[34px]" />
          <span>
            e-Notulen <strong className="font-bold text-ailo">AILO</strong>
          </span>
        </Link>

        <nav className="hidden flex-1 gap-7 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-sm font-medium text-slate-600 transition-colors hover:text-ailo">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden md:flex">
          <Link href={masuk.href} className="lp-btn lp-btn-primary">
            {masuk.label}
          </Link>
        </div>

        <button
          type="button"
          className="ml-auto rounded-lg p-2 text-slate-900 md:hidden"
          aria-label={open ? "Tutup menu" : "Buka menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
          )}
        </button>

        {open && (
          <div className="basis-full pb-4 md:hidden">
            <nav className="flex flex-col">
              {LINKS.map((l) => (
                <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="border-t border-slate-200 py-3 text-sm font-medium text-slate-700">
                  {l.label}
                </a>
              ))}
            </nav>
            <div className="border-t border-slate-200 pt-3.5">
              <Link href={masuk.href} className="lp-btn lp-btn-primary w-full">
                {masuk.label}
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
