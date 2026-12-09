"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";

const input = "w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-[0.9rem] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-ailo focus:ring-2 focus:ring-ailo/20";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [lihat, setLihat] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    try {
      await api("/api/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      router.replace(next);
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {err && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[0.85rem] text-red-700">
          <svg className="mt-0.5 shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          {err}
        </div>
      )}
      <label className="block">
        <span className="mb-1.5 block text-[0.85rem] font-medium text-slate-700">Alamat Email</span>
        <input name="email" type="email" autoComplete="username" placeholder="nama@email.com" required autoFocus className={input} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[0.85rem] font-medium text-slate-700">Password</span>
        <span className="relative block">
          <input name="password" type={lihat ? "text" : "password"} autoComplete="current-password" placeholder="Masukkan password" required className={`${input} pr-11`} />
          <button type="button" onClick={() => setLihat((v) => !v)} aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-ailo">
            {lihat ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </span>
      </label>
      <button type="submit" disabled={busy} className="mt-1 w-full rounded-md bg-ailo px-[18px] py-3 text-sm font-semibold text-white shadow-[0_6px_18px_-6px_rgba(26,58,107,0.55)] transition hover:-translate-y-px hover:bg-ailo-600 disabled:translate-y-0 disabled:opacity-70">
        {busy ? "Memproses…" : "Masuk"}
      </button>
    </form>
  );
}
