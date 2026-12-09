"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Badge, Button, cx } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { ROLES, labelPeran } from "@/lib/klasifikasi";
import { api } from "@/lib/api-client";

type U = { id: string; nama: string; email: string; nip: string; jabatan: string; roles: string[]; aktif: boolean; menunggu?: boolean };
type Status = "aktif" | "menunggu" | "nonaktif";
const kosong: U = { id: "", nama: "", email: "", nip: "", jabatan: "", roles: [], aktif: true };

const statusOf = (x: U): Status => (x.menunggu ? "menunggu" : x.aktif ? "aktif" : "nonaktif");
const STATUS: Record<Status, { l: string; tone: "green" | "amber" | "slate" }> = {
  aktif: { l: "Aktif", tone: "green" },
  menunggu: { l: "Menunggu persetujuan", tone: "amber" },
  nonaktif: { l: "Nonaktif", tone: "slate" },
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Dialog modal bawaan peramban: fokus terkunci di dalam, Esc menutup. */
function Dialog({ judul, onTutup, children, lebar = "max-w-2xl" }: { judul: ReactNode; onTutup: () => void; children: ReactNode; lebar?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onTutup();
      }}
      onClick={(e) => e.target === ref.current && onTutup()}
      className={cx("m-auto w-[calc(100%-1.5rem)] rounded-md border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50", lebar)}
      aria-labelledby="judul-dialog"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <h2 id="judul-dialog" className="text-base font-semibold text-slate-900">{judul}</h2>
        <button type="button" onClick={onTutup} className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100" aria-label="Tutup"><Ikon nama="tutup" size={20} /></button>
      </div>
      <div className="max-h-[calc(100dvh-8rem)] overflow-y-auto p-4">{children}</div>
    </dialog>
  );
}

