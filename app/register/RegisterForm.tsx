"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { Ikon } from "@/components/icons";

const input = "w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-[0.9rem] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-ailo focus:ring-2 focus:ring-ailo/20";

export function RegisterForm({ next = "/dashboard" }: { next?: string }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [selesai, setSelesai] = useState(false);
  const [lihat, setLihat] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("password") !== f.get("ulang")) return setErr("Konfirmasi password tidak sama.");
    setBusy(true);
    setErr("");
    try {
      await api("/api/auth/register", { method: "POST", json: { nama: f.get("nama"), email: f.get("email"), nip: f.get("nip"), jabatan: f.get("jabatan"), password: f.get("password") } });
      setSelesai(true);
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }
  if (selesai)
    return (
      <div className="text-center">
        <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><polyline points="20 6 9 17 4 12" /></svg>
        </span>
        <h3 className="mb-1 text-lg font-semibold text-slate-900">Pendaftaran terkirim</h3>
        <p className="mb-5 text-[0.9rem] text-slate-600">Admin akan meninjau akun Anda dan memberi peran. Anda bisa masuk setelah akun diaktifkan. Peserta rapat tidak perlu akun.</p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="inline-block w-full rounded-md bg-ailo px-[18px] py-3 text-sm font-semibold text-white transition hover:bg-ailo-600">Ke halaman login</Link>
      </div>
    );
  return (
    <form onSubmit={submit} className="grid gap-x-4 gap-y-[clamp(0.6rem,2dvh,1rem)] sm:grid-cols-2">
      {err && (
        <div role="alert" className="sm:col-span-2 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[0.85rem] text-red-700">
          <svg className="mt-0.5 shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          {err}
        </div>
      )}
      {[
        { n: "nama", l: "Nama lengkap", t: "text", p: "Nama sesuai identitas", req: true, ac: "name" },
        { n: "email", l: "Alamat email", t: "email", p: "nama@email.com", req: true, ac: "username" },
        { n: "nip", l: "NIP / ID (opsional)", t: "text", p: "Nomor induk", req: false, ac: "off" },
        { n: "jabatan", l: "Jabatan (opsional)", t: "text", p: "Contoh: Staf AILO", req: false, ac: "organization-title" },
        { n: "password", l: "Password", t: "password", p: "Minimal 8 karakter", req: true, ac: "new-password" },
        { n: "ulang", l: "Ulangi password", t: "password", p: "Ketik ulang password", req: true, ac: "new-password" },
      ].map((x) => (
        <label key={x.n} className="block">
          <span className="mb-1 block text-[0.85rem] font-medium text-slate-700">{x.l}</span>
          {x.t === "password" ? (
            <span className="relative block">
              <input name={x.n} type={lihat ? "text" : "password"} placeholder={x.p} required={x.req} autoComplete={x.ac} minLength={8} className={`${input} pr-11`} />
              <button type="button" onClick={() => setLihat((v) => !v)} aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={lihat} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-ailo">
                <Ikon nama={lihat ? "sembunyi" : "lihat"} size={16} />
              </button>
            </span>
          ) : (
            <input name={x.n} type={x.t} placeholder={x.p} required={x.req} autoComplete={x.ac} className={input} />
          )}
        </label>
      ))}
      <button type="submit" disabled={busy} className="mt-1 w-full sm:col-span-2 rounded-md bg-ailo px-[18px] py-3 text-sm font-semibold text-white shadow-[0_6px_18px_-6px_rgba(26,58,107,0.55)] transition hover:-translate-y-px hover:bg-ailo-600 disabled:translate-y-0 disabled:opacity-70">
        {busy ? "Memproses…" : "Daftar"}
      </button>
      <p className="text-sm text-slate-500 sm:col-span-2">
        Sudah punya akun? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-ailo hover:underline">Masuk</Link>
      </p>
    </form>
  );
}
