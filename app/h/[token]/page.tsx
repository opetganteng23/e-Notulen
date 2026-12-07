import { PresensiClient } from "./PresensiClient";

export const metadata = { title: "Daftar hadir" };

export default async function Presensi({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PresensiClient token={token} />;
}
