"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Card, Field, cx } from "@/components/ui";
import { KLASIFIKASI } from "@/lib/klasifikasi";
import { api } from "@/lib/api-client";

type Opt = { id: string; nama: string; jabatan: string };
export type RapatAwal = {
  id?: string;
  namaRtm: string;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  tempat: { jenis: "ruang" | "zoom" | "hybrid"; ruang: string; linkZoom: string };
  agenda: string;
  materi: number[];
  notulisId: string;
  penyetujuId: string;
  undangan: string[];
  opsi: { ttdPeserta: boolean; survey: boolean };
  status?: string;
};

export function RapatForm({ awal, notulis, penyetuju, unit }: { awal: RapatAwal; notulis: Opt[]; penyetuju: Opt[]; unit: string }) {
  const router = useRouter();
  const [v, setV] = useState(awal);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof RapatAwal>(k: K, val: RapatAwal[K]) => setV((x) => ({ ...x, [k]: val }));

  async function simpan(bukaRuang: boolean) {
    setErr("");
    if (!v.namaRtm.trim() || !v.tanggal) return setErr("Nama rapat dan tanggal wajib diisi.");
    if (!v.materi.length) return setErr("Pilih minimal satu materi rapat.");
    if (!v.notulisId || !v.penyetujuId) return setErr("Pilih notulis dan penyetuju.");
    setBusy(true);
    try {
      const body = { ...v, bukaRuang };
      const res = v.id ? await api<{ id: string }>(`/api/rapat/${v.id}`, { method: "PATCH", json: body }) : await api<{ id: string }>("/api/rapat", { method: "POST", json: body });
      router.push(`/rapat/${res.id}`);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  const toggleMateri = (no: number) => set("materi", v.materi.includes(no) ? v.materi.filter((x) => x !== no) : [...v.materi, no].sort((a, b) => a - b));

  return (
    <div className="space-y-4">
      {err && <Alert tone="error">{err}</Alert>}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card title="Identitas rapat">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="SOTK" className="sm:col-span-2"><input className="field-input" value={unit} disabled /></Field>
              <Field label="Nama RTM" className="sm:col-span-2"><input className="field-input" value={v.namaRtm} onChange={(e) => set("namaRtm", e.target.value)} placeholder="Rapat RTM II 2026" /></Field>
              <Field label="Tanggal" className="sm:col-span-2"><input type="date" className="field-input" value={v.tanggal} onChange={(e) => set("tanggal", e.target.value)} /></Field>
              <Field label="Mulai (WIB)"><input type="time" className="field-input" value={v.jamMulai} onChange={(e) => set("jamMulai", e.target.value)} /></Field>
              <Field label="Selesai (WIB)"><input type="time" className="field-input" value={v.jamSelesai} onChange={(e) => set("jamSelesai", e.target.value)} /></Field>
              <div className="sm:col-span-2">
                <span className="mb-1 block text-sm font-medium text-slate-700">Tempat</span>
                <div className="mb-2 grid grid-cols-3 gap-2">
                  {(["ruang", "zoom", "hybrid"] as const).map((j) => (
                    <button key={j} type="button" onClick={() => set("tempat", { ...v.tempat, jenis: j })} className={cx("rounded-lg border px-3 py-2 text-sm capitalize", v.tempat.jenis === j ? "border-brand bg-brand-soft font-medium text-brand" : "border-slate-300 bg-white")}>{j}</button>
                  ))}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {v.tempat.jenis !== "zoom" && <input className="field-input" placeholder="Nama ruang" value={v.tempat.ruang} onChange={(e) => set("tempat", { ...v.tempat, ruang: e.target.value })} />}
                  {v.tempat.jenis !== "ruang" && <input className="field-input" placeholder="Link Zoom" value={v.tempat.linkZoom} onChange={(e) => set("tempat", { ...v.tempat, linkZoom: e.target.value })} />}
                </div>
              </div>
              <Field label="Agenda" className="sm:col-span-2"><textarea rows={3} className="field-input" value={v.agenda} onChange={(e) => set("agenda", e.target.value)} /></Field>
            </div>
          </Card>
          <Card title="Materi rapat">
            <p className="mb-3 text-sm text-slate-600">Boleh pilih lebih dari satu. Pilihan ini menjadi isi dropdown Klasifikasi RTM di notulensi.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {KLASIFIKASI.map((k) => (
                <label key={k.no} className={cx("flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm", v.materi.includes(k.no) ? "border-brand bg-brand-soft" : "border-slate-200 bg-white")}>
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#b91c1c]" checked={v.materi.includes(k.no)} onChange={() => toggleMateri(k.no)} />
                  <span>{k.no}. {k.label}</span>
                </label>
              ))}
            </div>
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Orang">
            <div className="space-y-4">
              <Field label="Notulis (Dibuat oleh)">
                <select className="field-input" value={v.notulisId} onChange={(e) => set("notulisId", e.target.value)}>
                  <option value="">Pilih notulis</option>
                  {notulis.map((n) => <option key={n.id} value={n.id}>{n.nama}{n.jabatan ? ` · ${n.jabatan}` : ""}</option>)}
                </select>
              </Field>
              <Field label="Penyetuju (Disetujui oleh)">
                <select className="field-input" value={v.penyetujuId} onChange={(e) => set("penyetujuId", e.target.value)}>
                  <option value="">Pilih penyetuju</option>
                  {penyetuju.map((n) => <option key={n.id} value={n.id}>{n.nama}{n.jabatan ? ` · ${n.jabatan}` : ""}</option>)}
                </select>
              </Field>
              <Field label="Undangan (opsional)" hint="Satu nama per baris. Dipakai untuk membandingkan hadir vs tidak hadir.">
                <textarea rows={4} className="field-input" value={v.undangan.join("\n")} onChange={(e) => set("undangan", e.target.value.split("\n"))} />
              </Field>
            </div>
          </Card>
          <Card title="QR presensi & survey">
            <div className="space-y-3 text-sm">
              <p className="text-slate-600">QR aktif otomatis 30 menit sebelum mulai sampai 30 menit setelah selesai. Admin bisa membuka/menutup manual.</p>
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#b91c1c]" checked={v.opsi.ttdPeserta} onChange={(e) => set("opsi", { ...v.opsi, ttdPeserta: e.target.checked })} /> Minta tanda tangan di HP</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#b91c1c]" checked={v.opsi.survey} onChange={(e) => set("opsi", { ...v.opsi, survey: e.target.checked })} /> Tampilkan survey kepuasan setelah check-in</label>
            </div>
          </Card>
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
            {(!v.status || v.status === "draft") && <Button disabled={busy} onClick={() => simpan(true)} className="flex-1">Simpan & buka ruang rapat</Button>}
            <Button disabled={busy} variant="secondary" onClick={() => simpan(false)} className="flex-1">{v.id ? "Simpan perubahan" : "Simpan draft"}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
