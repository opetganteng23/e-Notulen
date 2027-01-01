"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Alert, Button, PoinBadge, cx } from "@/components/ui";
import { KLASIFIKASI, STATUS_POIN, labelKlasifikasi, labelPoin } from "@/lib/klasifikasi";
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
  return <span className={cx("mb-1.5 block text-[13px] font-semibold text-slate-900", className)}>{children}</span>;
}

type Bagian = "topik" | "pembahasan" | "rencana" | "luaran" | "klas" | "pic" | "target" | "status";
type KontrolProps = {
  bagian: Bagian;
  p: PoinC;
  i: number;
  editable: boolean;
  opsiKlas: typeof KLASIFIKASI;
  users: Opt[];
  hadir: (Opt & { adaEmail?: boolean })[];
  onPatch: (patch: Partial<PoinC>) => void;
};

/** Satu kontrol isian poin, dipakai bersama oleh tabel (layar lebar) dan kartu (HP/tablet). */
function Kontrol({ bagian, p, i, editable, opsiKlas, users, hadir, onPatch }: KontrolProps) {
  const lbl = (x: string) => `${x} poin ${i + 1}`;
  switch (bagian) {
    case "topik":
      return <AutoTextarea data-fokus={p.key} minRows={1} value={p.topik} onChange={(e) => onPatch({ topik: e.target.value })} disabled={!editable} aria-label={lbl("Topik")} />;
    case "pembahasan":
      return <AutoTextarea minRows={12} value={p.pembahasan} onChange={(e) => onPatch({ pembahasan: e.target.value })} disabled={!editable} aria-label={lbl("Pembahasan")} />;
    case "rencana":
      return <AutoTextarea minRows={5} value={p.rencanaTindakan} onChange={(e) => onPatch({ rencanaTindakan: e.target.value })} disabled={!editable} aria-label={lbl("Rencana tindakan")} />;
    case "luaran":
      return <AutoTextarea minRows={5} value={p.luaran} onChange={(e) => onPatch({ luaran: e.target.value })} disabled={!editable} aria-label={lbl("Luaran")} />;
    case "klas":
      return (
        <select className="field-input" value={p.klasifikasiNo ?? ""} onChange={(e) => onPatch({ klasifikasiNo: e.target.value ? Number(e.target.value) : null })} disabled={!editable} aria-label={lbl("Klasifikasi RTM")} title={KLASIFIKASI.find((k) => k.no === p.klasifikasiNo)?.label}>
          <option value="">Pilih</option>
          {opsiKlas.map((k) => <option key={k.no} value={k.no}>{k.no}. {k.pendek}</option>)}
        </select>
      );
    case "target":
      return <input type="date" className="field-input" value={p.target ?? ""} onChange={(e) => onPatch({ target: e.target.value || null })} disabled={!editable} aria-label={lbl("Target")} />;
    case "status":
      return (
        <select className="field-input" value={p.status} onChange={(e) => onPatch({ status: e.target.value as PoinC["status"] })} disabled={!editable} aria-label={lbl("Status")}>
          {STATUS_POIN.map((s) => <option key={s} value={s}>{labelPoin(s)}</option>)}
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
          <select className="field-input" value={picValue(p.pic)} onChange={(e) => pilih(e.target.value)} disabled={!editable} aria-label={lbl("PIC")} title={p.pic.nama.trim() || undefined}>
            <option value="">Pilih PIC</option>
            {/* Mode baca: daftar pengguna tidak dikirim, jadi tampilkan nama PIC yang tersimpan */}
            {p.pic.userId && !users.some((u) => u.id === p.pic.userId) && <option value={`u:${p.pic.userId}`}>{p.pic.nama}</option>}
            {users.length > 0 && <optgroup label="Pengguna">{users.map((u) => <option key={u.id} value={`u:${u.id}`}>{u.nama}</option>)}</optgroup>}
            {hadir.length > 0 && <optgroup label="Peserta hadir">{hadir.map((u) => <option key={u.id} value={`h:${u.id}`}>{u.nama}</option>)}</optgroup>}
            <option value="x">Lainnya (ketik nama)</option>
          </select>
          {p.pic.kehadiranId && (
            <>
              <input className="field-input" placeholder={h?.adaEmail ? "Email lain (opsional)" : "Email PIC (opsional)"} type="email" value={p.pic.email} onChange={(e) => onPatch({ pic: { ...p.pic, email: e.target.value } })} disabled={!editable} aria-label={lbl("Email PIC")} />
              <p className="text-[11px] leading-snug text-slate-500">{h?.adaEmail ? "Bila kosong, pengingat dikirim ke email presensi." : "Isi email agar pengingat terkirim."}</p>
            </>
          )}
          {picValue(p.pic) === "x" && (
            <>
              <input className="field-input" placeholder="Nama PIC" value={p.pic.nama.trim() ? p.pic.nama : ""} onChange={(e) => onPatch({ pic: { ...p.pic, nama: e.target.value || " " } })} disabled={!editable} aria-label={lbl("Nama PIC")} />
              <input className="field-input" placeholder="Email (opsional)" type="email" value={p.pic.email} onChange={(e) => onPatch({ pic: { ...p.pic, email: e.target.value } })} disabled={!editable} aria-label={lbl("Email PIC")} />
            </>
          )}
        </div>
      );
    }
  }
}