function Kolom({ label, error, hint, children, className, htmlFor }: { label: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; className?: string; htmlFor: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {error && <p id={`${htmlFor}-galat`} role="alert" className="mt-1 flex items-center gap-1 text-xs font-medium text-red-700"><Ikon nama="peringatan" size={14} />{error}</p>}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function FormPengguna({ awal, mode, saya, onSelesai, onBatal }: { awal: U; mode: "baru" | "ubah" | "setujui"; saya: string; onSelesai: () => void; onBatal: () => void }) {
  const [v, setV] = useState<U>(awal);
  const [pw, setPw] = useState("");
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [yakinPw, setYakinPw] = useState(false);
  const diri = v.id === saya;
  const auditorLama = awal.roles.includes("auditor");
  const set = (patch: Partial<U>) => {
    setV((x) => ({ ...x, ...patch }));
    setGalat((g) => Object.fromEntries(Object.entries(g).filter(([k]) => !(k in patch))));
  };

  function periksa() {
    const g: Record<string, string> = {};
    if (v.nama.trim().length < 2) g.nama = "Nama minimal 2 karakter.";
    if (!EMAIL.test(v.email.trim())) g.email = "Format email belum benar.";
    if (mode === "baru" && pw.length < 8) g.password = "Kata sandi awal minimal 8 karakter.";
    if (mode !== "baru" && pw && pw.length < 8) g.password = "Kata sandi baru minimal 8 karakter.";
    if (!v.roles.length) g.roles = "Pilih minimal satu peran.";
    setGalat(g);
    const pertama = ["nama", "email", "password", "roles"].find((k) => g[k]);
    if (pertama) document.getElementById(`pg-${pertama}`)?.focus();
    return !pertama;
  }

  async function kirim() {
    setBusy(true);
    setErr("");
    try {
      const body = { nama: v.nama, email: v.email, nip: v.nip, jabatan: v.jabatan, roles: v.roles, aktif: mode === "setujui" ? true : v.aktif, password: pw || undefined };
      if (v.id) await api(`/api/users/${v.id}`, { method: "PATCH", json: body });
      else await api("/api/users", { method: "POST", json: body });
      onSelesai();
    } catch (x) {
      const m = (x as Error).message;
      setYakinPw(false);
      if (/email/i.test(m)) setGalat((g) => ({ ...g, email: m }));
      else setErr(m);
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!periksa()) return;
    // Mengganti kata sandi akun yang sudah ada termasuk aksi berisiko: minta konfirmasi dulu
    if (mode !== "baru" && pw && !yakinPw) return setYakinPw(true);
    kirim();
  }

  const inv = (k: string) => ({ "aria-invalid": !!galat[k], "aria-describedby": galat[k] ? `pg-${k}-galat` : undefined });

  if (yakinPw)
    return (
      <div className="space-y-4">
        <Alert tone="warn">Kata sandi <b>{v.nama}</b> akan diganti. Pengguna harus memakai kata sandi baru saat masuk berikutnya. Lanjutkan?</Alert>
        {err && <Alert tone="error">{err}</Alert>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={() => setYakinPw(false)} disabled={busy}>Kembali</Button>
          <Button type="button" onClick={kirim} disabled={busy}><Ikon nama="kunci" size={18} />{busy ? "Menyimpan..." : "Ya, ganti kata sandi"}</Button>
        </div>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      {mode === "setujui" && <div className="sm:col-span-2"><Alert>Periksa data pendaftar, pilih perannya, lalu tekan Setujui. Akun langsung aktif.</Alert></div>}
      {err && <div className="sm:col-span-2"><Alert tone="error">{err}</Alert></div>}
      <Kolom label="Nama" htmlFor="pg-nama" error={galat.nama}><input id="pg-nama" className="field-input" value={v.nama} onChange={(e) => set({ nama: e.target.value })} autoComplete="off" {...inv("nama")} /></Kolom>
      <Kolom label="Email" htmlFor="pg-email" error={galat.email}><input id="pg-email" type="email" className="field-input" value={v.email} onChange={(e) => set({ email: e.target.value })} autoComplete="off" {...inv("email")} /></Kolom>
      <Kolom label="NIP / ID" htmlFor="pg-nip" hint="Opsional."><input id="pg-nip" className="field-input" value={v.nip} onChange={(e) => set({ nip: e.target.value })} inputMode="numeric" /></Kolom>
      <Kolom label="Jabatan" htmlFor="pg-jabatan" hint="Opsional."><input id="pg-jabatan" className="field-input" value={v.jabatan} onChange={(e) => set({ jabatan: e.target.value })} /></Kolom>
      <Kolom label={mode === "baru" ? "Kata sandi awal" : "Kata sandi baru"} htmlFor="pg-password" error={galat.password} hint={mode === "baru" ? "Minimal 8 karakter." : "Kosongkan bila tidak diganti."} className="sm:col-span-2">
        <input id="pg-password" type="password" className="field-input sm:max-w-sm" value={pw} onChange={(e) => { setPw(e.target.value); setGalat((g) => ({ ...g, password: "" })); }} autoComplete="new-password" {...inv("password")} />
      </Kolom>
      <fieldset className="sm:col-span-2" aria-describedby={galat.roles ? "pg-roles-galat" : undefined}>
        <legend className="mb-1 block text-sm font-medium text-slate-700">Peran</legend>
        <div id="pg-roles" tabIndex={-1} className="flex flex-wrap gap-x-5 gap-y-1 outline-none">
          {ROLES.map((r) => {
            // Auditor membuka data lintas unit: hanya diatur pengelola sistem, admin unit tidak bisa memberi atau mencabut
            const kunci = r === "auditor" || (diri && r === "admin");
            if (r === "auditor" && !auditorLama) return null;
            return (
              <label key={r} className={cx("flex min-h-11 items-center gap-2 text-sm sm:min-h-10", kunci && "text-slate-500")}>
                <input type="checkbox" className="h-4 w-4 accent-brand" checked={v.roles.includes(r)} disabled={kunci} onChange={(e) => set({ roles: e.target.checked ? [...v.roles, r] : v.roles.filter((x) => x !== r) })} />
                {labelPeran(r)}
                {kunci && <Ikon nama="kunci" size={14} />}
              </label>
            );
          })}
        </div>
        {galat.roles && <p id="pg-roles-galat" role="alert" className="mt-1 flex items-center gap-1 text-xs font-medium text-red-700"><Ikon nama="peringatan" size={14} />{galat.roles}</p>}
        <p className="mt-1 text-xs text-slate-500">
          {auditorLama ? "Peran Auditor hanya bisa diubah pengelola sistem." : "Peran Auditor (lintas unit) hanya diberikan pengelola sistem."}
          {diri && " Anda tidak bisa mencabut peran Admin dari akun sendiri."}
        </p>
      </fieldset>
      <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:col-span-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onBatal} disabled={busy}>Batal</Button>
        <Button type="submit" disabled={busy}>
          <Ikon nama={mode === "setujui" ? "centang" : "simpan"} size={18} />
          {busy ? "Menyimpan..." : mode === "setujui" ? "Setujui" : mode === "baru" ? "Tambah pengguna" : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}

type Dlg = { jenis: "form"; mode: "baru" | "ubah" | "setujui"; u: U } | { jenis: "status"; u: U } | null;

export function PenggunaClient({ list, saya, unit }: { list: U[]; saya: string; unit: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [fPeran, setFPeran] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [dlg, setDlg] = useState<Dlg>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  const jumlah = useMemo(() => ({ total: list.length, aktif: list.filter((x) => statusOf(x) === "aktif").length, menunggu: list.filter((x) => x.menunggu).length, nonaktif: list.filter((x) => statusOf(x) === "nonaktif").length }), [list]);
  const rows = useMemo(() => {
    const k = q.trim().toLowerCase();
    const urut = { menunggu: 0, aktif: 1, nonaktif: 2 } as const;
    return list
      .filter((x) => !k || [x.nama, x.email, x.nip].some((s) => s.toLowerCase().includes(k)))
      .filter((x) => !fPeran || x.roles.includes(fPeran))
      .filter((x) => !fStatus || statusOf(x) === fStatus)
      .sort((a, b) => urut[statusOf(a)] - urut[statusOf(b)] || a.nama.localeCompare(b.nama, "id"));
  }, [list, q, fPeran, fStatus]);

  const selesai = (pesan: string) => {
    setDlg(null);
    setInfo(pesan);
    router.refresh();
  };
  async function ubahStatus(x: U) {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/users/${x.id}`, { method: "PATCH", json: { nama: x.nama, email: x.email, nip: x.nip, jabatan: x.jabatan, roles: x.roles, aktif: !x.aktif } });
      selesai(x.aktif ? `${x.nama} dinonaktifkan.` : `${x.nama} diaktifkan kembali.`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const aktifFilter = !!(q || fPeran || fStatus);
  const peran = (x: U) => (x.roles.length ? <div className="flex flex-wrap gap-1">{x.roles.map((r) => <Badge key={r} tone={r === "admin" ? "blue" : "slate"}>{labelPeran(r)}</Badge>)}</div> : <span className="text-xs text-slate-500">Belum ada peran</span>);
  const WARNA_STATUS = { green: "bg-emerald-100 text-emerald-800", amber: "bg-amber-100 text-amber-900", slate: "bg-slate-200 text-slate-700" } as const;
  const status = (x: U) => <span className={cx("inline-block rounded-sm px-2 py-0.5 text-xs font-semibold leading-snug", WARNA_STATUS[STATUS[statusOf(x)].tone])}>{STATUS[statusOf(x)].l}</span>;
  /** Aksi per pengguna; `sentuh` = ukuran target sentuh 44px untuk kartu HP. */
  const aksi = (x: U, sentuh: boolean) => {
    const c = cx("inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-semibold", sentuh ? "min-h-11 flex-1 border px-3" : "min-h-8 px-2");
    const diri = x.id === saya;
    return (
      <>
        {x.menunggu ? (
          <button type="button" className={cx(c, sentuh ? "border-brand bg-brand text-white" : "text-brand hover:bg-brand-soft")} onClick={() => setDlg({ jenis: "form", mode: "setujui", u: { ...x, aktif: true } })}><Ikon nama="centang" size={16} />Setujui</button>
        ) : (
          <button type="button" className={cx(c, sentuh ? "border-slate-300 text-slate-800" : "text-brand hover:bg-brand-soft")} onClick={() => setDlg({ jenis: "form", mode: "ubah", u: x })}><Ikon nama="ubah" size={16} />Ubah</button>
        )}
        {!x.menunggu && !diri && (
          <button type="button" className={cx(c, x.aktif ? (sentuh ? "border-red-300 text-red-700" : "text-red-700 hover:bg-red-50") : sentuh ? "border-emerald-300 text-emerald-800" : "text-emerald-800 hover:bg-emerald-50")} onClick={() => setDlg({ jenis: "status", u: x })}>
            <Ikon nama={x.aktif ? "kunci" : "centang"} size={16} />{x.aktif ? "Nonaktifkan" : "Aktifkan"}
          </button>
        )}
        {diri && !sentuh && <span className="px-2 text-xs text-slate-500">Akun Anda</span>}
      </>
    );
  };

  const stat = (n: number, l: string, f: string) => (
    <button type="button" onClick={() => setFStatus(fStatus === f ? "" : f)} aria-pressed={fStatus === f} className={cx("rounded-md border bg-white p-3 text-left transition hover:border-brand md:p-4", fStatus === f && f ? "border-brand ring-2 ring-brand/20" : "border-slate-200")}>
      <div className="text-3xl font-bold tracking-tight text-brand">{n}</div>
      <div className="mt-0.5 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500">{l}</div>
    </button>
  );

  return (
    <div className="@container space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Ringkasan pengguna">
        {stat(jumlah.total, "Total", "")}
        {stat(jumlah.aktif, "Aktif", "aktif")}
        {stat(jumlah.menunggu, "Menunggu", "menunggu")}
        {stat(jumlah.nonaktif, "Nonaktif", "nonaktif")}
      </div>

      {jumlah.menunggu > 0 && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span className="flex items-start gap-2"><Ikon nama="peringatan" size={18} className="mt-0.5 shrink-0" /><span><b>{jumlah.menunggu}</b> pendaftar menunggu persetujuan dan tampil paling atas.</span></span>
          {fStatus !== "menunggu" && <button type="button" className="min-h-11 rounded-md px-2 font-semibold underline sm:min-h-8" onClick={() => setFStatus("menunggu")}>Tampilkan saja</button>}
        </div>
      )}
      {info && <Alert tone="success">{info}</Alert>}
      {err && <Alert tone="error">{err}</Alert>}

      <section className="rounded-md border border-slate-200 bg-white">
        <div className="grid gap-3 border-b border-slate-200 p-3 @min-[52rem]:grid-cols-[minmax(0,1fr)_11rem_13rem_auto] @min-[52rem]:items-end sm:p-4">
          <div>
            <label htmlFor="cari-pengguna" className="mb-1 block text-xs font-medium text-slate-600">Cari</label>
            <div className="relative">
              <Ikon nama="cari" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="cari-pengguna" type="search" className="field-input" style={{ paddingLeft: "2.5rem" }} placeholder="Nama, email, atau NIP" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 @min-[52rem]:contents">
            <div>
              <label htmlFor="f-peran" className="mb-1 block text-xs font-medium text-slate-600">Peran</label>
              <select id="f-peran" className="field-input" value={fPeran} onChange={(e) => setFPeran(e.target.value)}>
                <option value="">Semua peran</option>
                {ROLES.map((r) => <option key={r} value={r}>{labelPeran(r)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="f-status" className="mb-1 block text-xs font-medium text-slate-600">Status</label>
              <select id="f-status" className="field-input" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
                <option value="">Semua status</option>
                {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].l}</option>)}
              </select>
            </div>
          </div>
          <Button onClick={() => { setInfo(""); setDlg({ jenis: "form", mode: "baru", u: { ...kosong } }); }} className="whitespace-nowrap"><Ikon nama="tambah" size={18} />Tambah pengguna</Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs text-slate-500 sm:px-4">
          <span aria-live="polite">Menampilkan {rows.length} dari {list.length} pengguna · Unit {unit}</span>
          {aktifFilter && <button type="button" className="min-h-11 rounded-md px-2 font-semibold text-brand hover:bg-brand-soft sm:min-h-8" onClick={() => { setQ(""); setFPeran(""); setFStatus(""); }}>Hapus filter</button>}
        </div>

        {rows.length === 0 ? (
          <p className="border-t border-slate-200 px-4 py-10 text-center text-sm text-slate-500">{aktifFilter ? "Tidak ada pengguna yang cocok dengan pencarian atau filter." : "Belum ada pengguna."}</p>
        ) : (
          <>
            {/* Ruang lebar: tabel dengan kolom proporsional, tanpa scroll horizontal */}
            <div className="hidden overflow-clip border-t border-slate-200 @min-[52rem]:block">
              <table className="w-full table-fixed border-collapse text-sm">
                <colgroup>
                  <col style={{ width: "20%" }} />
                  <col style={{ width: "19%" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "11%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "12%" }} />
                </colgroup>
                <thead>
                  <tr>
                    {["Nama", "Email", "NIP/ID", "Unit", "Peran", "Status"].map((h) => (
                      <th key={h} scope="col" className="sticky top-0 z-10 bg-slate-100 px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-600 shadow-[inset_0_-1px_0_var(--color-slate-300)]">{h}</th>
                    ))}
                    <th scope="col" className="sticky top-0 z-10 bg-slate-100 px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-600 shadow-[inset_0_-1px_0_var(--color-slate-300)]">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.id} className={cx("border-b border-slate-200 align-top last:border-b-0 hover:bg-brand-soft/60", x.menunggu ? "bg-amber-50/70 shadow-[inset_3px_0_0_var(--color-amber-500)]" : "even:bg-slate-50/70")}>
                      <td className="px-3 py-3">
                        <div className="break-words font-medium text-slate-900">{x.nama}{x.id === saya && <span className="ml-1.5 text-xs font-normal text-slate-500">(Anda)</span>}</div>
                        {x.jabatan && <div className="mt-0.5 break-words text-xs text-slate-500">{x.jabatan}</div>}
                      </td>
                      <td className="break-words px-3 py-3 text-slate-700">{x.email}</td>
                      <td className="break-words px-3 py-3 text-slate-700">{x.nip || <span className="text-slate-400">-</span>}</td>
                      <td className="break-words px-3 py-3 text-slate-700">{unit}</td>
                      <td className="px-3 py-3">{peran(x)}</td>
                      <td className="px-3 py-3">{status(x)}</td>
                      <td className="px-2 py-2 text-right"><div className="flex flex-col items-end gap-0.5">{aksi(x, false)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Ruang sempit: satu kartu per pengguna */}
            <ul className="space-y-3 border-t border-slate-200 p-3 @min-[52rem]:hidden">
              {rows.map((x) => (
                <li key={x.id} className={cx("rounded-md border bg-white p-3", x.menunggu ? "border-amber-300 bg-amber-50/60" : "border-slate-200")}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="break-words font-semibold text-slate-900">{x.nama}{x.id === saya && <span className="ml-1.5 text-xs font-normal text-slate-500">(Anda)</span>}</div>
                      {x.jabatan && <div className="text-xs text-slate-500">{x.jabatan}</div>}
                    </div>
                    {status(x)}
                  </div>
                  <dl className="mt-2 grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1 text-sm">
                    <dt className="text-slate-500">Email</dt><dd className="break-all text-slate-800">{x.email}</dd>
                    <dt className="text-slate-500">NIP/ID</dt><dd className="text-slate-800">{x.nip || "-"}</dd>
                    <dt className="text-slate-500">Unit</dt><dd className="text-slate-800">{unit}</dd>
                    <dt className="text-slate-500">Peran</dt><dd>{peran(x)}</dd>
                  </dl>
                  <div className="mt-3 flex gap-2">{aksi(x, true)}</div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {dlg?.jenis === "form" && (
        <Dialog judul={dlg.mode === "baru" ? "Tambah pengguna" : dlg.mode === "setujui" ? `Setujui pendaftar: ${dlg.u.nama}` : `Ubah pengguna: ${dlg.u.nama}`} onTutup={() => setDlg(null)}>
          <FormPengguna
            key={dlg.u.id || "baru"}
            awal={dlg.u}
            mode={dlg.mode}
            saya={saya}
            onBatal={() => setDlg(null)}
            onSelesai={() => selesai(dlg.mode === "baru" ? "Pengguna baru ditambahkan." : dlg.mode === "setujui" ? `${dlg.u.nama} disetujui dan aktif.` : "Perubahan disimpan.")}
          />
        </Dialog>
      )}
      {dlg?.jenis === "status" && (
        <Dialog judul={dlg.u.aktif ? "Nonaktifkan pengguna?" : "Aktifkan pengguna?"} onTutup={() => setDlg(null)} lebar="max-w-md">
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              {dlg.u.aktif ? <><b>{dlg.u.nama}</b> tidak bisa masuk lagi sampai diaktifkan kembali. Data rapat dan riwayatnya tetap tersimpan.</> : <><b>{dlg.u.nama}</b> bisa masuk kembali dengan peran yang sama.</>}
            </p>
            {err && <Alert tone="error">{err}</Alert>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setDlg(null)} disabled={busy}>Batal</Button>
              <Button variant={dlg.u.aktif ? "danger" : "primary"} onClick={() => ubahStatus(dlg.u)} disabled={busy}>
                <Ikon nama={dlg.u.aktif ? "kunci" : "centang"} size={18} />{busy ? "Memproses..." : dlg.u.aktif ? "Ya, nonaktifkan" : "Ya, aktifkan"}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
