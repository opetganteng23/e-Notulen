"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button } from "@/components/ui";
import { api } from "@/lib/api-client";

export function AksiMasukan({ rapatId, mid }: { rapatId: string; mid: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function kirim(status: "diterima" | "ditolak") {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/rapat/${rapatId}/masukan/${mid}`, { method: "PATCH", json: { status } });
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="mt-2 space-y-2">
      {err && <Alert tone="error">{err}</Alert>}
      <div className="flex gap-2">
        <Button disabled={busy} onClick={() => kirim("diterima")} className="min-h-10">Terima</Button>
        <Button disabled={busy} variant="secondary" onClick={() => kirim("ditolak")} className="min-h-10">Tolak</Button>
      </div>
    </div>
  );
}
