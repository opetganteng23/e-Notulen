"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card } from "@/components/ui";
import { api } from "@/lib/api-client";

export function SurveyTemplateForm({ bawaan, awal }: { bawaan: string[]; awal: string[] }) {
  const router = useRouter();
  const [v, setV] = useState(awal);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function simpan(nilai: string[]) {
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/unit/survey", { method: "PUT", json: { pertanyaan: nilai } });
      setV(nilai);
      setMsg({ tone: "success", t: "Template survey tersimpan. Berlaku untuk rapat yang dibuat setelah ini." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "error", t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Template pertanyaan survey kepuasan">
      <form onSubmit={(e) => { e.preventDefault(); simpan(v); }} className="space-y-3">
        <p className="text-sm text-slate-600">Ubah teks lima pertanyaan skala 1–5 untuk unit ini. Kosongkan untuk memakai teks bawaan. Rapat yang sudah dibuat tetap memakai pertanyaan saat rapat itu dibuat, sehingga rekap lama tidak berubah.</p>
        {msg && <Alert tone={msg.tone}>{msg.t}</Alert>}
        {bawaan.map((b, i) => (
          <label key={i} className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Pertanyaan {i + 1}</span>
            <input className="field-input" maxLength={120} placeholder={b} value={v[i]} onChange={(e) => setV(v.map((x, j) => (j === i ? e.target.value : x)))} />
          </label>
        ))}
        <p className="text-xs text-slate-500">Kolom &quot;Masukan untuk rapat ini&quot; (teks bebas, maks. 500 karakter) selalu ada.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>Simpan template</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => simpan(bawaan.map(() => ""))}>Kembalikan ke bawaan</Button>
        </div>
      </form>
    </Card>
  );
}
