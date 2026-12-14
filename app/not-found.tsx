import Image from "next/image";
import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { LinkButton } from "@/components/ui";

export const metadata: Metadata = { title: "Halaman tidak ditemukan" };

/** BUG-P2-005: halaman 404 berbahasa Indonesia dengan jalan kembali (juga untuk /rapat/<id> yang tidak ada atau tidak boleh dibuka). */
export default async function TidakDitemukan() {
  const u = await getUser().catch(() => null);
  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <Image src="/img/ailo-logo.png" alt="AILO" width={120} height={40} className="mx-auto mb-5 h-10 w-auto" />
        <p className="text-sm font-semibold tracking-wide text-brand">404</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-slate-600">
          Alamat yang Anda buka tidak ada, sudah dihapus, atau Anda tidak memiliki akses ke halaman ini. Periksa kembali tautannya.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {u ? <LinkButton href="/dashboard">Kembali ke dashboard</LinkButton> : <LinkButton href="/login">Masuk</LinkButton>}
          <LinkButton href="/" variant="secondary">Ke beranda</LinkButton>
        </div>
      </div>
    </main>
  );
}
