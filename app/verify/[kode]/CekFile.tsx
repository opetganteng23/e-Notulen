"use client";
import { useState } from "react";
import { Alert } from "@/components/ui";

/** Hitung SHA-256 file di browser (file tidak diunggah) lalu cocokkan dengan arsip. */
export function CekFile({ hashes }: { hashes: { h: string; label: string }[] }) {
  const [hasil, setHasil] = useState<{ ok: boolean; teks: string } | null>(null);
  async function cek(f: File | undefined) {
    if (!f) return;
    const buf = await f.arrayBuffer();
    const d = await crypto.subtle.digest("SHA-256", buf);
    const hex = Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
    const m = hashes.find((x) => x.h === hex);
    setHasil(m ? { ok: true, teks: `Cocok: file ini identik dengan ${m.label}.` } : { ok: false, teks: "Tidak cocok: file ini berbeda dari arsip (sudah diubah, hasil scan ulang, atau bukan dokumen ini)." });
  }
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-semibold">Cek keaslian file</h2>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-4 text-center text-sm hover:border-brand">
        <span className="font-medium">Pilih file PDF yang Anda terima</span>
        <span className="text-xs text-slate-500">Dicek di browser Anda, file tidak diunggah</span>
        <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => cek(e.target.files?.[0])} />
      </label>
      {hasil && <Alert tone={hasil.ok ? "success" : "error"}>{hasil.teks}</Alert>}
    </div>
  );
}
