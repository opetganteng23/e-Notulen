"use client";
import { Ikon } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, LinkButton } from "@/components/ui";
import { api } from "@/lib/api-client";

type Props = {
  id: string;
  status: string;
  peran: { admin: boolean; notulis: boolean; penyetuju: boolean };
  checklist: { label: string; ok: boolean }[];
  revisi: { oleh: string; catatan: string; at: string; jenis: string }[];
};

export function RapatActions({ id, status, peran, checklist, revisi }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [catatan, setCatatan] = useState("");
  const [mode, setMode] = useState<"" | "kembalikan">("");

  async function aksi(a: string, cat = "") {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/rapat/${id}/transisi`, { method: "POST", json: { aksi: a, catatan: cat } });
      if (a === "setujui") router.push(`/rapat/${id}/finalisasi`);
      router.refresh();
      setMode("");
      setCatatan("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const lengkap = checklist.every((c) => c.ok);
  const terakhir = revisi.filter((r) => r.jenis === "kembalikan").at(-1);

  return (
    <div className="space-y-3">
      {err && <Alert tone="error">{err}</Alert>}
      {status === "berlangsung" && terakhir && (
        <Alert tone="warn"><b>Catatan revisi dari {terakhir.oleh}:</b> {terakhir.catatan}</Alert>
      )}
      {(status === "draft" || status === "berlangsung") && (
        <div>
          <div className="mb-2 text-sm font-semibold">Kelengkapan sebelum review</div>
          <ul className="space-y-1 text-sm">
            {checklist.map((c) => (
              <li key={c.label} className={c.ok ? "text-emerald-700" : "text-slate-500"}><span className="inline-flex items-center gap-1.5"><Ikon nama={c.ok ? "centang" : "jam"} size={14} />{c.label}</span></li>
            ))}
          </ul>
        </div>
      )}
      {status === "draft" && (peran.admin || peran.notulis) && <Button className="w-full" disabled={busy} onClick={() => aksi("buka")}>Buka ruang rapat</Button>}
      {status === "berlangsung" && (peran.notulis || peran.admin) && (
        <Button className="w-full" disabled={busy || !lengkap} onClick={() => aksi("ajukan_review")} title={lengkap ? "" : "Lengkapi checklist dulu"}>Ajukan review ke penyetuju</Button>
      )}
      {status === "review" && !peran.penyetuju && <Alert>Menunggu review penyetuju. Notulensi terkunci sementara.</Alert>}
      {status === "review" && peran.penyetuju && (
        <div className="space-y-2">
          <Alert>Periksa notulensi, daftar hadir, dan foto. Setujui untuk membuat PDF final bernomor dokumen.</Alert>
          {mode === "kembalikan" ? (
            <>
              <textarea className="field-input" rows={3} placeholder="Catatan revisi untuk notulis (wajib)" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
              <div className="flex gap-2">
                <Button variant="danger" className="flex-1" disabled={busy || !catatan.trim()} onClick={() => aksi("kembalikan", catatan)}>Kirim revisi</Button>
                <Button variant="ghost" onClick={() => setMode("")}>Batal</Button>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Button variant="success" disabled={busy} onClick={() => aksi("setujui")}>{busy ? "Membuat PDF…" : "Setujui"}</Button>
              <Button variant="danger" disabled={busy} onClick={() => setMode("kembalikan")}>Kembalikan dengan catatan</Button>
            </div>
          )}
        </div>
      )}
      {(status === "menunggu_ttd" || status === "closed") && <LinkButton href={`/rapat/${id}/finalisasi`} className="w-full">{status === "closed" ? "Lihat dokumen final" : "Finalisasi & tanda tangan"}</LinkButton>}
    </div>
  );
}
