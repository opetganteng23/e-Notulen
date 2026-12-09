import { requirePageUser, punya } from "@/lib/auth";
import { Shell, type NavItem } from "@/components/Shell";
import { Unit } from "@/models";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requirePageUser();
  const unit = await Unit.findById(u.unitId).lean();
  const peserta = u.roles.length === 0;
  const nav: NavItem[] = [
    { href: "/dashboard", label: peserta ? "Rapat saya" : "Rapat", ikon: "rapat", grup: "utama", bawah: true },
    { href: "/scan", label: "Pindai", ikon: "scan", grup: "utama", bawah: true },
  ];
  if (punya(u, "admin", "notulis", "penyetuju", "pic", "auditor")) nav.push({ href: "/tindak-lanjut", label: "Tindak lanjut", ikon: "tugas", grup: "utama", bawah: true });
  if (punya(u, "admin")) nav.push({ href: "/rapat/new", label: "Buat rapat", ikon: "tambah", grup: "kelola" });
  if (punya(u, "admin", "notulis", "penyetuju", "auditor")) nav.push({ href: "/survey", label: "Rekap survey", ikon: "survey", grup: "kelola" });
  if (punya(u, "auditor", "admin")) nav.push({ href: "/audit", label: "Paket audit", ikon: "arsip", grup: "kelola" });
  if (punya(u, "admin")) nav.push({ href: "/admin/pengguna", label: "Pengguna", ikon: "pengguna", grup: "kelola" });
  if (punya(u, "admin")) nav.push({ href: "/admin/pengaturan", label: "Pengaturan", ikon: "atur", grup: "kelola" });
  return (
    <Shell user={{ nama: u.nama, roles: u.roles }} nav={nav} unit={unit?.nama ?? ""}>
      {children}
    </Shell>
  );
}
