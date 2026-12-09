"use client";
import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, cx } from "@/components/ui";
import { api } from "@/lib/api-client";

type H = { id: string; nama: string; idNomor: string; jabatan: string; unit: string; email: string; kategori: string; checkInAt: string; sumber: string; perangkatSama: boolean; ttd: boolean };
const jam = (s: string) => new Date(s).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export function HadirPanel({ rapatId, bolehTambah, admin, live, undangan }: { rapatId: string; bolehTambah: boolean; admin: boolean; live: boolean; undangan: string[] }) {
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
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [rapatId]);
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
  const nQr = list.filter((h) => h.sumber === "qr").length;
  const namaHadir = new Set(list.map((h) => h.nama.trim().toLowerCase()));
  const tidakHadir = undangan.filter((u) => u.trim() && !namaHadir.has(u.trim().toLowerCase()));

  const formAksi = (h: H) =>
    aksi?.id === h.id && (
      <form onSubmit={kirimAksi} className="mt-2 space-y-2 rounded-md bg-slate-50 p-2">
        {aksi.mode === "koreksi" && (
          <div className="grid gap-2 sm:grid-cols-2">
            <input name="nama" defaultValue={h.nama} className="field-input" placeholder="Nama" required />
            <input name="idNomor" defaultValue={h.idNomor} className="field-input" placeholder="NIP/ID" />
            <input name="jabatan" defaultValue={h.jabatan} className="field-input" placeholder="Jabatan" />
            <input name="unit" defaultValue={h.unit} className="field-input" placeholder="Unit" />
          </div>
        )}
        <input name="alasan" className="field-input" placeholder={`Alasan ${aksi.mode} (wajib, tercatat di log)`} required minLength={3} />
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
          <b className="text-slate-900">{list.length}</b> hadir ({nQr} via QR, {list.length - nQr} manual){live && <span className="ml-2 inline-flex items-center gap-1 text-xs text-emerald-700"><span className="h-2 w-2 animate-pulse rounded-md bg-emerald-500" />live</span>}
        </div>
        {bolehTambah && <Button variant="secondary" onClick={() => setForm((x) => !x)}>{form ? "Tutup form" : "Tambah peserta manual"}</Button>}
      </div>
      {form && (
        <form onSubmit={tambah} className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
          <select name="kategori" className="field-input" defaultValue="internal"><option value="internal">Internal</option><option value="mitra">Mitra</option><option value="tamu">Tamu</option></select>
          <input name="idNomor" className="field-input" placeholder="NIP / NIM / ID" />
          <input name="nama" className="field-input sm:col-span-2" placeholder="Nama lengkap" required />
          <input name="jabatan" className="field-input" placeholder="Jabatan" />
          <input name="unit" className="field-input" placeholder="Unit / instansi" />
          <input name="email" type="email" className="field-input sm:col-span-2" placeholder="Email (opsional)" />
          <p className="text-xs text-slate-500 sm:col-span-2">Entri ini diberi tanda &quot;input manual&quot; di daftar hadir.</p>
          <Button type="submit" disabled={busy} className="sm:col-span-2">Simpan peserta</Button>
        </form>
      )}

      <ul className="space-y-2 md:hidden">
        {list.map((h, i) => (
          <li key={h.id} className="rounded-md border border-slate-200 bg-white p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="font-medium">{i + 1}. {h.nama}</div><div className="truncate text-xs text-slate-500">{h.idNomor || "-"} · {h.jabatan}{h.unit && ` / ${h.unit}`}</div></div>
              <div className="text-right text-xs text-slate-600">{jam(h.checkInAt)}</div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone={h.sumber === "manual" ? "amber" : "blue"}>{h.sumber === "manual" ? "Manual" : "QR"}</Badge>
              <Badge>{h.kategori}</Badge>
              {h.perangkatSama && <Badge tone="red">perangkat sama</Badge>}
              {h.ttd && <Badge tone="green">TTD</Badge>}
            </div>
            {admin && bolehTambah && !aksi && (
              <div className="mt-2 flex gap-2 text-sm"><button className="min-h-11 rounded-md border border-slate-300 px-4 text-brand" onClick={() => setAksi({ id: h.id, mode: "koreksi" })}>Koreksi</button><button className="min-h-11 rounded-md border border-red-300 px-4 text-red-700" onClick={() => setAksi({ id: h.id, mode: "hapus" })}>Hapus</button></div>
            )}
            {formAksi(h)}
          </li>
        ))}
      </ul>
      <div className="scroll-x hidden md:block">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left text-xs uppercase text-slate-500"><th className="py-2 pr-2">No</th><th className="py-2 pr-2">Nama</th><th className="py-2 pr-2">NIP/ID</th><th className="py-2 pr-2">Jabatan / Unit</th><th className="py-2 pr-2">Jam</th><th className="py-2 pr-2">TTD</th><th className="py-2 pr-2">Sumber</th>{admin && bolehTambah && <th />}</tr></thead>
          <tbody>
            {list.map((h, i) => (
              <tr key={h.id} className={cx("border-b border-slate-100 align-top", h.perangkatSama && "bg-red-50/40")}>
                <td className="py-2 pr-2">{i + 1}</td>
                <td className="py-2 pr-2 font-medium">{h.nama}{h.perangkatSama && <div className="text-xs font-normal text-red-600">perangkat sama dengan entri lain</div>}{formAksi(h)}</td>
                <td className="py-2 pr-2">{h.idNomor || "-"}</td>
                <td className="py-2 pr-2">{h.jabatan}{h.unit && ` / ${h.unit}`}</td>
                <td className="py-2 pr-2">{jam(h.checkInAt)}</td>
                <td className="py-2 pr-2">{h.ttd ? <img src={`/api/file/ttd/${h.id}`} alt="TTD" className="h-6" /> : "-"}</td>
                <td className="py-2 pr-2"><Badge tone={h.sumber === "manual" ? "amber" : "blue"}>{h.sumber === "manual" ? "Manual" : "QR"}</Badge></td>
                {admin && bolehTambah && <td className="whitespace-nowrap py-2 text-right text-sm"><button className="mr-3 text-brand" onClick={() => setAksi({ id: h.id, mode: "koreksi" })}>Koreksi</button><button className="text-red-600" onClick={() => setAksi({ id: h.id, mode: "hapus" })}>Hapus</button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <p className="py-6 text-center text-sm text-slate-500">Belum ada peserta yang check-in.</p>}
      {undangan.filter((x) => x.trim()).length > 0 && (
        <div className="rounded-md border border-slate-200 p-3 text-sm">
          <b>Undangan yang belum hadir ({tidakHadir.length})</b>
          <p className="mt-1 text-slate-600">{tidakHadir.length ? tidakHadir.join(", ") : "Semua undangan sudah hadir."}</p>
        </div>
      )}
    </div>
  );
}
