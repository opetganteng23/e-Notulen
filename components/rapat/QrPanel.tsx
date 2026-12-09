"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, LinkButton } from "@/components/ui";
import { api } from "@/lib/api-client";

type Jadwal = { buka: string; tutup: string; kustom: boolean }; // waktu WIB "YYYY-MM-DDTHH:MM"

export function QrPanel({ rapatId, qr, link, aktif, jendela, override, bolehAtur, kecil, jadwal }: { rapatId: string; qr: string; link: string; aktif: boolean; jendela: string; override: string; bolehAtur: boolean; kecil?: boolean; jadwal?: Jadwal }) {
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
      setMsg("Link disalin");
      setTimeout(() => setMsg(""), 2000);
    } catch {
      setMsg(link);
    }
  }
  return (
    <div className="space-y-3">
      {err && <Alert tone="error">{err}</Alert>}
      <div className="flex flex-col items-center gap-2">
        { }
        <img src={qr} alt="QR presensi" className={kecil ? "w-40" : "w-56 sm:w-64"} />
        <div className="break-all text-center text-xs text-slate-600">{link}</div>
        <div className={aktif ? "text-sm font-medium text-emerald-700" : "text-sm font-medium text-slate-500"}>{aktif ? "● QR aktif" : "○ QR tidak aktif"} · {jendela}</div>
        {override !== "auto" && <div className="text-xs text-amber-700">Diatur manual: {override === "buka" ? "dibuka" : "ditutup"}</div>}
        {jadwal?.kustom && <div className="text-xs text-slate-500">Jam QR diatur admin</div>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <LinkButton href={`/qr/${rapatId}`} target="_blank" variant="secondary">Layar penuh</LinkButton>
        <Button variant="secondary" onClick={salin}>{msg || "Salin link"}</Button>
      </div>
      {bolehAtur && (
        <div className="grid grid-cols-2 gap-2">
          {aktif ? <Button variant="danger" onClick={() => aksi("tutup")}>Tutup presensi</Button> : <Button onClick={() => aksi("buka")}>Buka presensi</Button>}
          {override !== "auto" ? <Button variant="ghost" onClick={() => aksi("auto")}>Ikuti jadwal</Button> : <Button variant="ghost" onClick={() => aksi("ganti")}>Ganti QR</Button>}
        </div>
      )}
      {bolehAtur && jadwal && (
        <div className="rounded-md border border-slate-200 p-2">
          <button type="button" className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline" onClick={() => setAtur((x) => !x)} aria-expanded={atur}>
            {atur ? "Batal atur jam" : "Atur jam buka/tutup QR"}
          </button>
          {atur && (
            <form
              className="mt-2 space-y-2"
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
      )}
    </div>
  );
}
