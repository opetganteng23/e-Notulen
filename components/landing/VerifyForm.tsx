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
      setErr(k ? "Kode verifikasi terdiri dari 16 karakter (angka 0-9 dan huruf A-F)." : "Isi kode verifikasi dulu. Kodenya ada di kaki halaman risalah.");
      document.getElementById("kode")?.focus();
      return;
    }
    setErr("");
    router.push(`/verify/${k}`);
  }

  return (
    <form onSubmit={submit} className="form" noValidate>
      <label htmlFor="kode">Kode verifikasi</label>
      <div className="row">
        <input id="kode" type="text" name="kode" value={kode} onChange={(e) => { setKode(e.target.value); setErr(""); }} placeholder="Contoh: 4A7A4FCE8CCCB1E2" autoComplete="off" spellCheck={false} maxLength={40} aria-invalid={!!err} aria-describedby="kode-petunjuk kode-pesan" />
        <button type="submit" className="btn btn-p">Cek risalah</button>
      </div>
      <p className="hint" id="kode-petunjuk">Atau pindai QR pada stempel tanda tangan dengan kamera ponsel.</p>
      <p className="msg" id="kode-pesan" role="status">{err}</p>
    </form>
  );
}
