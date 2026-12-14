"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Alert, Button, cx } from "@/components/ui";
import { KLASIFIKASI, STATUS_POIN } from "@/lib/klasifikasi";
import { api, ApiError } from "@/lib/api-client";
import { gabungNotulensi } from "@/lib/gabung-notulensi";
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
const jam = (d: Date) => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** Textarea yang tingginya mengikuti isi: tanpa handle resize, tanpa scroll di dalam kotak. */
function AutoTextarea({ minRows = 1, className, value, ...p }: Omit<ComponentProps<"textarea">, "rows"> & { minRows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const ukur = useCallback(() => {
    const el = ref.current;
    if (!el || !el.offsetParent) return; // tersembunyi (tata letak lain): diukur saat tampil
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, []);
  useLayoutEffect(ukur, [value, minRows, ukur]);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let lebar = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== lebar) {
        lebar = el.clientWidth;
        ukur();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ukur]);
  return <textarea ref={ref} rows={minRows} value={value} className={cx("field-input field-auto", className)} {...p} />;
}

function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500", className)}>{children}</span>;
}

type Bagian = "topik" | "pembahasan" | "rencana" | "luaran" | "klas" | "pic" | "target" | "status";
type KontrolProps = {
  bagian: Bagian;
  p: PoinC;
  i: number;
  padat: boolean;
  minRows: number;
  editable: boolean;
  opsiKlas: typeof KLASIFIKASI;
  users: Opt[];
  hadir: (Opt & { adaEmail?: boolean })[];
  onPatch: (patch: Partial<PoinC>) => void;
};

/** Satu kontrol isian poin, dipakai bersama oleh tabel (layar lebar) dan kartu (HP/tablet). */
function Kontrol({ bagian, p, i, padat, minRows, editable, opsiKlas, users, hadir, onPatch }: KontrolProps) {
  const c = padat ? "field-compact" : undefined;
  const lbl = (x: string) => `${x} poin ${i + 1}`;
  switch (bagian) {
    case "topik":
      return <AutoTextarea data-fokus={p.key} minRows={1} className={c} value={p.topik} onChange={(e) => onPatch({ topik: e.target.value })} disabled={!editable} aria-label={lbl("Topik")} />;
    case "pembahasan":
      return <AutoTextarea minRows={padat ? minRows : 3} className={c} value={p.pembahasan} onChange={(e) => onPatch({ pembahasan: e.target.value })} disabled={!editable} aria-label={lbl("Pembahasan")} />;
    case "rencana":
      return <AutoTextarea minRows={padat ? minRows : 2} className={c} value={p.rencanaTindakan} onChange={(e) => onPatch({ rencanaTindakan: e.target.value })} disabled={!editable} aria-label={lbl("Rencana tindakan")} />;
    case "luaran":
      return <AutoTextarea minRows={padat ? minRows : 1} className={c} value={p.luaran} onChange={(e) => onPatch({ luaran: e.target.value })} disabled={!editable} aria-label={lbl("Luaran")} />;
    case "klas":
      return (
        <select className={cx("field-input", c)} value={p.klasifikasiNo ?? ""} onChange={(e) => onPatch({ klasifikasiNo: e.target.value ? Number(e.target.value) : null })} disabled={!editable} aria-label={lbl("Klasifikasi RTM")} title={KLASIFIKASI.find((k) => k.no === p.klasifikasiNo)?.label}>
          <option value="">Pilih</option>
          {opsiKlas.map((k) => <option key={k.no} value={k.no}>{k.no}. {k.pendek}</option>)}
        </select>
      );
    case "target":
      return <input type="date" className={cx("field-input", c)} value={p.target ?? ""} onChange={(e) => onPatch({ target: e.target.value || null })} disabled={!editable} aria-label={lbl("Target")} />;
    case "status":
      return (
        <select className={cx("field-input", c)} value={p.status} onChange={(e) => onPatch({ status: e.target.value as PoinC["status"] })} disabled={!editable} aria-label={lbl("Status")}>
          {STATUS_POIN.map((s) => <option key={s}>{s}</option>)}
        </select>
      );
    case "pic": {
      const h = p.pic.kehadiranId ? hadir.find((x) => x.id === p.pic.kehadiranId) : undefined;
      const pilih = (v: string) => {
        if (v.startsWith("u:")) onPatch({ pic: { userId: v.slice(2), nama: users.find((u) => u.id === v.slice(2))?.nama ?? "", email: "", kehadiranId: null } });
        else if (v.startsWith("h:")) onPatch({ pic: { userId: null, nama: hadir.find((u) => u.id === v.slice(2))?.nama ?? "", email: "", kehadiranId: v.slice(2) } });
        else if (v === "x") onPatch({ pic: { userId: null, nama: p.pic.nama || " ", email: "", kehadiranId: null } });
        else onPatch({ pic: { userId: null, nama: "", email: "", kehadiranId: null } });
      };
      return (
        <div className="space-y-1.5">
          <select className={cx("field-input", c)} value={picValue(p.pic)} onChange={(e) => pilih(e.target.value)} disabled={!editable} aria-label={lbl("PIC")} title={p.pic.nama.trim() || undefined}>
            <option value="">Pilih PIC</option>
            {/* Mode baca: daftar pengguna tidak dikirim, jadi tampilkan nama PIC yang tersimpan */}
            {p.pic.userId && !users.some((u) => u.id === p.pic.userId) && <option value={`u:${p.pic.userId}`}>{p.pic.nama}</option>}
            {users.length > 0 && <optgroup label="Pengguna">{users.map((u) => <option key={u.id} value={`u:${u.id}`}>{u.nama}</option>)}</optgroup>}
            {hadir.length > 0 && <optgroup label="Peserta hadir">{hadir.map((u) => <option key={u.id} value={`h:${u.id}`}>{u.nama}</option>)}</optgroup>}
            <option value="x">Lainnya (ketik nama)</option>
          </select>
          {p.pic.kehadiranId && (
            <>
              <input className={cx("field-input", c)} placeholder={h?.adaEmail ? "Email lain (opsional)" : "Email PIC (opsional)"} type="email" value={p.pic.email} onChange={(e) => onPatch({ pic: { ...p.pic, email: e.target.value } })} disabled={!editable} aria-label={lbl("Email PIC")} />
              <p className="text-[11px] leading-snug text-slate-500">{h?.adaEmail ? "Bila kosong, pengingat dikirim ke email presensi." : "Isi email agar pengingat terkirim."}</p>
            </>
          )}
          {picValue(p.pic) === "x" && (
            <>
              <input className={cx("field-input", c)} placeholder="Nama PIC" value={p.pic.nama.trim() ? p.pic.nama : ""} onChange={(e) => onPatch({ pic: { ...p.pic, nama: e.target.value || " " } })} disabled={!editable} aria-label={lbl("Nama PIC")} />
              <input className={cx("field-input", c)} placeholder="Email (opsional)" type="email" value={p.pic.email} onChange={(e) => onPatch({ pic: { ...p.pic, email: e.target.value } })} disabled={!editable} aria-label={lbl("Email PIC")} />
            </>
          )}
        </div>
      );
    }
  }
}

