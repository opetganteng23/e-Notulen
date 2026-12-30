"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Alert, Button } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { STATUS_POIN, labelPoin } from "@/lib/klasifikasi";

export function UpdateTL({ rapatId, poinId, status, judul }: { rapatId: string; poinId: string; status: string; judul: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && ref.current && !ref.current.open) ref.current.showModal();
  }, [open]);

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

  const tutup = () => {
    setOpen(false);
    setErr("");
  };
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>Perbarui</Button>
      {open && (
        <dialog ref={ref} onClose={tutup} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-label={`Perbarui: ${judul}`} className="m-0 mt-auto w-full max-w-none rounded-t-3xl bg-white p-0 text-slate-700 backdrop:bg-[rgba(6,40,48,.55)] sm:m-auto sm:max-w-lg sm:rounded-3xl">
          <form onSubmit={simpan} className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><h2 className="text-lg font-bold text-slate-900">Perbarui tindak lanjut</h2><p className="break-words text-sm">{judul}</p></div>
              <button type="button" onClick={() => ref.current?.close()} className="grid h-11 w-11 shrink-0 place-items-center rounded-md hover:bg-slate-100" aria-label="Tutup"><Ikon nama="tutup" size={20} /></button>
            </div>
            {err && <Alert tone="error">{err}</Alert>}
            <fieldset>
              <legend className="mb-1.5 text-[13px] font-semibold text-slate-900">Status</legend>
              <div className="grid grid-cols-3 gap-2">
                {STATUS_POIN.map((x) => (
                  <label key={x} className="flex min-h-12 cursor-pointer items-center justify-center rounded-md border border-field px-2 text-center text-sm font-semibold has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand has-checked:ring-1 has-checked:ring-brand has-focus-visible:outline-3 has-focus-visible:outline-aksen">
                    <input type="radio" name="status" value={x} defaultChecked={x === status} className="sr-only" />{labelPoin(x)}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block"><span className="mb-1.5 block text-[13px] font-semibold text-slate-900">Perkembangan atau tautan bukti</span><textarea name="catatan" rows={3} className="field-input" maxLength={2000} /></label>
            <label className="block"><span className="mb-1.5 block text-[13px] font-semibold text-slate-900">File bukti <span className="font-normal text-slate-500">(opsional, maks. 4 MB)</span></span>
              <input name="bukti" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.pptx" className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-md file:border file:border-solid file:border-field file:bg-white file:px-4 file:font-semibold file:text-slate-900" />
            </label>
            <Button type="submit" disabled={busy} className="w-full">{busy ? "Menyimpan..." : "Simpan perkembangan"}</Button>
          </form>
        </dialog>
      )}
    </>
  );
}
