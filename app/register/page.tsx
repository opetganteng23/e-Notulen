import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Daftar" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const aman = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  if (await getUser()) redirect(aman);
  return (
    <AuthLayout judul="Daftar akun staf" sub="Untuk staf internal. Akun perlu disetujui admin sebelum bisa dipakai." kembali={{ href: "/login", label: "Halaman masuk" }} lebar>
      <RegisterForm next={aman} />
    </AuthLayout>
  );
}
