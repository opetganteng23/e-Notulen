"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Alert, Button, cx } from "@/components/ui";
import { api } from "@/lib/api-client";

type Jadwal = { buka: string; tutup: string; kustom: boolean }; // waktu WIB "YYYY-MM-DDTHH:MM"

export function QrPanel({ rapatId, qr, link, aktif, jendela, override, bolehAtur, kecil, jadwal, hitung }: { hitung?: ReactNode; rapatId: string; qr: string; link: string; aktif: boolean; jendela: string; override: string; bolehAtur: boolean; kecil?: boolean; jadwal?: Jadwal }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [atur, setAtur] = useState(false);
  const [buka, setBuka] = useState(jadwal?.buka ?? "");
  const [tutup, setTutup] = useState(jadwal?.tutup ?? "");
  async function aksi(a: string, extra: Record<string, string> = {}) {
    setErr("");
    try {
      await api(`/api/rapat/${rapatId}/presensi`, { method: "POST", json: { aksi: a, ...extra } });
      if (a.startsWith("jadwal")) setAtur(false);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  async function salin() {
    try {
      await navigator.clipboard.writeText(link);
      setMsg("Tautan disalin");
      setTimeout(() => setMsg(""), 2000);
    } catch {
      setMsg(link);
    }
  }
  return (
    <div className="space-y-3">
      {err && <Alert tone="error">{err}</Alert>}
      <div className={cx(kecil ? "flex items-center gap-4" : "grid justify-items-center gap-3 text-center")}>
        <a href={`/qr/${rapatId}`} target="_blank" className="shrink-0 rounded-xl border border-slate-200 bg-white p-1.5" aria-label="Buka QR presensi di layar penuh"><img src={qr} alt="QR presensi" className={kecil ? "h-24 w-24" : "h-56 w-56 sm:h-64 sm:w-64"} /></a>
        {hitung}
      </div>
      {!kecil && <div className="break-all rounded-md bg-slate-50 px-3 py-2 text-center font-mono text-xs">{link.replace(/^https?:\/\//, "")}</div>}
      <div className="flex items-center justify-between gap-3">
        <div className="text-[13px]">
          <b className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><span className={cx("h-2 w-2 rounded-full", aktif ? "g-denyut bg-[#1e8a5a]" : "bg-slate-400")} aria-hidden />{aktif ? "Presensi dibuka" : "Presensi ditutup"}</b>
          <span className="text-slate-500">{jendela}{override !== "auto" ? `, ${override === "buka" ? "dibuka" : "ditutup"} manual` : jadwal?.kustom ? ", jam diatur admin" : ", ikut jadwal"}</span>
        </div>
        {bolehAtur && (
          <button type="button" role="switch" aria-checked={aktif} aria-label="Buka presensi" onClick={() => aksi(aktif ? "tutup" : "buka")} className="grid h-11 w-12 shrink-0 place-items-center">
            <span className={cx("block h-7 w-12 rounded-full p-0.5 transition", aktif ? "bg-emerald-600" : "bg-slate-400")}><span className={cx("block h-6 w-6 rounded-full bg-white transition", aktif && "translate-x-5")} /></span>
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 text-[13px]">
        <a href={`/qr/${rapatId}`} target="_blank" className="tautan inline-flex min-h-11 items-center">Layar penuh</a>
        <button type="button" onClick={salin} className="tautan min-h-11 break-all text-left" aria-live="polite">{msg || "Salin tautan"}</button>
        {bolehAtur && override !== "auto" && <button type="button" onClick={() => aksi("auto")} className="tautan min-h-11">Ikuti jadwal</button>}
        {bolehAtur && jadwal && <button type="button" onClick={() => setAtur((x) => !x)} aria-expanded={atur} className="tautan min-h-11">{atur ? "Batal atur jam" : "Atur jam"}</button>}
        {bolehAtur && override === "auto" && !kecil && <button type="button" onClick={() => aksi("ganti")} className="tautan min-h-11">Ganti QR</button>}
      </div>
      {bolehAtur && jadwal && atur && (
            <form
              className="space-y-3 rounded-xl bg-slate-50 p-3"
              onSubmit={(e) => {
                e.preventDefault();
                aksi("jadwal", { bukaAt: buka, tutupAt: tutup });
              }}
            >
              <label className="block text-xs"><span className="mb-1 block font-medium">Buka (WIB)</span><input type="datetime-local" className="field-input" value={buka} onChange={(e) => setBuka(e.target.value)} required /></label>
              <label className="block text-xs"><span className="mb-1 block font-medium">Tutup (WIB)</span><input type="datetime-local" className="field-input" value={tutup} onChange={(e) => setTutup(e.target.value)} required /></label>
              <p className="text-[11px] text-slate-500">Bawaan: 30 menit sebelum mulai sampai 30 menit setelah selesai. Tombol buka/tutup manual tetap bisa dipakai kapan saja.</p>
              <div className="grid grid-cols-2 gap-2">
                <Button type="submit">Simpan jam</Button>
                {jadwal.kustom ? <Button type="button" variant="ghost" onClick={() => aksi("jadwal_default")}>Pakai bawaan</Button> : <span />}
              </div>
            </form>
      )}
    </div>
  );
}
