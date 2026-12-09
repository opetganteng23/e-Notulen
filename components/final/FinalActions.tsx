"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button } from "@/components/ui";
import { api } from "@/lib/api-client";

export function SignBox({ rapatId, token, nama, peran, terkunci = true }: { rapatId: string; token?: string; nama: string; peran: string; terkunci?: boolean }) {
  const router = useRouter();
  const [setuju, setSetuju] = useState(false);
  const [tolak, setTolak] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  async function kirim(aksi: "setuju" | "tolak") {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/rapat/${rapatId}/ttd`, { method: "POST", json: { aksi, setuju, alasan, token } });
      setOk(aksi === "setuju" ? "Tanda tangan tersimpan." : "Dokumen dikembalikan untuk revisi.");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (ok) return <Alert tone="success">{ok}</Alert>;
  return (
    <div className="space-y-3">
      {!terkunci && <p className="text-xs text-slate-500">Langkah 2: tombol tanda tangan aktif setelah posisi kotak tanda tangan Anda dikunci.</p>}
      {err && <Alert tone="error">{err}</Alert>}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[#b91c1c]" checked={setuju} onChange={(e) => setSetuju(e.target.checked)} />
        <span>Saya, <b>{nama}</b>, telah membaca risalah ini dan menandatanganinya secara elektronik sebagai <b>{peran}</b>.</span>
      </label>
      {!tolak ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button disabled={busy || !setuju || !terkunci} onClick={() => kirim("setuju")} className="flex-1">{busy ? "Memproses…" : "Tanda tangani"}</Button>
          <Button variant="danger" disabled={busy} onClick={() => setTolak(true)}>Tolak</Button>
        </div>
      ) : (
        <div className="space-y-2">
          <textarea rows={3} className="field-input" placeholder="Alasan menolak (wajib). Rapat akan kembali ke Berlangsung dan versi naik." value={alasan} onChange={(e) => setAlasan(e.target.value)} />
          <div className="flex gap-2">
            <Button variant="danger" disabled={busy || !alasan.trim()} onClick={() => kirim("tolak")}>Kirim penolakan</Button>
            <Button variant="ghost" onClick={() => setTolak(false)}>Batal</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function UploadTtd({ rapatId }: { rapatId: string }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function unggah(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setErr("");
    const fd = new FormData();
    fd.set("file", f);
    const r = await fetch(`/api/rapat/${rapatId}/upload-ttd`, { method: "POST", body: fd });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) setErr(data.error || "Gagal unggah");
    setBusy(false);
    router.refresh();
  }
  return (
    <div className="space-y-2">
      {err && <Alert tone="error">{err}</Alert>}
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-4 text-center text-sm hover:border-brand">
        <span className="font-medium">{busy ? "Mengunggah…" : "Pilih PDF bertanda tangan"}</span>
        <span className="text-xs text-slate-500">Hasil scan TTD basah atau TTD digital lain · maks. 4 MB</span>
        <input type="file" accept="application/pdf" className="sr-only" disabled={busy} onChange={(e) => unggah(e.target.files?.[0])} />
      </label>
    </div>
  );
}

export function VerifikasiUpload({ rapatId }: { rapatId: string }) {
  const router = useRouter();
  const [catatan, setCatatan] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function kirim(terima: boolean) {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/rapat/${rapatId}/upload-ttd/verifikasi`, { method: "POST", json: { terima, catatan } });
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      {err && <Alert tone="error">{err}</Alert>}
      <input className="field-input" placeholder="Catatan (wajib bila menolak)" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="success" disabled={busy} onClick={() => kirim(true)} className="flex-1">Verifikasi & tandai Closed</Button>
        <Button variant="danger" disabled={busy} onClick={() => kirim(false)}>Tolak file</Button>
      </div>
    </div>
  );
}

export function BukaRevisi({ rapatId }: { rapatId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [err, setErr] = useState("");
  async function kirim() {
    setErr("");
    try {
      await api(`/api/rapat/${rapatId}/transisi`, { method: "POST", json: { aksi: "buka_revisi", catatan: alasan } });
      router.push(`/rapat/${rapatId}`);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  if (!open) return <Button variant="secondary" className="w-full" onClick={() => setOpen(true)}>Buka revisi (versi baru)</Button>;
  return (
    <div className="space-y-2">
      {err && <Alert tone="error">{err}</Alert>}
      <textarea rows={3} className="field-input" placeholder="Alasan buka revisi (wajib, tercatat di log)" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
      <div className="flex gap-2">
        <Button variant="danger" disabled={!alasan.trim()} onClick={kirim}>Buka revisi</Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>Batal</Button>
      </div>
    </div>
  );
}

export function ProsesUlang({ rapatId }: { rapatId: string }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2">
      <Alert tone="warn">Semua tanda tangan lengkap, tetapi PDF final belum berhasil dibuat.</Alert>
      {err && <Alert tone="error">{err}</Alert>}
      <Button disabled={busy} className="w-full" onClick={async () => { setBusy(true); setErr(""); try { await api(`/api/rapat/${rapatId}/ttd`, { method: "POST", json: { aksi: "proses_ulang" } }); router.refresh(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } }}>Proses ulang PDF final</Button>
    </div>
  );
}
