import { PageHeader } from "@/components/ui";
import { Pemindai } from "./Pemindai";

export const metadata = { title: "Pindai QR presensi" };

export default function Scan() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Pindai QR presensi" subtitle="Arahkan kamera ke QR di layar rapat. Anda sudah masuk, jadi kehadiran langsung tercatat atas nama akun Anda." />
      <div className="max-w-lg"><Pemindai /></div>
    </div>
  );
}
