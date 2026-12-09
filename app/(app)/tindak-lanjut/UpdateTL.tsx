"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";

export function UpdateTL({ rapatId, poinId, status }: { rapatId: string; poinId: string; status: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) return <Button variant="secondary" onClick={() => setOpen(true)}>Perbarui</Button>;

  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("rapatId", rapatId);
    fd.set("poinId", poinId);
    const f = fd.get("bukti");
    if (f instanceof File && f.size > 4 * 1024 * 1024) return setErr("File bukti maks. 4 MB.");
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/tindak-lanjut", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as { error?: string }).error || `Gagal (${res.status})`);
      setOpen(false);
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={simpan} className="w-full space-y-2 md:w-72">
      {err && <p className="text-xs text-red-600">{err}</p>}
      <select name="status" className="field-input" defaultValue={status}><option>Open</option><option>On Progress</option><option>Selesai</option></select>
      <input name="catatan" className="field-input" placeholder="Catatan / link bukti" maxLength={2000} />
      <label className="block text-xs text-slate-600">
        File bukti (opsional, maks. 4 MB)
        <input name="bukti" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.pptx" className="mt-1 block w-full text-xs file:mr-2 file:rounded file:border-0 file:bg-slate-100 file:px-2 file:py-1" />
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Batal</Button>
      </div>
    </form>
  );
}
