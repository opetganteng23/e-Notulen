import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Ikon } from "@/components/icons";
import { LABEL_STATUS, type StatusRapat } from "@/lib/klasifikasi";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const VAR = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
  ghost: "text-slate-700 hover:bg-slate-100",
  danger: "border border-red-300 bg-white text-red-700 hover:bg-red-50",
  success: "bg-emerald-600 text-white hover:bg-emerald-700",
};
type Var = keyof typeof VAR;
const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold sm:min-h-10 transition disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500";

export function Button({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Var }) {
  return <button className={cx(base, VAR[variant], className)} {...p} />;
}
export function LinkButton({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Var }) {
  return <Link className={cx(base, VAR[variant], className)} {...p} />;
}

const WARNA: Record<StatusRapat, string> = {
  draft: "bg-slate-100 text-slate-700",
  berlangsung: "bg-blue-100 text-blue-800",
  review: "bg-amber-100 text-amber-800",
  menunggu_ttd: "bg-violet-100 text-violet-800",
  closed: "bg-emerald-100 text-emerald-800",
};
export function StatusBadge({ status }: { status: string }) {
  const s = status as StatusRapat;
  return <span className={cx("inline-flex items-center whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-semibold", WARNA[s] ?? WARNA.draft)}>{LABEL_STATUS[s] ?? status}</span>;
}
export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "green" | "amber" | "red" | "blue" }) {
  const t = { slate: "bg-slate-100 text-slate-700", green: "bg-emerald-100 text-emerald-800", amber: "bg-amber-100 text-amber-800", red: "bg-red-100 text-red-700", blue: "bg-blue-100 text-blue-800" }[tone];
  return <span className={cx("inline-flex items-center whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-semibold", t)}>{children}</span>;
}

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-md border border-slate-200 bg-white", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/60 px-4 py-2.5">
          {title && <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">{title}</h2>}
          {actions}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {error && <span className="mt-1 flex items-center gap-1 text-xs font-medium text-red-700" role="alert"><Ikon nama="peringatan" size={14} />{error}</span>}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "error" | "success" | "warn"; children: ReactNode }) {
  const t = { info: "border-blue-200 bg-blue-50 text-blue-900", error: "border-red-200 bg-red-50 text-red-800", success: "border-emerald-200 bg-emerald-50 text-emerald-900", warn: "border-amber-200 bg-amber-50 text-amber-900" }[tone];
  return <div className={cx("rounded-md border px-3 py-2 text-sm", t)} role={tone === "error" ? "alert" : undefined}>{children}</div>;
}

export function PageHeader({ title, subtitle, back, actions }: { title: ReactNode; subtitle?: ReactNode; back?: { href: string; label: string }; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-1 inline-flex min-h-11 items-center gap-1 text-sm text-slate-600 hover:text-brand">
            <Ikon nama="kembali" size={16} />{back.label}
          </Link>
        )}
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-slate-600">{subtitle}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
