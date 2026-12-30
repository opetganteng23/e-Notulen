"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Avatar, Badge, Button, Card, PageHeader, cx } from "@/components/ui";
import { Ikon, type NamaIkon } from "@/components/icons";
import { ROLES, labelPeran } from "@/lib/klasifikasi";
import { api } from "@/lib/api-client";

type U = { id: string; nama: string; email: string; nip: string; jabatan: string; roles: string[]; aktif: boolean; menunggu?: boolean };
type Status = "aktif" | "menunggu" | "nonaktif";
const kosong: U = { id: "", nama: "", email: "", nip: "", jabatan: "", roles: [], aktif: true };

const statusOf = (x: U): Status => (x.menunggu ? "menunggu" : x.aktif ? "aktif" : "nonaktif");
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
      className={cx("m-auto w-[calc(100%-1.5rem)] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50", lebar)}
      aria-labelledby="judul-dialog"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2 sm:px-5">
        <h2 id="judul-dialog" className="text-[17px] font-bold text-slate-900">{judul}</h2>
        <button type="button" onClick={onTutup} className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100" aria-label="Tutup"><Ikon nama="tutup" size={20} /></button>
      </div>
      <div className="max-h-[calc(100dvh-8rem)] overflow-y-auto p-4 sm:p-5">{children}</div>
    </dialog>
  );
}

