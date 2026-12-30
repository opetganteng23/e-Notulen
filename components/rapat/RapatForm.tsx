"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Card, Field, KotakTanggal, cx } from "@/components/ui";
import { Ikon, type NamaIkon } from "@/components/icons";
import { KLASIFIKASI } from "@/lib/klasifikasi";
import { api } from "@/lib/api-client";

type Opt = { id: string; nama: string; jabatan: string };
type Kunci = "namaRtm" | "tanggal" | "jamSelesai" | "materi" | "notulisId" | "penyetujuId";
const URUTAN: Kunci[] = ["namaRtm", "tanggal", "jamSelesai", "materi", "notulisId", "penyetujuId"];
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

const TEMPAT: { k: "ruang" | "zoom" | "hybrid"; l: string; ikon: NamaIkon }[] = [
  { k: "ruang", l: "Ruang", ikon: "ruang" },
  { k: "zoom", l: "Zoom", ikon: "video" },
  { k: "hybrid", l: "Hybrid", ikon: "hadir" },
];
const LAMA = [60, 90, 120, 180];
const kePukul = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const menit = (hm: string) => (/^\d\d:\d\d/.test(hm) ? Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5)) : null);
/** Tanggal WIB hari ini ditambah n hari, format YYYY-MM-DD. */
const hariLagi = (n: number) => new Date(Date.now() + 7 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
const seninDepan = () => hariLagi((8 - new Date(Date.now() + 7 * 3600_000).getUTCDay()) % 7 || 7);

function Pil({ aktif, onClick, children }: { aktif: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={aktif} onClick={onClick} className={cx("min-h-10 rounded-full border px-3.5 text-[13px] font-medium", aktif ? "border-brand bg-brand text-white" : "border-field bg-white hover:bg-slate-100")}>{children}</button>;
}
function Saklar({ judul, ket, nyala, onUbah }: { judul: string; ket: string; nyala: boolean; onUbah: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <span><b className="block text-sm font-semibold text-slate-900">{judul}</b><span className="text-[13px] text-slate-500">{ket}</span></span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={nyala} onChange={(e) => onUbah(e.target.checked)} />
      <span aria-hidden className="h-7 w-12 shrink-0 rounded-full bg-slate-400 p-0.5 transition after:block after:h-6 after:w-6 after:rounded-full after:bg-white after:transition peer-checked:bg-emerald-600 peer-checked:after:translate-x-5 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-aksen" />
    </label>
  );
}

export function RapatForm({ awal, notulis, penyetuju }: { awal: RapatAwal; notulis: Opt[]; penyetuju: Opt[] }) {
  const router = useRouter();
  const [v, setV] = useState(awal);
  const [err, setErr] = useState("");
  const [salah, setSalah] = useState<Partial<Record<Kunci, string>>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof RapatAwal>(k: K, val: RapatAwal[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    if (salah[k as Kunci]) setSalah((x) => ({ ...x, [k]: undefined }));
  };

  async function simpan(bukaRuang: boolean) {
    setErr("");
    const e: Partial<Record<Kunci, string>> = {};
    if (!v.namaRtm.trim()) e.namaRtm = "Nama rapat wajib diisi.";
    if (!v.tanggal) e.tanggal = "Tanggal rapat wajib diisi.";
    if (v.jamMulai && v.jamSelesai && v.jamSelesai <= v.jamMulai) e.jamSelesai = "Jam selesai harus setelah jam mulai.";
    if (!v.materi.length) e.materi = "Pilih minimal satu materi rapat.";
    if (!v.notulisId) e.notulisId = "Pilih notulis.";
    if (!v.penyetujuId) e.penyetujuId = "Pilih penyetuju.";
    setSalah(e);
    const pertama = URUTAN.find((k) => e[k]);
    if (pertama) {
      // Gulir dan fokus ke kolom pertama yang salah, agar pesan tidak tersembunyi di luar layar
      const el = document.getElementById(`f-${pertama}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      (el?.matches("input,select,textarea") ? el : el?.querySelector<HTMLElement>("input,select,textarea"))?.focus({ preventScroll: true });
      return;
    }
    setBusy(true);
    try {
      const body = { ...v, bukaRuang };
      const res = v.id ? await api<{ id: string }>(`/api/rapat/${v.id}`, { method: "PATCH", json: body }) : await api<{ id: string }>("/api/rapat", { method: "POST", json: body });
      router.push(`/rapat/${res.id}`);
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  const toggleMateri = (no: number) => set("materi", v.materi.includes(no) ? v.materi.filter((x) => x !== no) : [...v.materi, no].sort((a, b) => a - b));

  const mulai = menit(v.jamMulai);
  const selesai = menit(v.jamSelesai);
  const tanggalSah = /^\d{4}-\d\d-\d\d$/.test(v.tanggal);
  const semua = v.materi.length === KLASIFIKASI.length;
  const tempat = [v.tempat.jenis !== "zoom" && v.tempat.ruang.trim(), v.tempat.jenis !== "ruang" && "Zoom"].filter(Boolean).join(" dan ");
  const orang = (list: Opt[], id: string) => list.find((x) => x.id === id)?.nama;
  const kurang = [!v.namaRtm.trim() && "nama", !tanggalSah && "tanggal", !v.materi.length && "materi", !v.notulisId && "notulis", !v.penyetujuId && "penyetuju"].filter(Boolean) as string[];
  const jam = (m: number) => kePukul((m + 1440) % 1440).replace(":", ".");
  const ringkas: { ikon: NamaIkon; t: string; ada: boolean }[] = [
    { ikon: "lokasi", t: tempat || "Tempat belum diisi", ada: !!tempat },
    { ikon: "ubah", t: orang(notulis, v.notulisId) ? `Notulis ${orang(notulis, v.notulisId)}` : "Notulis belum dipilih", ada: !!v.notulisId },
    { ikon: "hadir", t: orang(penyetuju, v.penyetujuId) ? `Penyetuju ${orang(penyetuju, v.penyetujuId)}` : "Penyetuju belum dipilih", ada: !!v.penyetujuId },
    { ikon: "rapat", t: v.materi.length ? `${v.materi.length} materi dibahas` : "Belum ada materi", ada: !!v.materi.length },
    ...(mulai !== null && selesai !== null ? [{ ikon: "qr" as const, t: `QR terbuka ${jam(mulai - 30)} sampai ${jam(selesai + 30)}`, ada: true }] : []),
  ];

  return (
    <div className="space-y-4">
      {err && <Alert tone="error">{err}</Alert>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <Card title="Rapat">
            <div className="space-y-4">
              <Field label="Nama RTM" error={salah.namaRtm}><input id="f-namaRtm" aria-invalid={!!salah.namaRtm} required className="field-input min-h-[52px] text-base font-semibold sm:text-[17px]" value={v.namaRtm} onChange={(e) => set("namaRtm", e.target.value)} placeholder="Contoh: RTM Semester I 2027" /></Field>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Field label="Tanggal" error={salah.tanggal} className="col-span-2 sm:col-span-1"><input id="f-tanggal" aria-invalid={!!salah.tanggal} required type="date" className="field-input" value={v.tanggal} onChange={(e) => set("tanggal", e.target.value)} /></Field>
                <Field label="Mulai (WIB)"><input type="time" className="field-input" value={v.jamMulai} onChange={(e) => set("jamMulai", e.target.value)} /></Field>
                <Field label="Selesai (WIB)" error={salah.jamSelesai}><input id="f-jamSelesai" aria-invalid={!!salah.jamSelesai} type="time" className="field-input" value={v.jamSelesai} onChange={(e) => set("jamSelesai", e.target.value)} /></Field>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pilihan cepat tanggal dan durasi">
                <Pil aktif={v.tanggal === hariLagi(1)} onClick={() => set("tanggal", hariLagi(1))}>Besok</Pil>
                <Pil aktif={v.tanggal === seninDepan()} onClick={() => set("tanggal", seninDepan())}>Senin depan</Pil>
                {mulai !== null && LAMA.filter((d) => mulai + d < 1440).map((d) => <Pil key={d} aktif={selesai === mulai + d} onClick={() => set("jamSelesai", kePukul(mulai + d))}>{(d / 60).toLocaleString("id-ID")} jam</Pil>)}
              </div>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Tempat">
                {TEMPAT.map((t) => (
                  <button key={t.k} type="button" aria-pressed={v.tempat.jenis === t.k} onClick={() => set("tempat", { ...v.tempat, jenis: t.k })} className={cx("flex min-h-12 items-center justify-center gap-2 rounded-md border text-sm font-semibold", v.tempat.jenis === t.k ? "border-brand bg-brand-soft text-brand ring-1 ring-brand" : "border-field bg-white hover:bg-slate-100")}><Ikon nama={t.ikon} size={20} />{t.l}</button>
                ))}
              </div>
              <div className={cx("grid gap-3", v.tempat.jenis === "hybrid" && "sm:grid-cols-2")}>
                {v.tempat.jenis !== "zoom" && <Field label="Nama ruang"><input className="field-input" placeholder="Contoh: R. Rapat CoE" value={v.tempat.ruang} onChange={(e) => set("tempat", { ...v.tempat, ruang: e.target.value })} /></Field>}
                {v.tempat.jenis !== "ruang" && <Field label="Tautan Zoom"><input className="field-input" placeholder="https://zoom.us/j/..." value={v.tempat.linkZoom} onChange={(e) => set("tempat", { ...v.tempat, linkZoom: e.target.value })} /></Field>}
              </div>
            </div>
          </Card>
          <Card title="Materi yang dibahas" sub="Menjadi pilihan klasifikasi di notulensi." actions={<button type="button" className="tautan min-h-11 text-[13px]" onClick={() => set("materi", semua ? [] : KLASIFIKASI.map((k) => k.no))}>{semua ? "Kosongkan" : "Pilih semua"}</button>}>
            {salah.materi && <p className="mb-2 text-sm font-medium text-red-700" role="alert">{salah.materi}</p>}
            <div id="f-materi" className="flex flex-wrap gap-2">
              {KLASIFIKASI.map((k) => {
                const aktif = v.materi.includes(k.no);
                return (
                  <label key={k.no} title={k.label} className={cx("flex min-h-11 cursor-pointer items-center gap-2 rounded-full border py-1 pl-1.5 pr-3.5 text-[13px] font-medium leading-tight focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-aksen sm:min-h-10", aktif ? "border-brand bg-brand-soft text-brand ring-1 ring-brand" : "border-field bg-white hover:bg-slate-100")}>
                    <input type="checkbox" aria-invalid={!!salah.materi} className="sr-only" checked={aktif} onChange={() => toggleMateri(k.no)} />
                    <span className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold", aktif ? "bg-brand text-white" : "bg-slate-100 text-brand")}>{aktif ? <Ikon nama="centang" size={15} strokeWidth={2.8} /> : k.no}</span>{k.pendek}
                  </label>
                );
              })}
            </div>
            <Field label="Agenda (opsional)" className="mt-4"><textarea rows={3} className="field-input" placeholder="Susunan acara atau catatan untuk peserta" value={v.agenda} onChange={(e) => set("agenda", e.target.value)} /></Field>
          </Card>
          <Card title="Orang">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Notulis" error={salah.notulisId}>
                <select id="f-notulisId" aria-invalid={!!salah.notulisId} className="field-input" value={v.notulisId} onChange={(e) => set("notulisId", e.target.value)}>
                  <option value="">Pilih notulis</option>
                  {notulis.map((n) => <option key={n.id} value={n.id}>{n.nama}{n.jabatan ? ` · ${n.jabatan}` : ""}</option>)}
                </select>
              </Field>
              <Field label="Penyetuju" error={salah.penyetujuId}>
                <select id="f-penyetujuId" aria-invalid={!!salah.penyetujuId} className="field-input" value={v.penyetujuId} onChange={(e) => set("penyetujuId", e.target.value)}>
                  <option value="">Pilih penyetuju</option>
                  {penyetuju.map((n) => <option key={n.id} value={n.id}>{n.nama}{n.jabatan ? ` · ${n.jabatan}` : ""}</option>)}
                </select>
              </Field>
              <Field label="Undangan (opsional)" hint="Satu nama per baris, untuk melihat siapa yang belum hadir." className="sm:col-span-2">
                <textarea rows={4} className="field-input" value={v.undangan.join("\n")} onChange={(e) => set("undangan", e.target.value.split("\n"))} />
              </Field>
            </div>
          </Card>
          <Card title="Presensi dan survei">
            <div className="divide-y divide-slate-200">
              <Saklar judul="Tanda tangan di ponsel" ket="Peserta membubuhkan tanda tangan saat presensi." nyala={v.opsi.ttdPeserta} onUbah={(x) => set("opsi", { ...v.opsi, ttdPeserta: x })} />
              <Saklar judul="Survei kepuasan" ket="Muncul setelah peserta mengisi presensi." nyala={v.opsi.survey} onUbah={(x) => set("opsi", { ...v.opsi, survey: x })} />
            </div>
          </Card>
        </div>
        <aside className="overflow-hidden rounded-3xl border border-slate-200 bg-white lg:sticky lg:top-4" aria-label="Ringkasan rapat">
          <div className="panel-gelap flex items-center gap-4 p-5">
            {tanggalSah && <KotakTanggal tanggal={`${v.tanggal}T00:00:00+07:00`} tone="aksen" />}
            <div className="min-w-0">
              <b className="block break-words text-[17px] font-semibold leading-snug text-white">{v.namaRtm.trim() || "Nama rapat Anda"}</b>
              {mulai !== null && selesai !== null && <span className="text-[13px]">{jam(mulai)} sampai {jam(selesai)} WIB</span>}
            </div>
          </div>
          <div className="p-5">
            <ul className="mb-4 divide-y divide-dashed divide-slate-200 text-[13px]">
              {ringkas.map((x) => <li key={x.ikon} className={cx("flex items-start gap-2.5 py-2.5 first:pt-0", x.ada ? "text-slate-900" : "text-slate-500")}><Ikon nama={x.ikon} size={18} className="shrink-0 text-link" /><span className="min-w-0 break-words">{x.t}</span></li>)}
            </ul>
            {kurang.length > 0 && <p className="mb-3 text-[13px]">Tinggal isi <b>{kurang.join(", ")}</b>.</p>}
            <div className="flex flex-col gap-2.5">
              {(!v.status || v.status === "draft") && <Button disabled={busy} onClick={() => simpan(true)} className="min-h-12">{busy ? "Menyimpan..." : v.id ? "Simpan dan buka ruang rapat" : "Buat dan buka ruang rapat"}</Button>}
              <Button disabled={busy} variant={!v.status || v.status === "draft" ? "secondary" : "primary"} onClick={() => simpan(false)}>{v.id ? "Simpan perubahan" : "Simpan sebagai draf"}</Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
