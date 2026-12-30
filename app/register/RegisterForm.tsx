"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { Ikon } from "@/components/icons";

const input = "h-[50px] w-full rounded-md border border-field bg-white px-4 text-base font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-link focus:ring-3 focus:ring-link/20";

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
      <div role="status">
        <span className="mb-4 grid h-[60px] w-[60px] place-items-center rounded-full bg-emerald-100 text-emerald-800"><Ikon nama="centang" size={30} /></span>
        <h2 className="text-xl font-bold text-slate-900">Pendaftaran terkirim</h2>
        <ol className="mt-5 space-y-4 text-[15px]">
          {[
            ["Data Anda sudah masuk", "Tidak perlu mendaftar ulang."],
            ["Admin meninjau akun", "Admin memilih peran Anda, lalu mengaktifkan akun."],
            ["Masuk dengan email dan password", "Bisa dilakukan setelah akun diaktifkan."],
          ].map(([a, b], i) => (
            <li key={a} className="grid grid-cols-[30px_1fr] gap-3.5">
              <span className={`grid h-[30px] w-[30px] place-items-center rounded-full text-sm font-bold ${i === 0 ? "bg-emerald-600 text-white" : "bg-slate-100 text-brand"}`}>{i === 0 ? <Ikon nama="centang" size={16} /> : i + 1}</span>
              <span><b className="block font-semibold text-slate-900">{a}</b>{b}</span>
            </li>
          ))}
        </ol>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="mt-6 flex min-h-[50px] items-center justify-center rounded-md bg-aksen text-[15px] font-bold text-aksen-tinta hover:bg-aksen-terang">Ke halaman masuk</Link>
      </div>
    );
  return (
    <form onSubmit={submit} className="grid gap-x-4 gap-y-[clamp(0.6rem,2dvh,1rem)] sm:grid-cols-2">
      {err && (
        <div role="alert" className="sm:col-span-2 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[0.85rem] text-red-700">
          <Ikon nama="peringatan" size={18} className="mt-0.5 shrink-0" />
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
          <span className="mb-1.5 block text-sm font-semibold text-slate-900">{x.l}</span>
          {x.t === "password" ? (
            <span className="relative block">
              <input name={x.n} type={lihat ? "text" : "password"} placeholder={x.p} required={x.req} autoComplete={x.ac} minLength={8} className={`${input} pr-11`} />
              <button type="button" onClick={() => setLihat((v) => !v)} aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={lihat} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-link">
                <Ikon nama={lihat ? "sembunyi" : "lihat"} size={16} />
              </button>
            </span>
          ) : (
            <input name={x.n} type={x.t} placeholder={x.p} required={x.req} autoComplete={x.ac} className={input} />
          )}
        </label>
      ))}
      <button type="submit" disabled={busy} className="mt-1 min-h-[50px] w-full sm:col-span-2 rounded-md bg-aksen px-4 text-[15px] font-bold text-aksen-tinta transition hover:bg-aksen-terang disabled:cursor-progress disabled:opacity-75">
        {busy ? "Memproses…" : "Daftar"}
      </button>
      <p className="text-sm text-slate-700 sm:col-span-2">
        Sudah punya akun? <Link href={`/login?next=${encodeURIComponent(next)}`} className="tautan">Masuk</Link>
      </p>
    </form>
  );
}