/** Lebar kolom tabel (persen dari lebar kontainer), sisanya untuk kolom aksi. */
const KOLOM = [
  { k: "no", l: "No", w: "2.5%" },
  { k: "topik", l: "Topik", w: "10%" },
  { k: "pembahasan", l: "Pembahasan / permasalahan", w: "16%" },
  { k: "klas", l: "Klasifikasi RTM", w: "11%" },
  { k: "rencana", l: "Rencana tindakan", w: "13%" },
  { k: "luaran", l: "Luaran", w: "8%" },
  { k: "pic", l: "PIC", w: "11.5%" },
  { k: "target", l: "Target", w: "12.5%" },
  { k: "status", l: "Status", w: "12%" },
] as const;

export function NotulensiEditor(props: {
  rapatId: string;
  poin: PoinC[];
  ringkasan: string;
  materi: number[];
  users: Opt[];
  hadir: (Opt & { adaEmail?: boolean })[];
  editable: boolean;
  updatedAt: string | null;
  versi: number;
}) {
  const { rapatId, materi, users, hadir, editable } = props;
  const [poin, setPoin] = useState<PoinC[]>(props.poin);
  const [ringkasan, setRingkasan] = useState(props.ringkasan);
  const [state, setState] = useState<"idle" | "dirty" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(props.updatedAt ? new Date(props.updatedAt) : null);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState<{ judul: string; daftar: string[] } | null>(null);
  const [tarikMsg, setTarikMsg] = useState("");
  const [ringkas, setRingkas] = useState(false);
  const [fokus, setFokus] = useState<string | null>(null);
  const [lokal, setLokal] = useState<{ poin: PoinC[]; ringkasan: string; at: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ poin, ringkasan });
  useEffect(() => {
    latest.current = { poin, ringkasan };
  }, [poin, ringkasan]);
  const simpanRef = useRef<() => void>(() => {});
  // Isi terakhir yang diketahui sama dengan server: dasar penggabungan bila akun lain menyimpan lebih dulu (BUG-P1-010).
  const basis = useRef({ poin: props.poin, ringkasan: props.ringkasan, versi: props.versi });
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
        basisVersi: basis.current.versi,
        poin: p.map((x) => ({ ...x, key: undefined, target: x.target ? `${x.target}T00:00:00+07:00` : null })),
      };
      const res = await api<{ savedAt: string; ids: string[]; versi: number }>(`/api/rapat/${rapatId}/notulensi`, { method: "PUT", json: body });
      // id poin baru dipasang lewat key (bukan urutan), karena isi bisa berubah selama menyimpan
      const idKey = new Map(p.map((x, i) => [x.key, res.ids[i] ?? x._id]));
      const berubahLagi = latest.current.poin !== p || latest.current.ringkasan !== r;
      setPoin((cur) => cur.map((x) => ({ ...x, _id: idKey.get(x.key) ?? x._id })));
      latest.current = { ...latest.current, poin: latest.current.poin.map((x) => ({ ...x, _id: idKey.get(x.key) ?? x._id })) };
      basis.current = { poin: p.map((x) => ({ ...x, _id: idKey.get(x.key) ?? x._id })), ringkasan: r, versi: res.versi };
      setSavedAt(new Date(res.savedAt));
      setState(berubahLagi ? "dirty" : "saved");
      setErr("");
      localStorage.removeItem(LS);
    } catch (e) {
      const d = e instanceof ApiError ? (e.data as { konflik?: boolean; server?: { poin: PoinC[]; ringkasan: string; versi: number } }) : null;
      if (d?.konflik && d.server) {
        // Akun lain menyimpan lebih dulu: gabung per poin dan per kolom, lalu simpan ulang.
        const g = gabungNotulensi(basis.current, latest.current, d.server);
        basis.current = { poin: d.server.poin, ringkasan: d.server.ringkasan, versi: d.server.versi };
        latest.current = { poin: g.poin, ringkasan: g.ringkasan };
        setPoin(g.poin);
        setRingkasan(g.ringkasan);
        setInfo({
          judul: g.bentrok.length ? "Rapat ini juga sedang diedit akun lain. Perubahan digabung, tetapi periksa bagian berikut:" : "Perubahan dari akun lain sudah digabung dengan isian Anda.",
          daftar: g.bentrok,
        });
        setState("dirty");
        timer.current = setTimeout(() => simpanRef.current(), 300);
        return;
      }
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

  // Poin baru: fokus ke kolom topik pada tata letak yang sedang tampil (tabel atau kartu).
  useEffect(() => {
    if (!fokus) return;
    const el = Array.from(document.querySelectorAll<HTMLTextAreaElement>(`[data-fokus="${fokus}"]`)).find((x) => x.offsetParent);
    if (el) {
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFokus(null);
  }, [fokus]);

  const setP = (i: number, patch: Partial<PoinC>) => ubah({ poin: poin.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const hapus = (i: number) => {
    const p = poin[i];
    const isi = p.topik.trim() || p.pembahasan.trim() || p.rencanaTindakan.trim();
    if (isi && !window.confirm(`Hapus poin ${i + 1}${p.topik.trim() ? ` (${p.topik.trim().slice(0, 60)})` : ""}?`)) return;
    ubah({ poin: poin.filter((_, j) => j !== i) });
  };
  const tambah = () => {
    const b = kosong();
    ubah({ poin: [...poin, b] });
    setFokus(b.key);
  };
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
      if (!baru.length) return setTarikMsg(res.sumber ? `Tidak ada poin baru yang belum selesai dari ${res.sumber}.` : "Belum ada RTM sebelumnya yang final (Closed) di unit ini.");
      ubah({ poin: [...poin, ...baru] });
      setTarikMsg(`${baru.length} poin belum selesai ditarik dari ${res.sumber ?? "RTM sebelumnya"} dan ditandai Lanjutan.`);
    } catch (e) {
      setTarikMsg((e as Error).message);
    }
  }
  const opsiKlas = KLASIFIKASI.filter((k) => materi.includes(k.no));
  const minRows = ringkas ? 1 : 2;

  const statusTeks = { idle: savedAt ? `Tersimpan ${jam(savedAt)}` : "Belum ada perubahan", dirty: "Belum tersimpan", saving: "Menyimpan...", saved: `Tersimpan ${savedAt ? jam(savedAt) : ""}`, error: "Gagal menyimpan. Draft aman di perangkat, mencoba lagi." }[state];
  const tersimpan = state === "saved" || (state === "idle" && !!savedAt);
  const lanjutan = <span title="Ditarik dari RTM sebelumnya" className="inline-block rounded-sm bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand">Lanjutan</span>;
  const kosongTeks = <p className="rounded-md border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Belum ada poin pembahasan.{editable && " Tekan Tambah poin untuk mulai mencatat."}</p>;

  return (
    <div className="@container space-y-4">
      {lokal && editable && (
        <Alert tone="warn">
          Ada draft di perangkat ini yang belum tersimpan ke server ({new Date(lokal.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB).
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" onClick={() => { ubah({ poin: lokal.poin, ringkasan: lokal.ringkasan }); setLokal(null); }}>Pulihkan draft</Button>
            <Button variant="ghost" onClick={() => { localStorage.removeItem(LS); setLokal(null); }}>Abaikan</Button>
          </div>
        </Alert>
      )}
      {err && <Alert tone="error">{err}</Alert>}
      {info && (
        <Alert tone="warn">
          <div className="flex items-start justify-between gap-3">
            <div>
              <b>{info.judul}</b>
              {info.daftar.length > 0 && <ul className="mt-1 list-disc pl-5">{info.daftar.map((x) => <li key={x}>{x}</li>)}</ul>}
            </div>
            <button type="button" className="shrink-0 text-sm font-medium underline" onClick={() => setInfo(null)}>Tutup</button>
          </div>
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!editable ? <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><Ikon nama="kunci" size={14} />Notulensi terkunci (hanya baca)</span> : <span className="hidden text-xs text-slate-500 sm:inline">Perubahan tersimpan otomatis 2 detik setelah berhenti mengetik.</span>}
        {editable && (
          <label className="hidden cursor-pointer items-center gap-2 text-xs text-slate-600 @min-[52rem]:flex">
            <input type="checkbox" checked={ringkas} onChange={(e) => setRingkas(e.target.checked)} /> Mode ringkas (saat rapat)
          </label>
        )}
      </div>

      {/* Layar lebar: tabel dengan kolom proporsional, tanpa scroll horizontal */}
      <div className="hidden overflow-clip rounded-md border border-slate-200 @min-[52rem]:block">
        {poin.length > 0 ? (
          <table className="w-full table-fixed border-collapse text-sm">
            <colgroup>
              {KOLOM.map((k) => <col key={k.k} style={{ width: k.w }} />)}
              {editable && <col />}
            </colgroup>
            <thead>
              <tr>
                {KOLOM.map((k) => (
                  <th key={k.k} scope="col" className="sticky top-0 z-10 bg-slate-100 px-2 py-2.5 text-left align-bottom text-[11px] font-semibold uppercase leading-tight tracking-wide text-slate-600 shadow-[inset_0_-1px_0_var(--color-slate-300)]">{k.l}</th>
                ))}
                {editable && <th scope="col" className="sticky top-0 z-10 bg-slate-100 shadow-[inset_0_-1px_0_var(--color-slate-300)]"><span className="sr-only">Aksi</span></th>}
              </tr>
            </thead>
            <tbody>
              {poin.map((p, i) => {
                const k = { p, i, padat: true, minRows, editable, opsiKlas, users, hadir, onPatch: (patch: Partial<PoinC>) => setP(i, patch) };
                return (
                  <tr key={p.key} className="group border-b border-slate-200 align-top last:border-b-0 even:bg-slate-50/70 hover:bg-brand-soft/60">
                    <td className="px-0.5 py-2 text-center">
                      <div className="flex min-h-10 items-center justify-center text-sm font-semibold text-slate-700">{i + 1}</div>
                    </td>
                    <td className="px-1 py-2">{p.asalPoinId && <div className="mb-1">{lanjutan}</div>}<Kontrol bagian="topik" {...k} /></td>
                    <td className="px-1 py-2"><Kontrol bagian="pembahasan" {...k} /></td>
                    <td className="px-1 py-2"><Kontrol bagian="klas" {...k} /></td>
                    <td className="px-1 py-2"><Kontrol bagian="rencana" {...k} /></td>
                    <td className="px-1 py-2"><Kontrol bagian="luaran" {...k} /></td>
                    <td className="px-1 py-2"><Kontrol bagian="pic" {...k} /></td>
                    <td className="px-1 py-2"><Kontrol bagian="target" {...k} /></td>
                    <td className="px-1 py-2"><Kontrol bagian="status" {...k} /></td>
                    {editable && (
                      <td className="px-0.5 py-2">
                        <div className="flex flex-col items-center">
                          <button type="button" className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-25" onClick={() => geser(i, -1)} disabled={i === 0} aria-label={`Naikkan poin ${i + 1}`} title="Naikkan"><Ikon nama="naik" size={16} /></button>
                          <button type="button" className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-25" onClick={() => geser(i, 1)} disabled={i >= poin.length - 1} aria-label={`Turunkan poin ${i + 1}`} title="Turunkan"><Ikon nama="turun" size={16} /></button>
                          <button type="button" className="rounded p-1 text-red-600 hover:bg-red-50" onClick={() => hapus(i)} aria-label={`Hapus poin ${i + 1}`} title="Hapus poin"><Ikon nama="hapus" size={16} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="p-4">{kosongTeks}</div>
        )}
      </div>

      {/* HP, tablet, laptop kecil: satu kartu per poin */}
      <div className="space-y-3 @min-[52rem]:hidden">
        {poin.length > 0
          ? poin.map((p, i) => {
              const k = { p, i, padat: false, minRows, editable, opsiKlas, users, hadir, onPatch: (patch: Partial<PoinC>) => setP(i, patch) };
              const picKurang = !p.pic.userId && !p.pic.nama.trim();
              return (
                <article key={p.key} className="rounded-md border border-slate-200 bg-white" aria-label={`Poin ${i + 1}`}>
                  <header className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 py-1 pl-3 pr-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">Poin {i + 1}</span>
                      {p.asalPoinId && lanjutan}
                      {editable && picKurang && <span className="text-xs font-medium text-amber-700">PIC belum diisi</span>}
                    </div>
                    {editable && (
                      <div className="flex shrink-0 items-center">
                        <button type="button" className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-25" onClick={() => geser(i, -1)} disabled={i === 0} aria-label={`Naikkan poin ${i + 1}`}><Ikon nama="naik" size={20} /></button>
                        <button type="button" className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-25" onClick={() => geser(i, 1)} disabled={i >= poin.length - 1} aria-label={`Turunkan poin ${i + 1}`}><Ikon nama="turun" size={20} /></button>
                        <button type="button" className="flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-red-700 hover:bg-red-50" onClick={() => hapus(i)} aria-label={`Hapus poin ${i + 1}`}><Ikon nama="hapus" size={18} /><span className="hidden sm:inline">Hapus</span></button>
                      </div>
                    )}
                  </header>
                  <div className="grid gap-3 p-3 sm:grid-cols-2">
                    <label className="block sm:col-span-2"><Label>Topik</Label><Kontrol bagian="topik" {...k} /></label>
                    <label className="block sm:col-span-2"><Label>Pembahasan / permasalahan</Label><Kontrol bagian="pembahasan" {...k} /></label>
                    <label className="block sm:col-span-2"><Label>Rencana tindakan / perbaikan</Label><Kontrol bagian="rencana" {...k} /></label>
                    <label className="block sm:col-span-2"><Label>Luaran / outcomes</Label><Kontrol bagian="luaran" {...k} /></label>
                    <label className="block"><Label>Klasifikasi RTM</Label><Kontrol bagian="klas" {...k} /></label>
                    <div><Label>PIC</Label><Kontrol bagian="pic" {...k} /></div>
                    <label className="block"><Label>Target</Label><Kontrol bagian="target" {...k} /></label>
                    <label className="block"><Label>Status</Label><Kontrol bagian="status" {...k} /></label>
                  </div>
                </article>
              );
            })
          : kosongTeks}
      </div>

      {editable && materi.includes(1) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button variant="ghost" onClick={tarik}>Tarik poin belum selesai dari RTM sebelumnya</Button>
          {tarikMsg && <span role="status" className="text-sm text-slate-600">{tarikMsg}</span>}
        </div>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Ringkasan / keputusan rapat</span>
        <AutoTextarea minRows={4} value={ringkasan} onChange={(e) => ubah({ ringkasan: e.target.value })} disabled={!editable} />
      </label>
      {editable && (
        <div className="bar-bawah sticky bottom-14 z-20 -mx-3 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4 lg:bottom-0">
          <span className={cx("inline-flex min-w-0 items-center gap-1.5 text-xs leading-tight", state === "error" ? "text-red-700" : "text-slate-600")} aria-live="polite">
            {tersimpan && <Ikon nama="centang" size={14} className="shrink-0 text-emerald-600" />}
            {statusTeks}
          </span>
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" onClick={tambah}><Ikon nama="tambah" size={18} /><span className="sm:hidden">Poin</span><span className="hidden sm:inline">Tambah poin</span></Button>
            <Button onClick={() => { if (timer.current) clearTimeout(timer.current); simpan(); }} disabled={state === "saving" || state === "idle" || state === "saved"}><Ikon nama="simpan" size={18} />Simpan</Button>
          </div>
        </div>
      )}
    </div>
  );
}
