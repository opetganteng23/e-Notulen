import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Masuk" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const aman = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  if (await getUser()) redirect(aman);
  const dariQr = aman.startsWith("/h/");
  return (
    <AuthLayout judul="Masuk ke akun Anda" sub={dariQr ? "Ini halaman untuk staf. Peserta tidak perlu login: pindai QR lagi lalu isi identitas." : "Untuk staf internal (admin, notulis, penyetuju, PIC, auditor). Peserta rapat tidak perlu login."}>
      <div className="max-w-md">
        <LoginForm next={aman} />
        <p className="mt-5 text-sm text-slate-500">
          Belum punya akun? <Link href={`/register${next ? `?next=${encodeURIComponent(aman)}` : ""}`} className="font-semibold text-ailo hover:underline">Daftar sekarang</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
