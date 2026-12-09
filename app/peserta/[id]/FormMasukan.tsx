"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button } from "@/components/ui";
import { api } from "@/lib/api-client";

export function FormMasukan({ rapatId, jumlahPoin }: { rapatId: string; jumlahPoin: number }) {
  const router = useRouter();
  const [teks, setTeks] = useState("");
  const [poin, setPoin] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sukses, setSukses] = useState(false);
  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    setSukses(false);
    try {
      await api(`/api/p/${rapatId}/masukan`, { method: "POST", json: { teks, poinNo: poin ? Number(poin) : null, website: fd.get("website") ?? "" } });
      setTeks("");
      setPoin("");
      setSukses(true);
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={kirim} className="space-y-3">
      {err && <Alert tone="error">{err}</Alert>}
      {sukses && <Alert tone="success">Masukan terkirim. Notulis akan memeriksanya sebelum ditampilkan.</Alert>}
      <label className="block text-sm font-medium text-slate-700">Untuk poin nomor
        <select value={poin} onChange={(e) => setPoin(e.target.value)} className="field-input mt-1">
          <option value="">Umum (seluruh notulen)</option>
          {Array.from({ length: jumlahPoin }, (_, i) => <option key={i} value={i + 1}>Poin {i + 1}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium text-slate-700">Masukan atau koreksi Anda
        <textarea value={teks} onChange={(e) => setTeks(e.target.value)} rows={4} maxLength={1000} required minLength={5} className="field-input mt-1" placeholder="Contoh: Target poin 2 seharusnya akhir Januari." />
        <span className="text-xs font-normal text-slate-500">{teks.length}/1000</span>
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <Button type="submit" disabled={busy} className="w-full sm:w-auto">{busy ? "Mengirim..." : "Kirim masukan"}</Button>
    </form>
  );
}
