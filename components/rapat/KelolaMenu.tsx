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
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-white/55 px-4 text-sm font-semibold text-white hover:bg-white/10"
      >
        Kelola
        <Ikon nama="buka" size={16} className={cx("transition", buka && "rotate-180")} />
      </button>
      {buka && (
        <div role="menu" className="g-buka absolute right-0 z-30 mt-1 w-64 max-w-[calc(100vw-4rem)] rounded-xl border border-slate-200 bg-white p-1.5 text-slate-900 shadow-lg">
          {items.map((it) => (
            <Link
              key={it.href}
              role="menuitem"
              href={it.href}
              onClick={() => setBuka(false)}
              className={cx("flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-slate-100", it.pisah && "mt-1")}
            >
              <Ikon nama={it.ikon} size={18} className="text-link" />
              {it.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
