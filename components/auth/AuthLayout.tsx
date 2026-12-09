import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Poppins } from "next/font/google";
import { Ikon, type NamaIkon } from "@/components/icons";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

const POIN: { ikon: NamaIkon; judul: string; isi: string }[] = [
  { ikon: "scan", judul: "Presensi lewat QR", isi: "Peserta cukup pindai QR dan isi identitas, tanpa akun." },
  { ikon: "rapat", judul: "Notulensi terstruktur", isi: "Poin, penanggung jawab, dan target tercatat per rapat." },
  { ikon: "kunci", judul: "Akses per rapat", isi: "Staf hanya melihat rapat yang melibatkannya. Peserta hanya rapat yang ia hadiri." },
];

/**
 * Kerangka halaman masuk dan daftar. Mengikuti tinggi layar (dvh): di laptop form muat tanpa scroll,
 * di layar lebar terbagi dua kolom, di HP menjadi satu kolom dengan panel merek yang ringkas.
 */
export function AuthLayout({ judul, sub, children, kembali }: { judul: string; sub?: string; children: ReactNode; kembali?: { href: string; label: string } }) {
  return (
    <div className={`${poppins.className} grid min-h-dvh grid-rows-[auto_1fr] bg-white lg:grid-cols-[minmax(320px,42%)_1fr] lg:grid-rows-1`}>
      <aside className="relative flex flex-col justify-between gap-6 bg-gradient-to-br from-[#091828] to-[#152f58] px-5 py-4 text-white sm:px-8 lg:px-[clamp(2rem,4vw,4rem)] lg:py-[clamp(1.5rem,5dvh,3.5rem)]">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded bg-white p-1"><Image src="/img/ailo-logo.png" alt="AILO" width={32} height={32} priority className="h-8 w-8" /></span>
          <span className="leading-tight">
            <span className="block text-base font-bold tracking-tight">e-Notulen AILO</span>
            <span className="hidden text-xs text-white/65 sm:block">Notulensi dan risalah rapat Telkom University</span>
          </span>
        </Link>
        <div className="hidden lg:block">
          <h2 className="max-w-md text-[clamp(1.5rem,2.6vw,2.25rem)] font-bold leading-tight tracking-tight">Satu rapat, satu paket bukti yang rapi dan bisa diaudit.</h2>
          <ul className="mt-[clamp(1.25rem,4dvh,2.5rem)] space-y-[clamp(0.9rem,3dvh,1.5rem)]">
            {POIN.map((p) => (
              <li key={p.judul} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-white/10"><Ikon nama={p.ikon} size={20} /></span>
                <span>
                  <span className="block text-sm font-semibold">{p.judul}</span>
                  <span className="block text-sm text-white/65">{p.isi}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="hidden text-xs text-white/45 lg:block">CoE AILO, Telkom University</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-[clamp(1.25rem,4dvh,3rem)] sm:px-8">
        <div className="w-full max-w-[34rem]">
          {kembali && (
            <Link href={kembali.href} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-ailo">
              <Ikon nama="kembali" size={16} />{kembali.label}
            </Link>
          )}
          <h1 className="text-[clamp(1.35rem,2.2vw,1.75rem)] font-bold tracking-tight text-slate-900">{judul}</h1>
          {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
          <div className="mt-[clamp(1rem,3dvh,1.75rem)]">{children}</div>
        </div>
      </main>
    </div>
  );
}
