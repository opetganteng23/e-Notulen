"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ikon } from "@/components/icons";
import { api } from "@/lib/api-client";

const input = "h-[50px] w-full rounded-md border border-field bg-white px-4 text-base font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-link focus:ring-3 focus:ring-link/20";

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
          <Ikon nama="peringatan" size={18} className="mt-0.5 shrink-0" />
          {err}
        </div>
      )}
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-slate-900">Alamat email</span>
        <input name="email" type="email" autoComplete="username" placeholder="nama@email.com" required autoFocus className={input} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-slate-900">Password</span>
        <span className="relative block">
          <input name="password" type={lihat ? "text" : "password"} autoComplete="current-password" required className={`${input} pr-11`} />
          <button type="button" onClick={() => setLihat((v) => !v)} aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-link">
            <Ikon nama={lihat ? "sembunyi" : "lihat"} size={20} />
          </button>
        </span>
      </label>
      <button type="submit" disabled={busy} className="mt-1 min-h-[50px] w-full rounded-md bg-aksen px-4 text-[15px] font-bold text-aksen-tinta transition hover:bg-aksen-terang disabled:cursor-progress disabled:opacity-75">
        {busy ? "Memproses…" : "Masuk"}
      </button>
    </form>
  );
}
