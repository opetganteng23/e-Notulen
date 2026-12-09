import Image from "next/image";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const aman = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  if (await getUser()) redirect(aman);
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-soft via-white to-slate-100 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Image src="/img/ailo-logo.png" alt="AILO" width={56} height={56} priority className="mx-auto mb-3 h-14 w-14" />
          <h1 className="text-xl font-semibold">e-Notulen AILO</h1>
          <p className="text-sm text-slate-600">Direktorat CoE AILO · Telkom University</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <LoginForm next={aman} />
        </div>
        <p className="mt-4 text-center text-xs text-slate-500">Peserta rapat tidak perlu login: cukup pindai QR presensi.</p>
      </div>
    </div>
  );
}
