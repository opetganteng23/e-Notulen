"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, cx } from "@/components/ui";
import { KLASIFIKASI, STATUS_POIN } from "@/lib/klasifikasi";
import { api } from "@/lib/api-client";
import { Ikon } from "@/components/icons";

export type PoinC = {
  _id?: string;
  key: string;
  topik: string;
  pembahasan: string;
  klasifikasiNo: number | null;
  rencanaTindakan: string;
  luaran: string;
  pic: { userId: string | null; nama: string; email: string; kehadiranId: string | null };
  target: string | null; // yyyy-mm-dd (WIB)
  status: (typeof STATUS_POIN)[number];
  asalPoinId?: string | null;
};
type Opt = { id: string; nama: string };

const kosong = (): PoinC => ({ key: Math.random().toString(36).slice(2), topik: "", pembahasan: "", klasifikasiNo: null, rencanaTindakan: "", luaran: "", pic: { userId: null, nama: "", email: "", kehadiranId: null }, target: null, status: "Open" });

function picValue(p: PoinC["pic"]) {
  if (p.userId) return `u:${p.userId}`;
  if (p.kehadiranId) return `h:${p.kehadiranId}`;
  if (p.nama) return "x";
  return "";
}
const jam = (d: Date) => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export function NotulensiEditor(props: {
  rapatId: string;
  poin: PoinC[];
  ringkasan: string;
  materi: number[];
  users: Opt[];
  hadir: (Opt & { adaEmail?: boolean })[];
  editable: boolean;
  updatedAt: string | null;
}) {
  const { rapatId, materi, users, hadir, editable } = props;
  const [poin, setPoin] = useState<PoinC[]>(props.poin);
  const [ringkasan, setRingkasan] = useState(props.ringkasan);
  const [state, setState] = useState<"idle" | "dirty" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(props.updatedAt ? new Date(props.updatedAt) : null);
  const [err, setErr] = useState("");
  const [ringkas, setRingkas] = useState(false);
  const [cur, setCur] = useState(0);
  const [lokal, setLokal] = useState<{ poin: PoinC[]; ringkasan: string; at: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ poin, ringkasan });
  useEffect(() => {
    latest.current = { poin, ringkasan };
  }, [poin, ringkasan]);
  const simpanRef = useRef<() => void>(() => {});
  const LS = `enot-draft-${rapatId}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS);
      if (raw) {
        const d = JSON.parse(raw);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (!props.updatedAt || new Date(d.at) > new Date(props.updatedAt)) setLokal(d);
        else localStorage.removeItem(LS);
      }
    } catch {
      /* abaikan */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const simpan = useCallback(async () => {
    const { poin: p, ringkasan: r } = latest.current;
    setState("saving");
    try {
      const body = {
        ringkasan: r,
        poin: p.map((x) => ({ ...x, key: undefined, target: x.target ? `${x.target}T00:00:00+07:00` : null })),
      };
      const res = await api<{ savedAt: string; ids: string[] }>(`/api/rapat/${rapatId}/notulensi`, { method: "PUT", json: body });
      setPoin((cur) => cur.map((x, i) => ({ ...x, _id: res.ids[i] ?? x._id })));
      setSavedAt(new Date(res.savedAt));
      setState("saved");
      setErr("");
      localStorage.removeItem(LS);
    } catch (e) {
      setState("error");
      setErr((e as Error).message);
      timer.current = setTimeout(() => simpanRef.current(), 10_000); // coba lagi
    }
  }, [rapatId, LS]);
  useEffect(() => {
    simpanRef.current = simpan;
  }, [simpan]);

  function ubah(next: { poin?: PoinC[]; ringkasan?: string }) {
    if (next.poin) setPoin(next.poin);
    if (next.ringkasan !== undefined) setRingkasan(next.ringkasan);
    latest.current = { poin: next.poin ?? latest.current.poin, ringkasan: next.ringkasan ?? latest.current.ringkasan };
    setState("dirty");
    try {
      localStorage.setItem(LS, JSON.stringify({ poin: next.poin ?? poin, ringkasan: next.ringkasan ?? ringkasan, at: new Date().toISOString() }));
    } catch {
      /* penuh */
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(simpan, 2000);
  }
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (state === "dirty" || state === "saving") e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [state]);

  const setP = (i: number, patch: Partial<PoinC>) => ubah({ poin: poin.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const hapus = (i: number) => {
    ubah({ poin: poin.filter((_, j) => j !== i) });
    setCur((c) => Math.max(0, Math.min(c, poin.length - 2)));
  };
  const tambah = () => {
    ubah({ poin: [...poin, kosong()] });
    setCur(poin.length);
  };
  const geser = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= poin.length) return;
    const n = [...poin];
    [n[i], n[j]] = [n[j], n[i]];
    ubah({ poin: n });
    setCur(j);
  };
  async function tarik() {
    try {
      const res = await api<{ poin: PoinC[]; sumber: string | null }>(`/api/rapat/${rapatId}/poin-sebelumnya`);
      const sudah = new Set(poin.map((p) => p.asalPoinId).filter(Boolean));
      const baru = res.poin.filter((p) => !sudah.has(p.asalPoinId)).map((p) => ({ ...p, key: Math.random().toString(36).slice(2) }));
      if (!baru.length) return setErr(res.sumber ? "Tidak ada poin baru yang belum selesai dari RTM sebelumnya." : "Belum ada RTM sebelumnya yang final.");
      ubah({ poin: [...poin, ...baru] });
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  function picChange(i: number, v: string) {
    if (v.startsWith("u:")) setP(i, { pic: { userId: v.slice(2), nama: users.find((u) => u.id === v.slice(2))?.nama ?? "", email: "", kehadiranId: null } });
    else if (v.startsWith("h:")) setP(i, { pic: { userId: null, nama: hadir.find((u) => u.id === v.slice(2))?.nama ?? "", email: "", kehadiranId: v.slice(2) } });
    else if (v === "x") setP(i, { pic: { userId: null, nama: poin[i].pic.nama || " ", email: "", kehadiranId: null } });
    else setP(i, { pic: { userId: null, nama: "", email: "", kehadiranId: null } });
  }
  const opsiKlas = KLASIFIKASI.filter((k) => materi.includes(k.no));
  const ta = ringkas ? 1 : 3;

  const picSelect = (p: PoinC, i: number) => (
    <div className="space-y-1">
      <select className="field-input" value={picValue(p.pic)} onChange={(e) => picChange(i, e.target.value)} disabled={!editable}>
        <option value="">Pilih PIC</option>
        <optgroup label="Pengguna">{users.map((u) => <option key={u.id} value={`u:${u.id}`}>{u.nama}</option>)}</optgroup>
        {hadir.length > 0 && <optgroup label="Peserta hadir">{hadir.map((u) => <option key={u.id} value={`h:${u.id}`}>{u.nama}</option>)}</optgroup>}
        <option value="x">Lainnya (ketik nama)…</option>
      </select>
      {p.pic.kehadiranId && (
        <>
          <input className="field-input" placeholder={hadir.find((h) => h.id === p.pic.kehadiranId)?.adaEmail ? "Email PIC (kosongkan: pakai email daftar hadir)" : "Email PIC untuk pengingat (opsional)"} type="email" value={p.pic.email} onChange={(e) => setP(i, { pic: { ...p.pic, email: e.target.value } })} disabled={!editable} />
          <p className="text-[11px] text-slate-500">{hadir.find((h) => h.id === p.pic.kehadiranId)?.adaEmail ? "Pengingat tindak lanjut dikirim ke email yang diisi peserta saat presensi." : "Peserta ini tidak mengisi email saat presensi; isi email agar pengingat terkirim."}</p>
        </>
      )}
      {picValue(p.pic) === "x" && (
        <>
          <input className="field-input" placeholder="Nama PIC" value={p.pic.nama.trim() ? p.pic.nama : ""} onChange={(e) => setP(i, { pic: { ...p.pic, nama: e.target.value || " " } })} disabled={!editable} />
          <input className="field-input" placeholder="Email PIC (opsional)" type="email" value={p.pic.email} onChange={(e) => setP(i, { pic: { ...p.pic, email: e.target.value } })} disabled={!editable} />
        </>
      )}
    </div>
  );

  const statusTeks = { idle: savedAt ? `Tersimpan · ${jam(savedAt)}` : "Belum ada perubahan", dirty: "Belum tersimpan…", saving: "Menyimpan…", saved: `Tersimpan otomatis · ${savedAt ? jam(savedAt) : ""}`, error: "Gagal menyimpan, tersimpan di perangkat. Mencoba lagi…" }[state];

  return (
    <div className="space-y-4">
      {lokal && editable && (
        <Alert tone="warn">
          Ada draft di perangkat ini yang belum tersimpan ke server ({new Date(lokal.at).toLocaleString("id-ID")}).
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" onClick={() => { ubah({ poin: lokal.poin, ringkasan: lokal.ringkasan }); setLokal(null); }}>Pulihkan draft</Button>
            <Button variant="ghost" onClick={() => { localStorage.removeItem(LS); setLokal(null); }}>Abaikan</Button>
          </div>
        </Alert>
      )}
      {err && <Alert tone="error">{err}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={cx("text-xs", state === "error" ? "text-red-600" : "text-slate-500")} aria-live="polite">{editable ? statusTeks : "Notulensi terkunci (read-only)"}</span>
        {editable && (
          <label className="hidden items-center gap-2 text-xs text-slate-600 2xl:flex">
            <input type="checkbox" checked={ringkas} onChange={(e) => setRingkas(e.target.checked)} /> Mode ringkas (saat rapat)
          </label>
        )}
      </div>

      {/* Desktop: tabel 9 kolom */}
      <div className="scroll-x hidden rounded-md border border-slate-200 2xl:block">
        <table className="w-full min-w-[1080px] table-fixed text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-600">
            <tr>
              <th className="w-10 p-2">No</th><th className="w-[12%] p-2">Topik</th><th className="w-[20%] p-2">Pembahasan / Permasalahan</th><th className="w-36 p-2">Klasifikasi RTM</th><th className="w-[16%] p-2">Rencana tindakan</th><th className="w-[12%] p-2">Luaran</th><th className="w-44 p-2">PIC</th><th className="w-36 p-2">Target</th><th className="w-32 p-2">Status</th>{editable && <th className="w-10 p-2" />}
            </tr>
          </thead>
          <tbody>
            {poin.map((p, i) => (
              <tr key={p.key} className="border-t border-slate-100 align-top">
                <td className="p-2 text-slate-500">{i + 1}{p.asalPoinId && <div title="Ditarik dari RTM sebelumnya" className="text-[10px] text-blue-600">lanjutan</div>}</td>
                <td className="p-2"><textarea rows={ta} className="field-input" value={p.topik} onChange={(e) => setP(i, { topik: e.target.value })} disabled={!editable} /></td>
                <td className="p-2"><textarea rows={ta} className="field-input" value={p.pembahasan} onChange={(e) => setP(i, { pembahasan: e.target.value })} disabled={!editable} /></td>
                <td className="p-2">
                  <select className="field-input" value={p.klasifikasiNo ?? ""} onChange={(e) => setP(i, { klasifikasiNo: e.target.value ? Number(e.target.value) : null })} disabled={!editable}>
                    <option value="">Pilih</option>
                    {opsiKlas.map((k) => <option key={k.no} value={k.no}>{k.no}. {k.pendek}</option>)}
                  </select>
                </td>
                <td className="p-2"><textarea rows={ta} className="field-input" value={p.rencanaTindakan} onChange={(e) => setP(i, { rencanaTindakan: e.target.value })} disabled={!editable} /></td>
                <td className="p-2"><textarea rows={ta} className="field-input" value={p.luaran} onChange={(e) => setP(i, { luaran: e.target.value })} disabled={!editable} /></td>
                <td className="p-2">{picSelect(p, i)}</td>
                <td className="p-2"><input type="date" className="field-input" value={p.target ?? ""} onChange={(e) => setP(i, { target: e.target.value || null })} disabled={!editable} /></td>
                <td className="p-2">
                  <select className="field-input" value={p.status} onChange={(e) => setP(i, { status: e.target.value as PoinC["status"] })} disabled={!editable}>
                    {STATUS_POIN.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
                {editable && (
                  <td className="p-2">
                    <div className="flex flex-col gap-1">
                      <button className="rounded p-1.5 text-slate-500 hover:bg-slate-100" onClick={() => geser(i, -1)} aria-label="Naikkan poin"><Ikon nama="naik" size={16} /></button>
                      <button className="rounded p-1.5 text-slate-500 hover:bg-slate-100" onClick={() => geser(i, 1)} aria-label="Turunkan poin"><Ikon nama="turun" size={16} /></button>
                      <button className="rounded p-1.5 text-red-600 hover:bg-red-50" onClick={() => hapus(i)} aria-label="Hapus poin"><Ikon nama="hapus" size={16} /></button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {!poin.length && <tr><td colSpan={10} className="p-6 text-center text-slate-500">Belum ada poin pembahasan.</td></tr>}
          </tbody>
        </table>
      </div>

      {/* HP, tablet & laptop kecil: satu poin per layar */}
      <div className="2xl:hidden">
        {poin.length > 0 ? (
          (() => {
            const i = Math.min(cur, poin.length - 1);
            const p = poin[i];
            const picKurang = !p.pic.userId && !p.pic.nama.trim();
            return (
              <div className="rounded-md border border-slate-200 bg-white">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
                  <button type="button" onClick={() => setCur(i - 1)} disabled={i === 0} className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-30" aria-label="Poin sebelumnya"><Ikon nama="kembali" size={22} /></button>
                  <div className="text-center leading-tight">
                    <div className="text-sm font-semibold text-slate-900">Poin {i + 1} dari {poin.length}</div>
                    {p.asalPoinId && <div className="text-[11px] text-slate-500">Lanjutan RTM sebelumnya</div>}
                  </div>
                  <button type="button" onClick={() => setCur(i + 1)} disabled={i >= poin.length - 1} className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-30" aria-label="Poin berikutnya"><Ikon nama="lanjut" size={22} /></button>
                </div>
                <div className="space-y-3 p-3">
                  <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Topik</span><input className="field-input" value={p.topik} onChange={(e) => setP(i, { topik: e.target.value })} disabled={!editable} /></label>
                  <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Pembahasan / permasalahan</span><textarea rows={5} className="field-input" value={p.pembahasan} onChange={(e) => setP(i, { pembahasan: e.target.value })} disabled={!editable} /></label>
                  <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Rencana tindakan / perbaikan</span><textarea rows={3} className="field-input" value={p.rencanaTindakan} onChange={(e) => setP(i, { rencanaTindakan: e.target.value })} disabled={!editable} /></label>
                  <details className="group rounded-md border border-slate-200">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-medium text-slate-700">
                      <span>Detail tambahan{picKurang && <span className="ml-2 text-xs font-semibold text-amber-700">PIC belum diisi</span>}</span>
                      <Ikon nama="buka" size={18} className="transition group-open:rotate-180" />
                    </summary>
                    <div className="grid gap-3 border-t border-slate-200 p-3 sm:grid-cols-2">
                      <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Klasifikasi RTM</span>
                        <select className="field-input" value={p.klasifikasiNo ?? ""} onChange={(e) => setP(i, { klasifikasiNo: e.target.value ? Number(e.target.value) : null })} disabled={!editable}>
                          <option value="">Pilih</option>
                          {opsiKlas.map((k) => <option key={k.no} value={k.no}>{k.no}. {k.pendek}</option>)}
                        </select>
                      </label>
                      <div><span className="mb-1 block text-xs font-medium text-slate-600">PIC</span>{picSelect(p, i)}</div>
                      <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-medium text-slate-600">Luaran / outcomes</span><input className="field-input" value={p.luaran} onChange={(e) => setP(i, { luaran: e.target.value })} disabled={!editable} /></label>
                      <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Target</span><input type="date" className="field-input" value={p.target ?? ""} onChange={(e) => setP(i, { target: e.target.value || null })} disabled={!editable} /></label>
                      <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Status</span>
                        <select className="field-input" value={p.status} onChange={(e) => setP(i, { status: e.target.value as PoinC["status"] })} disabled={!editable}>
                          {STATUS_POIN.map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </label>
                    </div>
                  </details>
                  {editable && (
                    <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
                      <div className="flex gap-1">
                        <button type="button" className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-slate-300 text-slate-600 disabled:opacity-30" onClick={() => geser(i, -1)} disabled={i === 0} aria-label="Naikkan poin"><Ikon nama="naik" size={18} /></button>
                        <button type="button" className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-slate-300 text-slate-600 disabled:opacity-30" onClick={() => geser(i, 1)} disabled={i >= poin.length - 1} aria-label="Turunkan poin"><Ikon nama="turun" size={18} /></button>
                      </div>
                      <button type="button" className="flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-red-700 hover:bg-red-50" onClick={() => hapus(i)}><Ikon nama="hapus" size={18} />Hapus poin ini</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()
        ) : (
          <p className="rounded-md border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Belum ada poin pembahasan.</p>
        )}
      </div>

      {editable && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="secondary" className="hidden 2xl:inline-flex" onClick={tambah}><Ikon nama="tambah" size={18} />Tambah poin</Button>
          {materi.includes(1) && <Button variant="ghost" onClick={tarik}>Tarik poin belum selesai dari RTM sebelumnya</Button>}
        </div>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Ringkasan / keputusan rapat</span>
        <textarea rows={4} className="field-input" value={ringkasan} onChange={(e) => ubah({ ringkasan: e.target.value })} disabled={!editable} />
      </label>
      {editable && (
        <div className="sticky bottom-14 z-20 -mx-3 flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-3 py-2 sm:-mx-4 sm:px-4 lg:bottom-0 2xl:hidden">
          <span className={cx("min-w-0 truncate text-xs", state === "error" ? "text-red-700" : "text-slate-600")} aria-live="polite">{statusTeks}</span>
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" onClick={tambah} aria-label="Tambah poin"><Ikon nama="tambah" size={18} />Poin</Button>
            <Button onClick={() => { if (timer.current) clearTimeout(timer.current); simpan(); }} disabled={state === "saving" || state === "idle" || state === "saved"}><Ikon nama="simpan" size={18} />Simpan</Button>
          </div>
        </div>
      )}
    </div>
  );
}
