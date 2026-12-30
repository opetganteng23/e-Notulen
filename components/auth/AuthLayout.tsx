import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "@/components/icons";
import { ArtMasuk } from "@/components/ilustrasi";

/**
 * Kerangka halaman masuk dan daftar: panel ilustrasi di kiri, form di kanan.
 * Di HP panel menjadi bar merek yang ringkas.
 */
export function AuthLayout({ judul, sub, children, kembali, lebar }: { judul: string; sub?: string; children: ReactNode; kembali: { href: string; label: string }; lebar?: boolean }) {
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-700 md:grid md:grid-cols-[1.05fr_1fr]">
      <aside className="panel-gelap flex flex-col px-5 py-3.5 md:sticky md:top-0 md:h-dvh md:min-h-[600px] md:px-[clamp(24px,4vw,56px)] md:pb-9 md:pt-7" aria-label="Tentang e-Notulen">
        <Link href="/" className="flex min-h-11 items-center gap-3 self-start text-[15px] font-semibold text-white" aria-label="e-Notulen AILO, kembali ke beranda">
          <span className="grid h-10 w-10 place-items-center rounded-md bg-white"><Image src="/img/ailo-logo.png" alt="" width={30} height={30} priority className="h-[30px] w-[30px]" /></span>
          e-Notulen
        </Link>
        <div className="hidden min-h-0 flex-1 flex-col md:flex" aria-hidden><ArtMasuk /></div>
        <h2 className="hidden text-balance text-[clamp(22px,2.5vw,34px)] font-bold leading-tight text-white md:block">Satu rapat, satu paket bukti yang rapi dan bisa diaudit</h2>
        <p className="mt-2 hidden text-[15px] md:block">Presensi, risalah, dan tindak lanjut RTM tersimpan bersama.</p>
      </aside>
      <main className="flex justify-center px-5 py-6 md:items-center md:px-[clamp(20px,4vw,56px)] md:py-9">
        <div className={`w-full max-w-[480px] ${lebar ? "md:max-w-[540px]" : "md:max-w-[410px]"}`}>
          <Link href={kembali.href} className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-link hover:underline"><Ikon nama="kembali" size={20} />{kembali.label}</Link>
          <h1 className="text-[27px] font-bold leading-tight text-slate-900 md:text-[30px]">{judul}</h1>
          {sub && <p className="mb-5 mt-1.5 text-[15px]">{sub}</p>}
          {children}
        </div>
      </main>
    </div>
  );
}