function Kolom({ label, error, hint, children, className, htmlFor }: { label: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; className?: string; htmlFor: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-semibold text-slate-900">{label}</label>
      {children}
      {error && <p id={`${htmlFor}-galat`} role="alert" className="mt-1 flex items-center gap-1 text-xs font-medium text-red-700"><Ikon nama="peringatan" size={14} />{error}</p>}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function FormPengguna({ awal, mode, saya, onSelesai, onBatal, onStatus }: { onStatus?: () => void; awal: U; mode: "baru" | "ubah" | "setujui"; saya: string; onSelesai: () => void; onBatal: () => void }) {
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
        <legend className="mb-1.5 block text-[13px] font-semibold text-slate-900">Peran</legend>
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
        {onStatus && <Button type="button" variant="danger" className="sm:mr-auto" onClick={onStatus} disabled={busy}>Nonaktifkan akun</Button>}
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

const PERAN: Record<string, { ikon: NamaIkon; t: string }> = {
  admin: { ikon: "atur", t: "Mengatur akun dan pengaturan unit" },
  notulis: { ikon: "ubah", t: "Membuka rapat dan menulis notulensi" },
  penyetuju: { ikon: "tanda", t: "Meninjau dan menandatangani risalah" },
  pic: { ikon: "tugas", t: "Mengerjakan dan melaporkan tindak lanjut" },
  auditor: { ikon: "arsip", t: "Melihat paket audit lintas unit" },
};

/** Satu pendaftar: pilih peran lalu setujui, tanpa membuka dialog. */
function Pendaftar({ x, onSelesai, onUbah }: { x: U; onSelesai: (pesan: string) => void; onUbah: () => void }) {
  const [roles, setRoles] = useState<string[]>(x.roles);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function setujui() {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/users/${x.id}`, { method: "PATCH", json: { nama: x.nama, email: x.email, nip: x.nip, jabatan: x.jabatan, roles, aktif: true } });
      onSelesai(`${x.nama} disetujui dan aktif.`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <li className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 xl:flex-row xl:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <Avatar nama={x.nama} className="bg-white!" />
        <div className="min-w-0 text-[13px] text-slate-700"><b className="block break-words text-sm font-semibold text-slate-900">{x.nama}</b><span className="break-words">{[x.email, x.jabatan, x.nip && `NIP ${x.nip}`].filter(Boolean).join(" · ")}</span>{err && <p role="alert" className="font-medium text-red-700">{err}</p>}</div>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Peran untuk ${x.nama}`}>
        {ROLES.filter((r) => r !== "auditor").map((r) => {
          const pilih = roles.includes(r);
          return <button key={r} type="button" aria-pressed={pilih} onClick={() => setRoles(pilih ? roles.filter((y) => y !== r) : [...roles, r])} className={cx("min-h-10 rounded-full border px-3 text-[13px] font-medium", pilih ? "border-brand bg-brand text-white" : "border-[#c9a27f] bg-white hover:bg-slate-50")}>{labelPeran(r)}</button>;
        })}
      </div>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onUbah} disabled={busy}>Ubah data</Button>
        <Button variant="secondary" className="flex-1 whitespace-nowrap xl:min-w-36" onClick={setujui} disabled={busy || !roles.length}>{busy ? "Menyimpan..." : roles.length ? "Setujui" : "Pilih peran dulu"}</Button>
      </div>
    </li>
  );
}

export function PenggunaClient({ list, saya, unit }: { list: U[]; saya: string; unit: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [fPeran, setFPeran] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [dlg, setDlg] = useState<Dlg>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  const pendaftar = useMemo(() => list.filter((x) => x.menunggu), [list]);
  const akun = useMemo(() => list.filter((x) => !x.menunggu), [list]);
  const nAktif = akun.filter((x) => x.aktif).length;
  const rows = useMemo(() => {
    const k = q.trim().toLowerCase();
    return akun
      .filter((x) => !k || [x.nama, x.email, x.nip].some((s) => s.toLowerCase().includes(k)))
      .filter((x) => !fPeran || x.roles.includes(fPeran))
      .filter((x) => !fStatus || statusOf(x) === fStatus)
      .sort((a, b) => Number(b.aktif) - Number(a.aktif) || a.nama.localeCompare(b.nama, "id"));
  }, [akun, q, fPeran, fStatus]);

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

  return (
    <div className="space-y-4">
      <PageHeader title="Pengguna" subtitle={`${nAktif} akun aktif${akun.length > nAktif ? `, ${akun.length - nAktif} nonaktif` : ""} di ${unit}`} actions={<Button className="w-full sm:w-auto" onClick={() => { setInfo(""); setDlg({ jenis: "form", mode: "baru", u: { ...kosong } }); }}><Ikon nama="tambah" size={18} />Tambah pengguna</Button>} />
      {info && <div role="status"><Alert tone="success">{info}</Alert></div>}
      {err && <Alert tone="error">{err}</Alert>}

      {pendaftar.length > 0 && (
        <Card krem title={`${pendaftar.length} pendaftar menunggu`} sub="Pilih perannya, lalu setujui. Boleh lebih dari satu.">
          <ul className="divide-y divide-[#eed3b8]">{pendaftar.map((x) => <Pendaftar key={x.id} x={x} onSelesai={selesai} onUbah={() => setDlg({ jenis: "form", mode: "setujui", u: { ...x, aktif: true } })} />)}</ul>
        </Card>
      )}

      <section className="panel-gelap grid grid-cols-2 gap-1 rounded-2xl p-2.5 lg:grid-cols-5" aria-label="Saring menurut peran">
        {ROLES.map((r) => (
          <button key={r} type="button" aria-pressed={fPeran === r} onClick={() => setFPeran(fPeran === r ? "" : r)} className={cx("rounded-xl p-2.5 text-left", fPeran === r ? "bg-white/15 ring-1 ring-white/50" : "hover:bg-white/10")}>
            <span className="flex items-center gap-2.5 text-[15px] font-semibold text-white"><span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-lg bg-aksen-pucat text-aksen-tinta"><Ikon nama={PERAN[r]?.ikon ?? "akun"} size={19} /></span><span className="flex-1">{labelPeran(r)}</span><b>{akun.filter((x) => x.aktif && x.roles.includes(r)).length}</b></span>
            <span className="mt-1.5 hidden text-[13px] leading-snug sm:block">{PERAN[r]?.t}</span>
          </button>
        ))}
      </section>

      <Card>
        <div className="mb-2 flex flex-col gap-2.5 md:flex-row">
          <div className="relative flex-1">
            <Ikon nama="cari" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input id="cari-pengguna" type="search" aria-label="Cari pengguna" className="field-input" style={{ paddingLeft: "2.6rem" }} placeholder="Cari nama, email, atau NIP" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex rounded-lg border border-field p-[3px]" role="group" aria-label="Status akun">
            {([["", "Semua"], ["aktif", "Aktif"], ["nonaktif", "Nonaktif"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={fStatus === k} onClick={() => setFStatus(k)} className={cx("min-h-10 flex-1 rounded-[9px] px-3.5 text-sm font-semibold", fStatus === k ? "bg-brand text-white" : "hover:bg-slate-100")}>{l}</button>)}
          </div>
        </div>
        {aktifFilter && <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-500"><span aria-live="polite">{rows.length} dari {akun.length} akun{fPeran && `, peran ${labelPeran(fPeran)}`}</span><button type="button" className="tautan min-h-11" onClick={() => { setQ(""); setFPeran(""); setFStatus(""); }}>Hapus saringan</button></div>}
        {rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">{aktifFilter ? "Tidak ada pengguna yang cocok." : "Belum ada pengguna."}</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {rows.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 py-3 lg:flex-nowrap">
                <Avatar nama={x.nama} redup={!x.aktif} />
                <div className="min-w-0 flex-1 text-[13px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"><b className="break-words font-semibold text-slate-900">{x.nama}</b>{x.id === saya && <span>(Anda)</span>}{!x.aktif && <Badge>Nonaktif</Badge>}</div>
                  <span className="[overflow-wrap:anywhere]">{[x.email, x.jabatan, x.nip && `NIP ${x.nip}`].filter(Boolean).join(" · ")}</span>
                </div>
                <div className="order-last flex w-full flex-wrap gap-1.5 pl-[54px] lg:order-none lg:w-60 lg:pl-0">{x.roles.length ? x.roles.map((r) => <Badge key={r} tone={r === "admin" ? "orange" : "slate"}>{labelPeran(r)}</Badge>) : <span className="text-xs text-slate-500">Belum ada peran</span>}</div>
                {x.aktif ? <Button variant="secondary" className="sm:min-w-28" aria-label={`Ubah ${x.nama}`} onClick={() => setDlg({ jenis: "form", mode: "ubah", u: x })}>Ubah</Button> : <Button variant="secondary" className="sm:min-w-28" aria-label={`Aktifkan ${x.nama}`} onClick={() => setDlg({ jenis: "status", u: x })}>Aktifkan</Button>}
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-slate-200 pt-3 text-[13px] text-slate-500">Peserta rapat tidak perlu akun. Mereka cukup mengisi presensi.</p>
      </Card>

      {dlg?.jenis === "form" && (
        <Dialog judul={dlg.mode === "baru" ? "Tambah pengguna" : dlg.mode === "setujui" ? `Setujui pendaftar: ${dlg.u.nama}` : `Ubah pengguna: ${dlg.u.nama}`} onTutup={() => setDlg(null)}>
          <FormPengguna
            key={dlg.u.id || "baru"}
            awal={dlg.u}
            mode={dlg.mode}
            saya={saya}
            onBatal={() => setDlg(null)}
            onStatus={dlg.mode === "ubah" && dlg.u.id !== saya ? () => setDlg({ jenis: "status", u: dlg.u }) : undefined}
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
