"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Arahkan ke /verify/<kode>. Kode verifikasi = 16 karakter heksadesimal (huruf besar). */
export function VerifyForm() {
  const router = useRouter();
  const [kode, setKode] = useState("");
  const [err, setErr] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const k = kode.replace(/[\s-]/g, "").toUpperCase();
    if (!/^[0-9A-F]{16}$/.test(k)) {
      setErr("Kode verifikasi terdiri dari 16 karakter (angka 0-9 dan huruf A-F).");
      return;
    }
    setErr("");
    router.push(`/verify/${k}`);
  }

  return (
    <form onSubmit={submit} className="w-full" noValidate>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <input
          type="text"
          name="kode"
          value={kode}
          onChange={(e) => setKode(e.target.value)}
          placeholder="Contoh: 4A7A4FCE8CCCB1E2"
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          aria-label="Kode verifikasi dokumen"
          aria-invalid={!!err}
          className="min-w-0 flex-1 rounded-[10px] border border-slate-200 bg-cloud px-4 py-3 font-mono text-base uppercase tracking-wider text-slate-900 transition placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-ailo focus:bg-white focus:outline-none focus:ring-3 focus:ring-ailo/15 sm:text-sm"
        />
        <button type="submit" className="lp-btn lp-btn-primary lp-btn-lg">
          Verifikasi
        </button>
      </div>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      <p className="mt-2 text-xs text-slate-500">Atau cukup pindai QR pada stempel tanda tangan dengan kamera ponsel.</p>
    </form>
  );
}
