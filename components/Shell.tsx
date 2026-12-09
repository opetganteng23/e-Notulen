"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { cx } from "@/components/ui";

type Nav = { href: string; label: string; icon: string };

export function Shell({ user, nav, unit, children }: { user: { nama: string; roles: string[] }; nav: Nav[]; unit: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const menu = (
    <nav className="flex flex-col gap-1 p-3" aria-label="Menu utama">
      {nav.map((n) => {
        const aktif = path === n.href || (n.href !== "/dashboard" && path.startsWith(n.href));
        return (
          <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={cx("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium", aktif ? "bg-brand-soft text-brand" : "text-slate-700 hover:bg-slate-100")}>
            <span aria-hidden className="w-5 text-center">{n.icon}</span>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
  const akun = (
    <div className="border-t border-slate-200 p-3">
      <div className="truncate px-3 text-sm font-medium text-slate-800">{user.nama}</div>
      <div className="truncate px-3 text-xs capitalize text-slate-500">{user.roles.join(", ")}</div>
      <button onClick={logout} className="mt-2 w-full rounded-lg px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-100">Keluar</button>
    </div>
  );
  const brand = (
    <Link href="/dashboard" className="flex items-center gap-2">
      <Image src="/img/ailo-logo.png" alt="AILO" width={32} height={32} className="h-8 w-8" />
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-slate-900">e-Notulen AILO</span>
        <span className="block max-w-[11rem] truncate text-xs text-slate-500">{unit}</span>
      </span>
    </Link>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar desktop */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="border-b border-slate-200 p-4">{brand}</div>
        <div className="flex-1 overflow-y-auto">{menu}</div>
        {akun}
      </aside>
      {/* Top bar mobile/tablet */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
        {brand}
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-700 hover:bg-slate-100" aria-label="Buka menu" aria-expanded={open}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-4">
              {brand}
              <button onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Tutup menu">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto">{menu}</div>
            {akun}
          </div>
        </div>
      )}
      <main className="min-w-0 flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">{children}</main>
    </div>
  );
}