/** Isian penting yang masih kosong, ditampilkan di kepala poin. */
function kurang(p: PoinC) {
  return [!p.topik.trim() && "topik", !p.klasifikasiNo && "klasifikasi", !p.pic.userId && !p.pic.nama.trim() && "PIC"].filter(Boolean) as string[];
}
const tgl = (ymd: string) => new Date(`${ymd}T00:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

/** Tampilan baca (penyetuju, peserta login, rapat terkunci): teks biasa, bukan isian nonaktif. */
function PoinBaca({ p }: { p: PoinC }) {
  const isi = [["Pembahasan atau permasalahan", p.pembahasan], ["Rencana tindakan", p.rencanaTindakan], ["Luaran", p.luaran], ["Klasifikasi RTM", p.klasifikasiNo ? `${p.klasifikasiNo}. ${labelKlasifikasi(p.klasifikasiNo)}` : ""]].filter(([, v]) => v);
  if (!isi.length) return <p className="text-sm text-slate-500">Tidak ada rincian.</p>;
  return <dl className="space-y-3 text-sm">{isi.map(([l, v]) => <div key={l}><dt className="text-[13px] font-semibold text-slate-900">{l}</dt><dd className="whitespace-pre-line break-words">{v}</dd></div>)}</dl>;
}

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
  // Poin yang terbuka. Saat mengedit: poin pertama yang belum lengkap; saat membaca: semua.
  const [buka, setBuka] = useState<Set<string>>(() => new Set(editable ? props.poin.filter((p) => kurang(p).length).slice(0, 1).map((p) => p.key) : props.poin.map((p) => p.key)));
  const [terhapus, setTerhapus] = useState<{ p: PoinC; i: number } | null>(null);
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
  const alih = (key: string) =>
    setBuka((x) => {
      const n = new Set(x);
      if (!n.delete(key)) n.add(key);
      return n;
    });
  const hapus = (i: number) => {
    setTerhapus({ p: poin[i], i });
    ubah({ poin: poin.filter((_, j) => j !== i) });
  };
  const urungkan = () => {
    if (!terhapus) return;
    // Hapusnya mungkin sudah tersimpan di server, jadi poin dikembalikan sebagai poin baru
    const p = { ...terhapus.p, _id: undefined, key: kosong().key };
    ubah({ poin: [...poin.slice(0, terhapus.i), p, ...poin.slice(terhapus.i)] });
    setBuka((x) => new Set(x).add(p.key));
    setTerhapus(null);
  };
  useEffect(() => {
    if (!terhapus) return;
    const t = setTimeout(() => setTerhapus(null), 10_000);
    return () => clearTimeout(t);
  }, [terhapus]);
  const bukaPoin = (key: string) => {
    setBuka((x) => new Set(x).add(key));
    setFokus(key);
  };
  const tambah = () => {
    const b = kosong();
    ubah({ poin: [...poin, b] });
    bukaPoin(b.key);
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
      if (!baru.length) return setTarikMsg(res.sumber ? `Tidak ada poin baru yang belum selesai dari ${res.sumber}.` : "Belum ada RTM sebelumnya yang selesai di unit ini.");
      ubah({ poin: [...poin, ...baru] });
      setTarikMsg(`${baru.length} poin belum selesai ditarik dari ${res.sumber ?? "RTM sebelumnya"} dan ditandai Lanjutan.`);
    } catch (e) {
      setTarikMsg((e as Error).message);
    }
  }
  const opsiKlas = KLASIFIKASI.filter((k) => materi.includes(k.no));

  const statusTeks = { idle: savedAt ? `Tersimpan ${jam(savedAt)}` : "Belum ada perubahan", dirty: "Belum tersimpan", saving: "Menyimpan...", saved: `Tersimpan ${savedAt ? jam(savedAt) : ""}`, error: "Gagal menyimpan. Draft aman di perangkat, mencoba lagi." }[state];
  const tersimpan = state === "saved" || (state === "idle" && !!savedAt);
  const semuaTerbuka = poin.length > 0 && poin.every((p) => buka.has(p.key));

  return (
    <div className="space-y-4">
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
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2 text-[13px]">
        <span className="inline-flex items-center gap-2">{editable ? <><span aria-hidden className={cx("h-2 w-2 rounded-full", state === "error" ? "bg-red-600" : tersimpan ? "bg-[#1e8a5a]" : "bg-aksen")} />Tersimpan otomatis</> : <><Ikon nama="kunci" size={15} />Notulensi hanya bisa dibaca</>}</span>
        {poin.length > 1 && <button type="button" className="tautan min-h-9" onClick={() => setBuka(new Set(semuaTerbuka ? [] : poin.map((p) => p.key)))}>{semuaTerbuka ? "Tutup semua" : "Buka semua"}</button>}
      </div>

      {editable && materi.includes(1) && (
        <div className="flex flex-col gap-3 rounded-xl bg-aksen-krem p-4 sm:flex-row sm:items-center">
          <Ikon nama="riwayat" size={24} className="hidden shrink-0 text-aksen-teks sm:block" />
          <div className="min-w-0 flex-1 text-[13px]"><b className="block text-[15px] font-semibold text-slate-900">Tindak lanjut RTM sebelumnya</b><span role="status">{tarikMsg || "Bawa poin yang belum selesai, tidak perlu diketik ulang."}</span></div>
          <Button variant="secondary" className="bg-transparent" onClick={tarik}>Tarik poin</Button>
        </div>
      )}

      {poin.length === 0 && (
        <div className="rounded-xl bg-slate-50 px-5 py-8 text-center text-sm"><b className="block text-base text-slate-900">Belum ada poin pembahasan</b>{editable ? "Tambahkan poin untuk mulai mencatat." : "Notulis belum mencatat poin."}</div>
      )}
      <ol className="space-y-2.5">
        {poin.map((p, i) => {
          const k = { p, i, editable, opsiKlas, users, hadir, onPatch: (patch: Partial<PoinC>) => setP(i, patch) };
          const terbuka = buka.has(p.key);
          const krg = editable ? kurang(p) : [];
          const lanjut = poin[i + 1];
          return (
            <li key={p.key} className={cx("rounded-xl border bg-white", terbuka && editable ? "border-link shadow-[0_8px_20px_-12px_rgba(0,73,90,.35)]" : "border-slate-200")}>
              <h3>
                <button type="button" onClick={() => alih(p.key)} aria-expanded={terbuka} aria-controls={`isi-${p.key}`} className="flex w-full items-center gap-3 p-3 text-left sm:px-3.5">
                  <span className={cx("grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full text-sm font-bold", krg.length ? "bg-aksen-muda text-[#8f3907]" : "bg-brand text-white")}>{i + 1}</span>
                  <span className="min-w-0 flex-1 tracking-normal">
                    <span className="block break-words text-[15px] font-semibold leading-snug text-slate-900">{p.topik.trim() || "Poin baru"}{p.asalPoinId && <span title="Ditarik dari RTM sebelumnya" className="ml-2 inline-block rounded-full bg-blue-100 px-2 text-xs font-semibold leading-5 text-brand">Lanjutan</span>}</span>
                    {krg.length ? <span className="block text-[13px] font-semibold text-aksen-teks">Belum ada {krg.join(", ")}</span> : <span className="block break-words text-[13px] text-slate-500">{p.pic.nama.trim() || users.find((u) => u.id === p.pic.userId)?.nama || "Belum ada PIC"}{p.target && `, target ${tgl(p.target)}`}</span>}
                    <span className="mt-1 block sm:hidden"><PoinBadge status={p.status} /></span>
                  </span>
                  <span className="hidden sm:block"><PoinBadge status={p.status} /></span>
                  <Ikon nama="buka" size={20} className={cx("shrink-0 transition", terbuka && "rotate-180")} />
                </button>
              </h3>
              {terbuka && (
                <div id={`isi-${p.key}`} className="g-buka px-3 pb-3.5 sm:pl-[60px] sm:pr-4">
                  {!editable ? <PoinBaca p={p} /> : (
                    <>
                      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="block sm:col-span-2 lg:col-span-4"><Label>Topik</Label><Kontrol bagian="topik" {...k} /></label>
                        <label className="block sm:col-span-2 lg:col-span-4"><Label>Pembahasan atau permasalahan</Label><Kontrol bagian="pembahasan" {...k} /></label>
                        <label className="block sm:col-span-2"><Label>Rencana tindakan</Label><Kontrol bagian="rencana" {...k} /></label>
                        <label className="block sm:col-span-2"><Label>Luaran</Label><Kontrol bagian="luaran" {...k} /></label>
                        <label className="block"><Label>Klasifikasi RTM</Label><Kontrol bagian="klas" {...k} /></label>
                        <div><Label>PIC</Label><Kontrol bagian="pic" {...k} /></div>
                        <label className="block"><Label>Target</Label><Kontrol bagian="target" {...k} /></label>
                        <label className="block"><Label>Status</Label><Kontrol bagian="status" {...k} /></label>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="flex">
                          <button type="button" className="grid h-11 w-11 place-items-center rounded-md hover:bg-slate-100 disabled:opacity-30" onClick={() => geser(i, -1)} disabled={i === 0} aria-label={`Naikkan poin ${i + 1}`} title="Naikkan"><Ikon nama="naik" size={20} /></button>
                          <button type="button" className="grid h-11 w-11 place-items-center rounded-md hover:bg-slate-100 disabled:opacity-30" onClick={() => geser(i, 1)} disabled={!lanjut} aria-label={`Turunkan poin ${i + 1}`} title="Turunkan"><Ikon nama="turun" size={20} /></button>
                          <button type="button" className="grid h-11 w-11 place-items-center rounded-md text-red-700 hover:bg-red-50" onClick={() => hapus(i)} aria-label={`Hapus poin ${i + 1}`} title="Hapus poin"><Ikon nama="hapus" size={19} /></button>
                        </div>
                        {lanjut && <Button variant="secondary" onClick={() => { alih(p.key); bukaPoin(lanjut.key); }}>Lanjut ke poin {i + 2}</Button>}
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {editable && <button type="button" onClick={tambah} className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-field text-sm font-semibold text-brand hover:bg-slate-50"><Ikon nama="tambah" size={20} />Tambah poin</button>}
      <label className="block">
        <Label>Ringkasan atau keputusan rapat</Label>
        {editable ? <AutoTextarea minRows={6} value={ringkasan} onChange={(e) => ubah({ ringkasan: e.target.value })} /> : <p className="whitespace-pre-line break-words text-sm">{ringkasan || "Belum diisi."}</p>}
      </label>
      {editable && (
        <div className="bar-bawah sticky bottom-16 z-20 -mx-3 -mb-3 flex items-center justify-between gap-3 rounded-b-2xl border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:-mx-4.5 sm:-mb-4.5 sm:px-4.5 lg:bottom-0">
          <span className={cx("inline-flex min-w-0 items-center gap-1.5 text-xs leading-tight", state === "error" ? "text-red-700" : "text-slate-600")} aria-live="polite">
            {tersimpan && <Ikon nama="centang" size={14} className="shrink-0 text-emerald-600" />}
            {statusTeks}
          </span>
          <div className="flex shrink-0 gap-2">
            {terhapus && <Button variant="ghost" onClick={urungkan}>Urungkan hapus</Button>}
            <Button variant="secondary" onClick={() => { if (timer.current) clearTimeout(timer.current); simpan(); }} disabled={state === "saving" || state === "idle" || state === "saved"}><Ikon nama="simpan" size={18} />Simpan</Button>
          </div>
        </div>
      )}
    </div>
  );
}
