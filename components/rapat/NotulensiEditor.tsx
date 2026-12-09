"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, cx } from "@/components/ui";
import { KLASIFIKASI, STATUS_POIN } from "@/lib/klasifikasi";
import { api } from "@/lib/api-client";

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
  const hapus = (i: number) => ubah({ poin: poin.filter((_, j) => j !== i) });
  const geser = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= poin.length) return;
    const n = [...poin];
    [n[i], n[j]] = [n[j], n[i]];
    ubah({ poin: n });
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
          <label className="hidden items-center gap-2 text-xs text-slate-600 xl:flex">
            <input type="checkbox" checked={ringkas} onChange={(e) => setRingkas(e.target.checked)} /> Mode ringkas (saat rapat)
          </label>
        )}
      </div>

      {/* Desktop: tabel 9 kolom */}
      <div className="scroll-x hidden rounded-lg border border-slate-200 xl:block">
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
                      <button className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={() => geser(i, -1)} aria-label="Naik">↑</button>
                      <button className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={() => geser(i, 1)} aria-label="Turun">↓</button>
                      <button className="rounded p-1 text-red-600 hover:bg-red-50" onClick={() => hapus(i)} aria-label="Hapus poin">✕</button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {!poin.length && <tr><td colSpan={10} className="p-6 text-center text-slate-500">Belum ada poin pembahasan.</td></tr>}
          </tbody>
        </table>
      </div>

      {/* HP, tablet & laptop kecil: kartu per poin */}
      <div className="space-y-3 xl:hidden">
        {poin.map((p, i) => (
          <div key={p.key} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold">Poin {i + 1}{p.asalPoinId && <span className="ml-2 text-xs font-normal text-blue-600">lanjutan RTM sebelumnya</span>}</span>
              {editable && (
                <div className="flex gap-1">
                  <button className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" onClick={() => geser(i, -1)} aria-label="Naik">↑</button>
                  <button className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" onClick={() => geser(i, 1)} aria-label="Turun">↓</button>
                  <button className="rounded-lg px-2 py-1 text-red-600 hover:bg-red-50" onClick={() => hapus(i)} aria-label="Hapus">✕</button>
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="sm:col-span-2"><span className="text-xs text-slate-600">Topik</span><input className="field-input" value={p.topik} onChange={(e) => setP(i, { topik: e.target.value })} disabled={!editable} /></label>
              <label className="sm:col-span-2"><span className="text-xs text-slate-600">Pembahasan / permasalahan</span><textarea rows={3} className="field-input" value={p.pembahasan} onChange={(e) => setP(i, { pembahasan: e.target.value })} disabled={!editable} /></label>
              <label><span className="text-xs text-slate-600">Klasifikasi RTM</span>
                <select className="field-input" value={p.klasifikasiNo ?? ""} onChange={(e) => setP(i, { klasifikasiNo: e.target.value ? Number(e.target.value) : null })} disabled={!editable}>
                  <option value="">Pilih</option>
                  {opsiKlas.map((k) => <option key={k.no} value={k.no}>{k.no}. {k.pendek}</option>)}
                </select>
              </label>
              <div><span className="text-xs text-slate-600">PIC</span>{picSelect(p, i)}</div>
              <label className="sm:col-span-2"><span className="text-xs text-slate-600">Rencana tindakan / perbaikan</span><textarea rows={2} className="field-input" value={p.rencanaTindakan} onChange={(e) => setP(i, { rencanaTindakan: e.target.value })} disabled={!editable} /></label>
              <label className="sm:col-span-2"><span className="text-xs text-slate-600">Luaran / outcomes</span><input className="field-input" value={p.luaran} onChange={(e) => setP(i, { luaran: e.target.value })} disabled={!editable} /></label>
              <label><span className="text-xs text-slate-600">Target</span><input type="date" className="field-input" value={p.target ?? ""} onChange={(e) => setP(i, { target: e.target.value || null })} disabled={!editable} /></label>
              <label><span className="text-xs text-slate-600">Status</span>
                <select className="field-input" value={p.status} onChange={(e) => setP(i, { status: e.target.value as PoinC["status"] })} disabled={!editable}>
                  {STATUS_POIN.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
            </div>
          </div>
        ))}
        {!poin.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Belum ada poin pembahasan.</p>}
      </div>

      {editable && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="secondary" onClick={() => ubah({ poin: [...poin, kosong()] })}>+ Tambah poin</Button>
          {materi.includes(1) && <Button variant="ghost" onClick={tarik}>Tarik poin belum selesai dari RTM sebelumnya</Button>}
        </div>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Ringkasan / keputusan rapat</span>
        <textarea rows={4} className="field-input" value={ringkasan} onChange={(e) => ubah({ ringkasan: e.target.value })} disabled={!editable} />
      </label>
    </div>
  );
}
