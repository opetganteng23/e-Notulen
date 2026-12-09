import Image from "next/image";
import Link from "next/link";
import { Poppins } from "next/font/google";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Daftar" };
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export default async function RegisterPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <div className={`${poppins.className} flex min-h-screen items-center justify-center bg-gradient-to-br from-[#091828] to-ailo-600 p-6`}>
      <div className="w-full max-w-[440px]">
        <Link href="/login" className="mb-3.5 inline-flex items-center gap-1.5 text-[0.85rem] font-medium text-white/80 transition hover:text-white">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><polyline points="15 18 9 12 15 6" /></svg>
          Kembali ke Login
        </Link>
        <div className="rounded-[14px] bg-white p-7 shadow-[0_8px_24px_rgba(0,0,0,.1),0_2px_8px_rgba(0,0,0,.06)] sm:p-10">
          <div className="mb-7 flex items-center gap-3">
            <Image src="/img/ailo-logo.png" alt="AILO" width={36} height={36} priority className="h-9 w-9 shrink-0" />
            <div>
              <h1 className="text-xl font-bold leading-tight text-ailo">e-Notulen AILO</h1>
              <p className="text-[0.8rem] text-slate-500">Sistem Notulensi &amp; Risalah RTM</p>
            </div>
          </div>
          <h2 className="mb-1 text-[1.3rem] font-semibold text-slate-900">Buat Akun</h2>
          <p className="mb-5 text-[0.85rem] text-slate-500">Akun baru perlu disetujui admin sebelum bisa dipakai masuk.</p>
          <RegisterForm />
        </div>
      </div>
    </div>
  );
}
