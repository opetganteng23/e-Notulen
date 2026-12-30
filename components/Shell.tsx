"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Avatar, cx } from "@/components/ui";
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
  const peran = user.roles.length ? user.roles.map(labelPeran).join(", ") : "Peserta";

  const brand = (
    <Link href="/dashboard" className="flex min-h-11 items-center gap-3" aria-label="e-Notulen AILO, dashboard">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-white"><Image src="/img/ailo-logo.png" alt="" width={30} height={30} className="h-[30px] w-[30px]" /></span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[15px] font-semibold text-white">e-Notulen</span>
        <span className="block max-w-[10.5rem] truncate text-xs">{unit}</span>
      </span>
    </Link>
  );

  const daftar = (["utama", "kelola"] as const).map((g) => {
    const item = nav.filter((n) => n.grup === g);
    if (!item.length) return null;
    return (
      <nav key={g} aria-label={GRUP[g]} className={cx("grid gap-[3px]", g === "kelola" && "mt-3.5 border-t border-white/15 pt-3.5")}>
        {item.map((n) => (
          <Link key={n.href} href={n.href} aria-current={aktif(n.href) ? "page" : undefined} className={cx("flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors", aktif(n.href) ? "bg-white font-semibold text-brand" : "font-medium hover:bg-white/10 hover:text-white")}>
            <Ikon nama={n.ikon} size={20} className={aktif(n.href) ? "text-aksen-teks" : undefined} />
            {n.label}
          </Link>
        ))}
      </nav>
    );
  });

  const akun = (
    <div className="grid grid-cols-[40px_1fr_44px] items-center gap-2.5 border-t border-white/15 pl-2 pt-3.5">
      <Avatar nama={user.nama} />
      <div className="min-w-0 leading-snug">
        <div className="truncate text-sm font-semibold text-white">{user.nama}</div>
        <div className="text-xs">{peran}</div>
      </div>
      <button onClick={logout} aria-label="Keluar" title="Keluar" className="grid h-11 w-11 place-items-center rounded-md hover:bg-white/10 hover:text-white"><Ikon nama="keluar" size={20} /></button>
    </div>
  );

  const bawah = nav.filter((n) => n.bawah);
  const sisa = nav.filter((n) => !n.bawah);

  return (
    <div className="min-h-dvh bg-slate-50 lg:flex">
      {/* Sidebar desktop */}
      <aside className="sisi-gelap no-print hidden w-[248px] shrink-0 flex-col px-3.5 pb-3.5 pt-5 lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <div className="px-2">{brand}</div>
        <div className="tanpa-bilah mt-5 flex-1 overflow-y-auto pb-4">{daftar}</div>
        {akun}
      </aside>

      {/* Bar atas mobile */}
      <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between bg-brand px-4 text-di-gelap sm:px-5 lg:hidden">{brand}</header>

      <main className="min-w-0 flex-1 px-4 pb-24 pt-5 text-slate-700 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10">
        <div className="mx-auto w-full max-w-[1360px]">{children}</div>
      </main>

      {/* Navigasi bawah mobile: tujuan utama dalam jangkauan jempol */}
      <nav className="nav-bawah no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" style={{ gridTemplateColumns: `repeat(${bawah.length + 1}, minmax(0, 1fr))` }} aria-label="Menu utama">
        {bawah.map((n) => (
          <Link key={n.href} href={n.href} aria-current={aktif(n.href) ? "page" : undefined} className={cx("flex min-h-16 flex-col items-center justify-center gap-1 text-xs", aktif(n.href) ? "font-bold text-brand" : "font-medium text-slate-500")}>
            <Ikon nama={n.ikon} size={21} className={aktif(n.href) ? "text-aksen-teks" : undefined} />
            {n.label}
          </Link>
        ))}
        <button onClick={() => setLainnya(true)} className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-slate-500" aria-haspopup="dialog">
          <Ikon nama="menu" size={22} />
          Lainnya
        </button>
      </nav>

      {lainnya && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu lainnya" onKeyDown={(e) => e.key === "Escape" && setLainnya(false)}>
          <div className="absolute inset-0 bg-[rgba(6,40,48,.55)]" onClick={() => setLainnya(false)} />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[85vh] max-w-xl overflow-y-auto rounded-t-3xl bg-white px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3.5">
            <div className="flex items-center justify-between pb-2 pl-2">
              <div><b className="block font-semibold text-slate-900">{user.nama}</b><span className="text-xs text-slate-500">{peran}</span></div>
              <button autoFocus onClick={() => setLainnya(false)} className="grid h-11 w-11 place-items-center rounded-md hover:bg-slate-100" aria-label="Tutup menu"><Ikon nama="tutup" size={20} /></button>
            </div>
            {sisa.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setLainnya(false)} aria-current={aktif(n.href) ? "page" : undefined} className={cx("flex min-h-[50px] items-center gap-3.5 rounded-md px-2 text-[15px] font-medium text-slate-900 hover:bg-slate-100", aktif(n.href) && "bg-slate-100 font-semibold")}>
                <Ikon nama={n.ikon} size={20} className="text-link" />
                {n.label}
              </Link>
            ))}
            <button onClick={logout} className="flex min-h-[50px] w-full items-center gap-3.5 rounded-md px-2 text-[15px] font-medium text-slate-900 hover:bg-slate-100"><Ikon nama="keluar" size={20} className="text-link" />Keluar</button>
          </div>
        </div>
      )}
    </div>
  );
}
