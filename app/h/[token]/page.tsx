import { requirePageUser } from "@/lib/auth";
import { PresensiClient } from "./PresensiClient";

export const metadata = { title: "Daftar hadir" };

/** Wajib login: tanpa sesi, diarahkan ke /login lalu kembali ke halaman ini setelah masuk. */
export default async function Presensi({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await requirePageUser(undefined, `/h/${token}`);
  return <PresensiClient token={token} />;
}
