"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ikon, type NamaIkon } from "@/components/icons";
import { cx } from "@/components/ui";

export type ItemKelola = { href: string; label: string; ikon: NamaIkon; pisah?: boolean };

/** Menu Kelola ruang rapat: tutup saat klik di luar, tekan Esc, atau memilih item. */
export function KelolaMenu({ items }: { items: ItemKelola[] }) {
  const [buka, setBuka] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const tombol = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!buka) return;
    const klik = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setBuka(false);
    };
    const tekan = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBuka(false);
        tombol.current?.focus();
      }
    };
    document.addEventListener("pointerdown", klik);
    document.addEventListener("keydown", tekan);
    return () => {
      document.removeEventListener("pointerdown", klik);
      document.removeEventListener("keydown", tekan);
    };
  }, [buka]);

  return (
    <div ref={ref} className="relative">
      <button
        ref={tombol}
        type="button"
        onClick={() => setBuka((x) => !x)}
        aria-expanded={buka}
        aria-haspopup="menu"
        aria-label="Kelola rapat"
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:min-h-10 sm:px-4"
      >
        <Ikon nama="atur" size={18} />
        <span className="hidden sm:inline">Kelola</span>
        <Ikon nama="buka" size={16} className={cx("hidden transition sm:block", buka && "rotate-180")} />
      </button>
      {buka && (
        <div role="menu" className="absolute right-0 z-30 mt-1 w-64 rounded-md border border-slate-200 bg-white py-1 shadow-lg">
          {items.map((it) => (
            <Link
              key={it.href}
              role="menuitem"
              href={it.href}
              onClick={() => setBuka(false)}
              className={cx("flex min-h-11 items-center gap-3 px-4 text-sm text-slate-800 hover:bg-slate-50 focus-visible:bg-slate-50", it.pisah && "border-t border-slate-100")}
            >
              <Ikon nama={it.ikon} size={18} />
              {it.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
