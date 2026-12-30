import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Ikon } from "@/components/icons";
import { LABEL_STATUS, labelPoin, type StatusRapat } from "@/lib/klasifikasi";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const VAR = {
  primary: "border border-transparent bg-aksen font-bold text-aksen-tinta hover:-translate-y-0.5 hover:bg-aksen-terang hover:shadow-[0_8px_18px_-8px_rgba(243,113,33,.8)]",
  secondary: "border border-field bg-white font-semibold text-slate-900 hover:bg-slate-100",
  ghost: "border border-transparent font-semibold text-link hover:bg-slate-100",
  danger: "border border-red-600 bg-white font-semibold text-red-700 hover:bg-red-50",
  success: "border border-transparent bg-emerald-600 font-semibold text-white hover:bg-emerald-900",
  terang: "border border-white/55 font-semibold text-white hover:bg-white/10",
};
type Var = keyof typeof VAR;
const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm transition duration-200 active:scale-[.97] disabled:scale-100 disabled:translate-y-0 disabled:shadow-none disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500";

export function Button({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Var }) {
  return <button className={cx(base, VAR[variant], className)} {...p} />;
}
export function LinkButton({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Var }) {
  return <Link className={cx(base, VAR[variant], className)} {...p} />;
}

const PIL = "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold";
const WARNA: Record<StatusRapat, string> = {
  draft: "bg-slate-100 text-slate-700",
  berlangsung: "bg-aksen-muda text-[#8f3907]",
  review: "bg-blue-100 text-brand",
  menunggu_ttd: "bg-amber-100 text-amber-800",
  closed: "bg-emerald-100 text-emerald-800",
};
export function StatusBadge({ status }: { status: string }) {
  const s = status as StatusRapat;
  return <span className={cx(PIL, WARNA[s] ?? WARNA.draft)}>{LABEL_STATUS[s] ?? status}</span>;
}
export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "green" | "amber" | "red" | "blue" | "orange" }) {
  const t = { slate: "bg-slate-100 text-slate-700", green: "bg-emerald-100 text-emerald-800", amber: "bg-amber-100 text-amber-800", red: "bg-red-100 text-red-700", blue: "bg-blue-100 text-brand", orange: "bg-aksen-muda text-[#8f3907]" }[tone];
  return <span className={cx(PIL, t)}>{children}</span>;
}
/** Status tindak lanjut: Belum mulai / Berjalan / Selesai. */
export function PoinBadge({ status }: { status: string }) {
  return <Badge tone={status === "Selesai" ? "green" : status === "On Progress" ? "orange" : "slate"}>{labelPoin(status)}</Badge>;
}

