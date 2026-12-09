import { requirePageUser, punya } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import { Unit } from "@/models";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requirePageUser();
  const unit = await Unit.findById(u.unitId).lean();
  const nav = [{ href: "/dashboard", label: "Dashboard RTM", icon: "▦" }];
  if (punya(u, "admin")) nav.push({ href: "/rapat/new", label: "Buat rapat", icon: "＋" });
  if (punya(u, "admin", "notulis", "penyetuju", "pic", "auditor")) nav.push({ href: "/tindak-lanjut", label: "Tindak lanjut", icon: "✓" });
  if (punya(u, "admin", "notulis", "penyetuju", "auditor")) nav.push({ href: "/survey", label: "Rekap survey", icon: "★" });
  if (punya(u, "auditor", "admin")) nav.push({ href: "/audit", label: "Paket audit", icon: "⤓" });
  if (punya(u, "admin")) nav.push({ href: "/admin/pengguna", label: "Pengguna", icon: "👤" });
  if (punya(u, "admin")) nav.push({ href: "/admin/pengaturan", label: "Pengaturan", icon: "⚙" });
  return (
    <Shell user={{ nama: u.nama, roles: u.roles }} nav={nav} unit={unit?.nama ?? ""}>
      {children}
    </Shell>
  );
}
