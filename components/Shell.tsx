"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { cx } from "@/components/ui";
import { Ikon, type NamaIkon } from "@/components/icons";
import { labelPeran } from "@/lib/klasifikasi";

export type NavItem = { href: string; label: string; ikon: NamaIkon; grup: "utama" | "kelola"; bawah?: boolean };

const GRUP = { utama: "Menu utama", kelola: "Kelola" } as const;

export function Shell({ user, nav, unit, children }: { user: { nama: string; roles: string[] }; nav: NavItem[]; unit: string; children: ReactNode }) {
  const [lainnya, setLainnya] = useState(false);
  const path = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }
  // Ruang rapat (/rapat/...) termasuk menu "Rapat", kecuali halaman Buat rapat yang punya menu sendiri.
  const aktif = (href: string) => path === href || (href !== "/dashboard" && path.startsWith(href)) || (href === "/dashboard" && path.startsWith("/rapat/") && !path.startsWith("/rapat/new"));
  const inisial = user.nama.trim().split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("");
  const peran = user.roles.length ? user.roles.map(labelPeran).join(", ") : "Peserta";

  const brand = (
    <Link href="/dashboard" className="flex min-h-11 items-center gap-3">
      <span className="flex h-9 w-9 items-center justify-center rounded bg-white p-1"><Image src="/img/ailo-logo.png" alt="AILO" width={28} height={28} className="h-7 w-7" /></span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-tight text-white">e-Notulen AILO</span>
        <span className="block max-w-[10.5rem] truncate text-xs text-white/60">{unit}</span>
      </span>
    </Link>
  );

  const daftar = (onNavigate?: () => void) =>
    (["utama", "kelola"] as const).map((g) => {
      const item = nav.filter((n) => n.grup === g);
      if (!item.length) return null;
      return (
        <div key={g} className="mb-5">
          <div className="px-5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">{GRUP[g]}</div>
          {item.map((n) => (
            <Link key={n.href} href={n.href} onClick={onNavigate} aria-current={aktif(n.href) ? "page" : undefined} className={cx("flex items-center gap-3 border-l-[3px] px-5 py-2.5 text-sm font-medium transition-colors", aktif(n.href) ? "border-white bg-white/10 text-white" : "border-transparent text-white/75 hover:bg-white/5 hover:text-white")}>
              <Ikon nama={n.ikon} size={19} />
              {n.label}
            </Link>
          ))}
        </div>
      );
    });

  const akun = (
    <div className="border-t border-white/10 p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-white/15 text-xs font-bold text-white">{inisial || "?"}</span>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">{user.nama}</div>
          <div className="truncate text-xs text-white/60">{peran}</div>
        </div>
      </div>
      <button onClick={logout} className="mt-3 flex w-full items-center gap-2 rounded px-2 py-2 text-sm text-white/75 hover:bg-white/10 hover:text-white">
        <Ikon nama="keluar" size={18} />Keluar
      </button>
    </div>
  );

  const bawah = nav.filter((n) => n.bawah);
  const sisa = nav.filter((n) => !n.bawah);

  return (
    <div className="min-h-dvh bg-slate-100 lg:flex">
      {/* Sidebar desktop */}
      <aside className="no-print hidden w-64 shrink-0 flex-col bg-[#0f2340] lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <div className="border-b border-white/10 p-5">{brand}</div>
        <div className="flex-1 overflow-y-auto py-5">{daftar()}</div>
        {akun}
      </aside>

      {/* Bar atas mobile */}
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between bg-[#0f2340] px-4 lg:hidden">{brand}</header>

      <main className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-6 lg:px-10 lg:pb-10 lg:pt-8">
        <div className="mx-auto w-full max-w-[1600px]">{children}</div>
      </main>

      {/* Navigasi bawah mobile: tujuan utama dalam jangkauan jempol */}
      <nav className="nav-bawah no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" style={{ gridTemplateColumns: `repeat(${bawah.length + 1}, minmax(0, 1fr))` }} aria-label="Menu utama">
        {bawah.map((n) => (
          <Link key={n.href} href={n.href} aria-current={aktif(n.href) ? "page" : undefined} className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold", aktif(n.href) ? "text-brand" : "text-slate-500")}>
            <Ikon nama={n.ikon} size={22} />
            {n.label}
          </Link>
        ))}
        <button onClick={() => setLainnya(true)} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-slate-500" aria-haspopup="dialog">
          <Ikon nama="menu" size={22} />
          Lainnya
        </button>
      </nav>

      {lainnya && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu lainnya">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setLainnya(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-md bg-[#0f2340] pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
              <span className="text-sm font-semibold text-white">Menu</span>
              <button onClick={() => setLainnya(false)} className="rounded p-2 text-white/80 hover:bg-white/10" aria-label="Tutup menu"><Ikon nama="tutup" size={20} /></button>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
              {sisa.length > 0 && (
                <div className="mb-3">
                  {sisa.map((n) => (
                    <Link key={n.href} href={n.href} onClick={() => setLainnya(false)} className={cx("flex items-center gap-3 border-l-[3px] px-5 py-3 text-sm font-medium", aktif(n.href) ? "border-white bg-white/10 text-white" : "border-transparent text-white/80")}>
                      <Ikon nama={n.ikon} size={20} />
                      {n.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            {akun}
          </div>
        </div>
      )}
    </div>
  );
}
