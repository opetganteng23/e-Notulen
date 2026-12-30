import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Ikon } from "@/components/icons";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Masuk" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const aman = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  if (await getUser()) redirect(aman);
  const dariQr = aman.startsWith("/h/");
  return (
    <AuthLayout judul="Masuk ke akun Anda" sub={dariQr ? "Halaman ini untuk staf. Peserta tidak perlu masuk: pindai QR lagi lalu isi identitas." : "Untuk admin, notulis, penyetuju, PIC, dan auditor."} kembali={{ href: "/", label: "Beranda" }}>
      <LoginForm next={aman} />
      <p className="mt-3 text-sm">
        Belum punya akun? <Link href={`/register${next ? `?next=${encodeURIComponent(aman)}` : ""}`} className="tautan inline-flex min-h-11 items-center">Daftar</Link>
      </p>
      <ul className="mt-3 rounded-xl bg-slate-100 px-4 text-sm" aria-label="Tidak perlu masuk">
        <li className="flex items-center gap-3.5 border-b border-slate-200 py-3"><Ikon nama="scan" size={24} className="shrink-0 text-link" /><span><b className="block font-semibold text-slate-900">Peserta rapat?</b>Pindai QR di layar rapat, tanpa perlu masuk.</span></li>
        <li className="flex items-center gap-3.5 py-3"><Ikon nama="aman" size={24} className="shrink-0 text-link" /><span><b className="block font-semibold text-slate-900">Menerima risalah?</b><Link href="/#verifikasi" className="tautan">Cek keasliannya</Link> dengan kode verifikasi.</span></li>
      </ul>
    </AuthLayout>
  );
}
