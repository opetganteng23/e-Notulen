"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import { api } from "@/lib/api-client";

export function UpdateTL({ rapatId, poinId, status }: { rapatId: string; poinId: string; status: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [s, setS] = useState(status);
  const [c, setC] = useState("");
  const [err, setErr] = useState("");
  if (!open) return <Button variant="secondary" onClick={() => setOpen(true)}>Perbarui</Button>;
  return (
    <div className="w-full space-y-2 md:w-72">
      {err && <p className="text-xs text-red-600">{err}</p>}
      <select className="field-input" value={s} onChange={(e) => setS(e.target.value)}><option>Open</option><option>On Progress</option><option>Selesai</option></select>
      <input className="field-input" placeholder="Catatan / link bukti" value={c} onChange={(e) => setC(e.target.value)} />
      <div className="flex gap-2">
        <Button onClick={async () => { try { await api("/api/tindak-lanjut", { method: "POST", json: { rapatId, poinId, status: s, catatan: c } }); setOpen(false); router.refresh(); } catch (e) { setErr((e as Error).message); } }}>Simpan</Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>Batal</Button>
      </div>
    </div>
  );
}
