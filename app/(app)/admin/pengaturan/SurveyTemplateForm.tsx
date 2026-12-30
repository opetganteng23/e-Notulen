"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Sorotan, cx } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { LABEL_WAJAH, Wajah } from "@/components/Wajah";
import { api } from "@/lib/api-client";

export function SurveyTemplateForm({ bawaan, awal }: { bawaan: string[]; awal: string[] }) {
  const router = useRouter();
  const [v, setV] = useState(awal);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [aktif, setAktif] = useState(0);
  async function simpan(nilai: string[]) {
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/unit/survey", { method: "PUT", json: { pertanyaan: nilai } });
      setV(nilai);
      setMsg({ tone: "success", t: "Pertanyaan survei tersimpan. Berlaku untuk rapat yang dibuat setelah ini." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "error", t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  const teks = v[aktif]?.trim() || bawaan[aktif];
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1.25fr_1fr]">
      <Card title="Pertanyaan survei" sub="Berlaku untuk rapat baru. Rapat yang sudah dibuat tetap memakai pertanyaan lamanya.">
        <form onSubmit={(e) => { e.preventDefault(); simpan(v); }}>
          {msg && <div className="mb-3"><Alert tone={msg.tone}>{msg.t}</Alert></div>}
          <ol className="-mx-2.5 space-y-1">
            {bawaan.map((b, i) => (
              <li key={i}>
                <label className={cx("flex items-center gap-3 rounded-xl px-2.5 py-2", aktif === i && "bg-aksen-krem")}>
                  <span className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold", aktif === i ? "bg-aksen text-aksen-tinta" : "bg-slate-100 text-brand")}><span className="sr-only">Pertanyaan </span>{i + 1}</span>
                  <input className="field-input" maxLength={120} placeholder={b} value={v[i]} onFocus={() => setAktif(i)} onChange={(e) => setV(v.map((x, j) => (j === i ? e.target.value : x)))} />
                </label>
              </li>
            ))}
          </ol>
          <div className="mt-2 flex items-center gap-3 text-sm">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-brand"><Ikon nama="kunci" size={16} /></span>
            <span><b className="block font-semibold text-slate-900">Masukan untuk rapat ini</b><span className="text-slate-500">Isian bebas, selalu ada dan boleh dikosongkan.</span></span>
          </div>
          <p className="mt-4 text-[13px] text-slate-500">Kolom yang dikosongkan memakai teks bawaan.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan pertanyaan"}</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => simpan(bawaan.map(() => ""))}>Kembalikan ke bawaan</Button>
          </div>
        </form>
      </Card>
      <Sorotan className="xl:sticky xl:top-4">
        <h2 className="text-[17px] font-bold text-white">Yang dilihat peserta</h2>
        <p className="text-sm">Pratinjau pertanyaan {aktif + 1}.</p>
        <div className="mx-auto my-5 max-w-[340px] rounded-3xl bg-white p-4 text-slate-700 shadow-[0_0_0_7px_rgba(0,25,32,.5)]">
          <p className="text-[13px] text-slate-500">Pertanyaan {aktif + 1} dari {bawaan.length}</p>
          <div className="mt-2 flex gap-1" aria-hidden>{bawaan.map((_, i) => <i key={i} className={cx("h-1.5 flex-1 rounded-full", i <= aktif ? "bg-aksen" : "bg-slate-100")} />)}</div>
          <p className="flex min-h-28 items-center justify-center break-words text-center text-lg font-bold leading-snug text-slate-900">{teks}</p>
          <div className="grid grid-cols-5 gap-1">{LABEL_WAJAH.map((l, i) => <span key={l} className="grid justify-items-center gap-1.5 text-center text-[11px] font-medium leading-tight"><Wajah nilai={i + 1} ukuran={46} />{l}</span>)}</div>
        </div>
        <div className="flex justify-center">
          {bawaan.map((_, i) => <button key={i} type="button" onClick={() => setAktif(i)} aria-label={`Lihat pertanyaan ${i + 1}`} aria-pressed={aktif === i} className="grid h-11 w-8 place-items-center"><i className={cx("block h-2.5 rounded-full transition-all", aktif === i ? "w-6 bg-aksen-pucat" : "w-2.5 bg-white/45")} /></button>)}
        </div>
      </Sorotan>
    </div>
  );
}
