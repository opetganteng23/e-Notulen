"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Cek, Cincin, LinkButton } from "@/components/ui";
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

  const beres = checklist.filter((c) => c.ok).length;
  const bisaEdit = peran.admin || peran.notulis;

  return (
    <div className="space-y-4">
      {err && <Alert tone="error">{err}</Alert>}
      {status === "berlangsung" && terakhir && (
        <Alert tone="warn"><b>Catatan dari {terakhir.oleh}:</b> <span className="whitespace-pre-line break-words">{terakhir.catatan}</span></Alert>
      )}
      {(status === "draft" || status === "berlangsung") && (
        <>
          <div className="flex items-center gap-3.5">
            <Cincin nilai={beres / checklist.length} teks={`${beres}/${checklist.length}`} penuh={lengkap} />
            <div><h2 className="text-[17px] font-bold text-slate-900">{lengkap ? "Siap dikirim" : beres >= checklist.length - 2 ? "Hampir siap" : "Kelengkapan"}</h2><p className="text-[13px]">{lengkap ? "Semua syarat sudah lengkap." : "Lengkapi yang belum, lalu kirim."}</p></div>
          </div>
          <ul className="text-sm">
            {checklist.map((c) => (
              <li key={c.label} className="flex min-h-9 items-center gap-2.5"><Cek ok={c.ok} /><span className="min-w-0 flex-1">{c.label}<span className="sr-only">{c.ok ? ", lengkap" : ", belum"}</span></span>
                {!c.ok && bisaEdit && /foto/.test(c.label) && <Link href={`/rapat/${id}?tab=foto`} scroll={false} className="inline-flex min-h-8 items-center rounded-full bg-aksen-muda px-3 text-[13px] font-semibold text-[#8f3907] hover:bg-[#f9cfae]">Tambah</Link>}
              </li>
            ))}
          </ul>
        </>
      )}
      {status === "draft" && bisaEdit && <Button className="w-full" disabled={busy} onClick={() => aksi("buka")}>Mulai rapat</Button>}
      {status === "berlangsung" && bisaEdit && (
        <Button className="w-full" disabled={busy || !lengkap} onClick={() => aksi("ajukan_review")}>{busy ? "Mengirim..." : "Kirim untuk ditinjau"}</Button>
      )}
      {status === "review" && !peran.penyetuju && <><h2 className="text-[17px] font-bold text-slate-900">Sedang ditinjau</h2><p className="text-sm">Menunggu keputusan penyetuju. Notulensi terkunci sementara.</p></>}
      {status === "review" && peran.penyetuju && (
        <div className="space-y-3">
          <div><h2 className="text-[17px] font-bold text-slate-900">Tinjau risalah</h2><p className="text-sm">Periksa notulensi, daftar hadir, dan foto. Setelah disetujui, PDF bernomor dokumen dibuat dan siap ditandatangani.</p></div>
          {mode === "kembalikan" ? (
            <>
              <label className="block"><span className="mb-1.5 block text-[13px] font-semibold text-slate-900">Catatan untuk notulis</span><textarea autoFocus className="field-input" rows={4} placeholder="Contoh: PIC poin 2 belum tepat" value={catatan} onChange={(e) => setCatatan(e.target.value)} /></label>
              <div className="flex gap-2">
                <Button className="flex-1" disabled={busy || !catatan.trim()} onClick={() => aksi("kembalikan", catatan)}>Kembalikan</Button>
                <Button variant="ghost" onClick={() => setMode("")}>Batal</Button>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Button disabled={busy} onClick={() => aksi("setujui")}>{busy ? "Membuat PDF, mohon tunggu..." : "Setujui"}</Button>
              <Button variant="secondary" disabled={busy} onClick={() => setMode("kembalikan")}>Kembalikan dengan catatan</Button>
            </div>
          )}
        </div>
      )}
      {(status === "menunggu_ttd" || status === "closed") && (
        <>
          <div><h2 className="text-[17px] font-bold text-slate-900">{status === "closed" ? "Risalah selesai" : "Menunggu tanda tangan"}</h2><p className="text-sm">{status === "closed" ? "Dokumen final sudah lengkap dan terkunci." : "Risalah disetujui. Notulis dan penyetuju perlu menandatangani."}</p></div>
          <LinkButton href={`/rapat/${id}/finalisasi`} className="w-full">{status === "closed" ? "Lihat dokumen final" : "Buka tanda tangan"}</LinkButton>
        </>
      )}
    </div>
  );
}
