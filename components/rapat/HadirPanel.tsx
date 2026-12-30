"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Avatar, Badge, Button } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { api } from "@/lib/api-client";

type H = { id: string; nama: string; idNomor: string; jabatan: string; unit: string; email: string; kategori: string; checkInAt: string; sumber: string; perangkatSama: boolean; ttd: boolean };
const jam = (s: string) => new Date(s).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(":", ".");

export function HadirPanel({ rapatId, bolehTambah, admin, live, undangan, jumlahAwal }: { rapatId: string; bolehTambah: boolean; admin: boolean; live: boolean; undangan: string[]; jumlahAwal: number }) {
  const router = useRouter();
  // BUG-P1-003: label tab "Hadir (n)" dirender server; segarkan bila jumlah berubah.
  const dikenal = useRef(jumlahAwal);
  const [list, setList] = useState<H[]>([]);
  const [pribadi, setPribadi] = useState(true);
  const [err, setErr] = useState("");
  const [form, setForm] = useState(false);
  const [aksi, setAksi] = useState<{ id: string; mode: "hapus" | "koreksi" } | null>(null);
  const [busy, setBusy] = useState(false);

  const muat = useCallback(async () => {
    try {
      const r = await api<{ list: H[]; pribadi: boolean }>(`/api/rapat/${rapatId}/hadir`);
      setList(r.list);
      setPribadi(r.pribadi);
      if (r.list.length !== dikenal.current) {
        dikenal.current = r.list.length;
        router.refresh();
      }
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [rapatId, router]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    muat();
    if (!live) return;
    const t = setInterval(muat, 5000);
    return () => clearInterval(t);
  }, [muat, live]);

  async function tambah(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setErr("");
    try {
      await api(`/api/rapat/${rapatId}/hadir`, { method: "POST", json: { ...f } });
      (e.target as HTMLFormElement).reset();
      setForm(false);
      muat();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function kirimAksi(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!aksi) return;
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setErr("");
    try {
      await api(`/api/rapat/${rapatId}/hadir/${aksi.id}`, { method: aksi.mode === "hapus" ? "DELETE" : "PATCH", json: f });
      setAksi(null);
      muat();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const nManual = list.filter((h) => h.sumber === "manual").length;
  const namaHadir = new Set(list.map((h) => h.nama.trim().toLowerCase()));
  const tidakHadir = undangan.filter((u) => u.trim() && !namaHadir.has(u.trim().toLowerCase()));

  const formAksi = (h: H) =>
    aksi?.id === h.id && (
      <form onSubmit={kirimAksi} className="mt-3 space-y-2.5 rounded-xl bg-slate-50 p-3">
        {aksi.mode === "koreksi" && (
          <div className="grid gap-2 sm:grid-cols-2">
            <input name="nama" defaultValue={h.nama} className="field-input" aria-label="Nama" placeholder="Nama" required />
            <input name="idNomor" defaultValue={h.idNomor} className="field-input" aria-label="NIP/ID" placeholder="NIP/ID" />
            <input name="jabatan" defaultValue={h.jabatan} className="field-input" aria-label="Jabatan" placeholder="Jabatan" />
            <input name="unit" defaultValue={h.unit} className="field-input" aria-label="Unit" placeholder="Unit" />
          </div>
        )}
        <input name="alasan" className="field-input" aria-label="Alasan" placeholder={aksi.mode === "hapus" ? "Alasan menghapus (wajib, tercatat di log)" : "Alasan koreksi (wajib, tercatat di log)"} required minLength={3} />
        <div className="flex gap-2">
          <Button type="submit" variant={aksi.mode === "hapus" ? "danger" : "primary"} disabled={busy}>{aksi.mode === "hapus" ? "Hapus entri" : "Simpan koreksi"}</Button>
          <Button type="button" variant="ghost" onClick={() => setAksi(null)}>Batal</Button>
        </div>
      </form>
    );

  return (
    <div className="space-y-4">
      {err && <Alert tone="error">{err}</Alert>}
      {!pribadi && <p className="rounded-md bg-slate-50 p-2 text-xs text-slate-600">NIP/ID disamarkan dan tanda tangan disembunyikan untuk melindungi data pribadi peserta. Data lengkap hanya untuk admin, notulis, penyetuju, dan auditor.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-slate-600">
          <b className="text-[17px] font-bold text-slate-900">{list.length} hadir</b>{nManual > 0 && <span className="ml-2">{nManual} diisi manual</span>}{live && <span className="ml-3 inline-flex items-center gap-1.5 text-[13px]"><span aria-hidden className="h-2 w-2 g-denyut rounded-full bg-[#1e8a5a]" />Diperbarui otomatis</span>}
        </div>
        {bolehTambah && <Button variant="secondary" onClick={() => setForm((x) => !x)}>{form ? "Batal" : "Tambah peserta"}</Button>}
      </div>
      {form && (
        <form onSubmit={tambah} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          <select name="kategori" aria-label="Kategori" className="field-input" defaultValue="internal"><option value="internal">Internal</option><option value="mitra">Mitra</option><option value="tamu">Tamu</option></select>
          <input name="idNomor" className="field-input" aria-label="NIP / NIM / ID" placeholder="NIP / NIM / ID" />
          <input name="nama" className="field-input sm:col-span-2" aria-label="Nama lengkap" placeholder="Nama lengkap" required />
          <input name="jabatan" className="field-input" aria-label="Jabatan" placeholder="Jabatan" />
          <input name="unit" className="field-input" aria-label="Unit / instansi" placeholder="Unit / instansi" />
          <input name="email" type="email" className="field-input sm:col-span-2" aria-label="Email (opsional)" placeholder="Email (opsional)" />
          <p className="text-xs text-slate-500 sm:col-span-2">Entri ini diberi tanda &quot;diisi manual&quot; di daftar hadir.</p>
          <Button type="submit" disabled={busy} className="sm:col-span-2">Simpan peserta</Button>
        </form>
      )}

      <ul className="divide-y divide-slate-200">
        {list.map((h) => (
          <li key={h.id} className="py-3 first:pt-0">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
              <Avatar nama={h.nama} />
              <div className="min-w-0 flex-1 text-[13px] text-slate-500">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><b className="break-words text-sm font-semibold text-slate-900">{h.nama}</b>{h.kategori !== "internal" && <Badge>{h.kategori === "mitra" ? "Mitra" : "Tamu"}</Badge>}{h.sumber === "manual" && <Badge tone="amber">Diisi manual</Badge>}{h.perangkatSama && <Badge tone="red">Perangkat sama</Badge>}</div>
                <span className="[overflow-wrap:anywhere]">{[h.idNomor, h.jabatan, h.unit].filter(Boolean).join(" · ") || "Tanpa jabatan dan unit"}</span>
              </div>
              {h.ttd && (pribadi ? <img src={`/api/file/ttd/${h.id}`} alt={`Tanda tangan ${h.nama}`} className="hidden h-9 w-20 object-contain sm:block" /> : <Badge tone="green">TTD</Badge>)}
              <span className="text-sm tabular-nums text-slate-700">{jam(h.checkInAt)}</span>
              {admin && bolehTambah && aksi?.id !== h.id && (
                <div className="flex w-full justify-end gap-1 sm:w-auto">
                  <Button variant="ghost" className="px-3" aria-label={`Koreksi ${h.nama}`} onClick={() => setAksi({ id: h.id, mode: "koreksi" })}>Koreksi</Button>
                  <button type="button" className="grid h-11 w-11 place-items-center rounded-md text-red-700 hover:bg-red-50" aria-label={`Hapus ${h.nama}`} title="Hapus" onClick={() => setAksi({ id: h.id, mode: "hapus" })}><Ikon nama="hapus" size={19} /></button>
                </div>
              )}
            </div>
            {formAksi(h)}
          </li>
        ))}
      </ul>
      {!list.length && <p className="rounded-xl bg-slate-50 px-5 py-8 text-center text-sm"><b className="block text-base text-slate-900">Belum ada yang hadir</b>Tampilkan QR agar peserta bisa mengisi presensi.</p>}
      {undangan.filter((x) => x.trim()).length > 0 && (
        <div className="rounded-xl bg-slate-50 p-4 text-sm">
          <b>Undangan yang belum hadir ({tidakHadir.length})</b>
          <p className="mt-1 text-slate-600">{tidakHadir.length ? tidakHadir.join(", ") : "Semua undangan sudah hadir."}</p>
        </div>
      )}
    </div>
  );
}