export function Card({ title, sub, actions, children, className, krem }: { title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; krem?: boolean }) {
  return (
    <section className={cx("rounded-2xl border p-4 sm:p-5", krem ? "border-[#f8dcc0] bg-aksen-krem" : "border-slate-200 bg-white", className)}>
      {(title || actions) && (
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && (
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold text-slate-900">{title}</h2>
              {sub && <p className="text-[13px] text-slate-500">{sub}</p>}
            </div>
          )}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

/** Panel gelap penuh lebar untuk angka utama satu halaman. */
export function Sorotan({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("panel-gelap rounded-2xl p-5 sm:p-6", className)}>{children}</section>;
}

/** Kotak tanggal: hari besar, bulan kecil (WIB). */
export function KotakTanggal({ tanggal, tone = "netral" }: { tanggal: Date | string; tone?: "netral" | "aksen" | "hijau" }) {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", ...o }).format(new Date(tanggal));
  return (
    <span className={cx("block w-12 shrink-0 rounded-md py-1.5 text-center text-lg font-bold leading-tight", { netral: "bg-slate-100 text-slate-900", aksen: "bg-aksen text-aksen-tinta", hijau: "bg-emerald-100 text-emerald-800" }[tone])}>
      {f({ day: "numeric" })}
      <small className="block text-xs font-medium">{f({ month: "short" })}</small>
    </span>
  );
}

/** Lingkaran tenggat: sisa hari, lewat, atau tanpa target. */
export function LingkarHari({ hari }: { hari: number | null }) {
  const c = hari === null ? "bg-slate-100 text-slate-900" : hari < 0 ? "bg-red-100 text-red-700" : hari <= 7 ? "bg-aksen-muda text-[#8f3907]" : "bg-slate-100 text-slate-900";
  return (
    <span className={cx("grid h-[52px] w-[52px] shrink-0 place-content-center rounded-full text-center text-base font-bold leading-none", c)}>
      {hari === null ? "?" : hari === 0 ? <small className="text-xs font-semibold">Hari ini</small> : <>{Math.abs(hari)}<small className="mt-0.5 block text-[11px] font-medium">{hari < 0 ? "lewat" : "hari"}</small></>}
    </span>
  );
}

export function Cek({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"><Ikon nama="centang" size={12} strokeWidth={3.2} /></span>
  ) : (
    <span className="h-5 w-5 shrink-0 rounded-full border-[1.5px] border-dashed border-field" />
  );
}

export const inisial = (nama: string) => nama.trim().split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase() ?? "").join("");
export function Avatar({ nama, className, redup }: { nama: string; className?: string; redup?: boolean }) {
  return <span aria-hidden className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold", redup ? "bg-slate-100 text-slate-500" : "bg-aksen-pucat text-aksen-tinta", className)}>{inisial(nama) || "?"}</span>;
}

/** Cincin progres (0 sampai 1) dengan teks di tengah. */
export function Cincin({ nilai, teks, ukuran = 60, gelap, penuh }: { nilai: number; teks: string; ukuran?: number; gelap?: boolean; penuh?: boolean }) {
  const k = 2 * Math.PI * 20;
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 50 50" aria-hidden className="shrink-0">
      <circle cx="25" cy="25" r="20" fill="none" stroke={gelap ? "rgba(255,255,255,.2)" : "#f1eee8"} strokeWidth="5" />
      {nilai > 0 && <circle className="g-cincin" cx="25" cy="25" r="20" fill="none" stroke={penuh ? "#12573a" : "#f37121"} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${Math.min(1, nilai) * k} ${k}`} transform="rotate(-90 25 25)" />}
      <text x="25" y="29.5" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={gelap ? "#fff" : "#12181b"}>{teks}</text>
    </svg>
  );
}

/** Pilihan periode berbentuk segmen; "Atur" membuka isian tanggal. */
export function Segmen({ label, items }: { label: string; items: { href: string; label: string; aktif: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex w-full rounded-lg border border-field bg-white p-[3px] sm:w-auto">
      {items.map((x) => (
        <Link key={x.label} href={x.href} aria-current={x.aktif ? "true" : undefined} className={cx("flex min-h-10 flex-1 items-center justify-center whitespace-nowrap rounded-[9px] px-2.5 text-[13px] font-semibold sm:flex-none sm:px-3.5 sm:text-sm", x.aktif ? "bg-brand text-white" : "text-slate-700 hover:bg-slate-100")}>{x.label}</Link>
      ))}
    </nav>
  );
}

export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-[13px] font-semibold text-slate-900">{label}</span>
      {children}
      {error && <span className="mt-1 flex items-center gap-1 text-xs font-medium text-red-700" role="alert"><Ikon nama="peringatan" size={14} />{error}</span>}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "error" | "success" | "warn"; children: ReactNode }) {
  const t = { info: "border-blue-200 bg-blue-50 text-blue-900", error: "border-red-200 bg-red-50 text-red-800", success: "border-emerald-200 bg-emerald-50 text-emerald-900", warn: "border-amber-200 bg-amber-50 text-amber-900" }[tone];
  return <div className={cx("g-buka rounded-md border px-3.5 py-2.5 text-sm", t)} role={tone === "error" ? "alert" : undefined}>{children}</div>;
}

export function PageHeader({ title, subtitle, back, actions }: { title: ReactNode; subtitle?: ReactNode; back?: { href: string; label: string }; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-link hover:underline">
            <Ikon nama="kembali" size={16} />{back.label}
          </Link>
        )}
        <h1 className="text-[22px] font-bold leading-tight text-slate-900 sm:text-[26px]">{title}</h1>
        {subtitle && <div className="mt-0.5 text-sm text-slate-700">{subtitle}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
