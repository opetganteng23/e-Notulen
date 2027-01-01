"use client";
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Cek, Field, LinkButton, cx } from "@/components/ui";
import { Ikon, type NamaIkon } from "@/components/icons";
import { Merek } from "@/components/Merek";
import { LABEL_WAJAH, Wajah } from "@/components/Wajah";
import { SignaturePad } from "@/components/SignaturePad";
import { api } from "@/lib/api-client";

type Status = {
  rapat: { id: string; namaRtm: string; unit: string; mulai: string; selesai: string; tempat: string; ttdPeserta: boolean; survey: boolean };
  aktif: boolean;
  alasan: string | null;
  sudah: { nama: string; checkInAt: string } | null;
  survey: "belum" | "sudah" | "tutup" | "nonaktif";
  pertanyaan: { key: string; label: string }[];
};
const jam = (s: string) => new Date(s).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(":", ".");
const tgl = (s: string) => new Date(s).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

const KATEGORI: { k: "internal" | "mitra" | "tamu"; l: string; ikon: NamaIkon }[] = [
  { k: "internal", l: "Internal", ikon: "gedung" },
  { k: "mitra", l: "Mitra", ikon: "mitra" },
  { k: "tamu", l: "Tamu", ikon: "hadir" },
];

export function PresensiClient({ token }: { token: string }) {
  const [st, setSt] = useState<Status | null>(null);
  const [err, setErr] = useState("");
  const [fatal, setFatal] = useState("");
  const [step, setStep] = useState<"form" | "survey" | "selesai">("form");
  const [busy, setBusy] = useState(false);
  const [kategori, setKategori] = useState<"internal" | "mitra" | "tamu">("internal");
  const [ttd, setTtd] = useState<string | null>(null);
  const [nilai, setNilai] = useState<Record<string, number>>({});
  const [ke, setKe] = useState(0);
  const [masukan, setMasukan] = useState("");
  const [checkIn, setCheckIn] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const onTtd = useCallback((v: string | null) => setTtd(v), []);
  const [isiOtomatis, setIsiOtomatis] = useState(false);

  /** FR-B5 / BUG-P2-002: isi nama, jabatan, unit dari NIP staf terdaftar (cocok persis, tanpa email). Hanya kolom yang masih kosong. */
  async function cariNip(e: React.FocusEvent<HTMLInputElement>) {
    const id = e.currentTarget.value.trim();
    const form = e.currentTarget.form;
    if (kategori !== "internal" || id.length < 5 || !form) return;
    try {
      const r = await api<{ data: { nama: string; jabatan: string; unit: string } | null }>(`/api/h/${token}/nip?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (!r.data) return;
      let terisi = false;
      for (const k of ["nama", "jabatan", "unit"] as const) {
        const el = form.elements.namedItem(k) as HTMLInputElement | null;
        if (el && !el.value.trim() && r.data[k]) {
          el.value = r.data[k];
          terisi = true;
        }
      }
      setIsiOtomatis(terisi);
    } catch {
      /* abaikan: peserta tetap bisa mengisi manual */
    }
  }

  const muat = useCallback(async () => {
    try {
      const s = await api<Status>(`/api/h/${token}`, { cache: "no-store" });
      setSt(s);
      if (s.sudah) {
        setCheckIn(s.sudah.checkInAt);
        setStep(s.survey === "belum" ? "survey" : "selesai");
      }
    } catch (e) {
      setFatal((e as Error).message);
    }
  }, [token]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    muat();
  }, [muat]);

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (st?.rapat.ttdPeserta && !ttd) return setErr("Tanda tangan wajib diisi.");
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ status: string; checkInAt: string; pesan?: string }>(`/api/h/${token}/checkin`, { method: "POST", json: { ...f, kategori, ttd } });
      setCheckIn(r.checkInAt);
      if (r.status === "sudah") setPesan(r.pesan ?? "Anda sudah tercatat.");
      if (r.status === "baru" && st?.rapat.survey) setStep("survey");
      else {
        await muat();
        if (r.status === "baru") setStep("selesai");
      }
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function kirimSurvey(lewati: boolean) {
    if (!lewati && (st?.pertanyaan ?? []).some((q) => !nilai[q.key])) return setErr("Beri nilai untuk semua pertanyaan, atau lewati survei.");
    setBusy(true);
    setErr("");
    try {
      await api(`/api/h/${token}/survey`, { method: "POST", json: lewati ? { lewati: true } : { ...nilai, masukan } });
      setStep("selesai");
      setSt((s) => (s ? { ...s, survey: lewati ? "belum" : "sudah" } : s));
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const langkah = ["Data diri", ...(st?.rapat.survey ? ["Survei"] : []), "Selesai"];
  const kini = step === "form" ? 0 : step === "survey" ? 1 : langkah.length - 1;
  const tanya = st?.pertanyaan ?? [];
  const q = tanya[ke];
  const wajib = <span className="text-red-600" aria-hidden> *</span>;

  return (
    <div className="min-h-dvh bg-slate-50 pb-8">
      <header className="panel-gelap pb-6 pt-4">
        <div className="mx-auto max-w-lg px-5">
          <div className="mb-5 flex items-center gap-3 font-semibold text-white"><Merek /></div>
          {st && (
            <>
              <h1 className="break-words text-xl font-bold leading-tight text-white">{st.rapat.namaRtm}</h1>
              <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
                <li className="flex items-center gap-1.5"><Ikon nama="tanggal" size={16} />{tgl(st.rapat.mulai)}, {jam(st.rapat.mulai)} WIB</li>
                {st.rapat.tempat && <li className="flex min-w-0 items-center gap-1.5"><Ikon nama="lokasi" size={16} className="shrink-0" /><span className="min-w-0 break-words">{st.rapat.tempat}</span></li>}
              </ul>
              <ol className="mt-5 flex justify-between gap-2 text-[13px]" aria-label="Langkah presensi">
                {langkah.map((l, i) => (
                  <li key={l} aria-current={i === kini ? "step" : undefined} className={cx("flex items-center gap-2", i === kini && "font-semibold text-white")}>
                    <span className={cx("grid h-[26px] w-[26px] place-items-center rounded-full text-xs font-bold", i < kini || step === "selesai" ? "bg-emerald-100 text-emerald-800" : i === kini ? "bg-aksen text-aksen-tinta" : "border border-white/45 text-white")}>{i < kini || step === "selesai" ? <Ikon nama="centang" size={14} strokeWidth={2.8} /> : i + 1}</span>{l}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </header>
      <main className="mx-auto mt-5 w-full max-w-lg px-3 sm:mt-7">
        <div className="g-masuk rounded-3xl border border-slate-200 bg-white p-4.5 sm:p-6">
          {fatal && (
            <div className="py-3 text-center">
              <Ikon nama="peringatan" size={36} className="mx-auto mb-2 text-aksen-teks" />
              <h1 className="text-xl font-bold">Presensi tidak bisa dibuka</h1>
              <p className="mt-1 text-sm text-slate-700" role="alert">{fatal}</p>
              <LinkButton href="/scan" variant="secondary" className="mt-4 w-full">Pindai ulang QR</LinkButton>
            </div>
          )}
          {!st && !fatal && <p className="py-10 text-center text-sm text-slate-500" role="status">Memuat...</p>}
          {err && <div className="mb-3"><Alert tone="error">{err}</Alert></div>}

          {st && step === "form" && !st.aktif && (
            <div className="py-3 text-center">
              <Ikon nama="jam" size={36} className="mx-auto mb-2 text-link" />
              <h2 className="text-xl font-bold">Presensi belum bisa diisi</h2>
              <p className="mt-1 text-sm text-slate-700">{st.alasan}</p>
              <Button variant="secondary" className="mt-4 w-full" onClick={() => muat()}>Coba lagi</Button>
            </div>
          )}
          {st && step === "form" && st.aktif && (
            <form onSubmit={kirim} className="space-y-4">
              {pesan && <Alert tone="info">{pesan}</Alert>}
              <div>
                <h2 className="text-xl font-bold">Selamat datang!</h2>
                <p className="text-sm text-slate-700" id="tanya-kategori">Anda hadir sebagai apa?</p>
              </div>
              <div className="grid grid-cols-3 gap-2.5" role="group" aria-labelledby="tanya-kategori">
                {KATEGORI.map((x) => (
                  <button key={x.k} type="button" aria-pressed={kategori === x.k} onClick={() => setKategori(x.k)} className={cx("grid min-h-[84px] place-content-center justify-items-center gap-1.5 rounded-xl border text-sm font-semibold transition duration-200 active:scale-95", kategori === x.k ? "border-brand bg-brand-soft text-brand ring-1 ring-brand" : "border-slate-200 hover:bg-slate-50")}><Ikon nama={x.ikon} size={24} className="text-link" />{x.l}</button>
                ))}
              </div>
              <div>
                <Field label={kategori === "internal" ? <>NIP atau NIM{wajib}</> : "Nomor ID (opsional)"}><input name="idNomor" inputMode={kategori === "internal" ? "numeric" : "text"} autoComplete="off" required={kategori === "internal"} onBlur={cariNip} className="field-input min-h-12" /></Field>
                {kategori === "internal" && <p className={cx("mt-1 text-xs", isiOtomatis ? "text-emerald-700" : "text-slate-500")} role="status">{isiOtomatis ? "Data diisi dari data staf. Periksa dan ubah bila perlu." : "Nama dan unit terisi otomatis bila NIP terdaftar."}</p>}
              </div>
              <Field label={<>Nama lengkap{wajib}</>}><input name="nama" autoComplete="name" required minLength={2} className="field-input min-h-12" /></Field>
              <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2">
                <Field label="Jabatan"><input name="jabatan" autoComplete="organization-title" className="field-input min-h-12" /></Field>
                <Field label="Unit atau instansi"><input name="unit" autoComplete="organization" className="field-input min-h-12" /></Field>
              </div>
              <Field label="Email (opsional)"><input name="email" type="email" autoComplete="email" className="field-input min-h-12" /></Field>
              <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
              {st.rapat.ttdPeserta && <div><span className="mb-1.5 block text-[13px] font-semibold">Tanda tangan{wajib}</span><SignaturePad onChange={onTtd} /></div>}
              <Button type="submit" disabled={busy} className="min-h-[52px] w-full text-base">{busy ? "Mengirim..." : "Catat kehadiran"}</Button>
              <p className="text-center text-xs text-slate-500">Data dipakai hanya untuk daftar hadir rapat ini.</p>
            </form>
          )}

          {st && step === "survey" && (
            <div>
              {checkIn && <p className="mb-4 flex items-center gap-2 text-sm font-semibold text-emerald-800"><Cek ok />Kehadiran tercatat pukul {jam(checkIn)}</p>}
              <div className="mb-4 flex gap-1.5" aria-hidden>{[...tanya, null].map((_, i) => <span key={i} className={cx("h-1.5 flex-1 rounded-full transition-colors duration-500", i <= ke ? "bg-aksen" : "bg-slate-200")} />)}</div>
              {q ? (
                <fieldset key={q.key} className="g-geser">
                  <legend className="text-xl font-bold leading-snug"><span className="mb-1 block text-[13px] font-medium text-slate-500">Pertanyaan {ke + 1} dari {tanya.length}</span>{q.label}</legend>
                  <div className="mt-5 flex justify-between gap-1">
                    {LABEL_WAJAH.map((l, i) => {
                      const pilih = nilai[q.key] === i + 1;
                      return (
                        <button key={l} type="button" aria-pressed={pilih} onClick={() => { setErr(""); setNilai((v) => ({ ...v, [q.key]: i + 1 })); setKe(ke + 1); }} className={cx("grid min-w-0 flex-1 justify-items-center gap-2 rounded-xl border-2 px-0.5 py-2.5 text-center text-xs font-medium leading-tight transition duration-200 hover:-translate-y-1 active:scale-90", pilih ? "border-brand bg-brand-soft" : "border-transparent hover:bg-slate-100")}><Wajah nilai={i + 1} ukuran={46} />{l}</button>
                      );
                    })}
                  </div>
                </fieldset>
              ) : (
                <div className="g-geser space-y-4">
                  <label className="block">
                    <span className="block text-xl font-bold leading-snug">Ada masukan untuk rapat ini?</span>
                    <span className="mb-3 block text-sm text-slate-700">Opsional, boleh dikosongkan.</span>
                    <textarea rows={4} maxLength={500} value={masukan} onChange={(e) => setMasukan(e.target.value)} className="field-input" />
                    <span className="text-xs text-slate-500">{masukan.length}/500</span>
                  </label>
                  <Button disabled={busy} onClick={() => kirimSurvey(false)} className="min-h-[52px] w-full text-base">{busy ? "Mengirim..." : "Kirim survei"}</Button>
                </div>
              )}
              <div className="mt-4 flex items-center justify-between gap-2">
                {ke > 0 ? <Button variant="ghost" className="-ml-3" onClick={() => setKe(ke - 1)}><Ikon nama="kembali" size={18} />Kembali</Button> : <span />}
                <button type="button" disabled={busy} onClick={() => kirimSurvey(true)} className="tautan min-h-11 text-sm">Lewati survei</button>
              </div>
              <p className="mt-2 text-xs text-slate-500">Jawaban disimpan terpisah dari nama Anda dan hanya tampil sebagai rekap.</p>
            </div>
          )}

          {st && step === "selesai" && (
            <div className="space-y-4 text-center">
              <span className="g-pop mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-600 text-white"><Ikon nama="centang" size={34} strokeWidth={2.8} /></span>
              <div>
                <h2 className="text-[22px] font-bold">Terima kasih!</h2>
                <p className="text-sm text-slate-700">Kehadiran Anda tercatat{checkIn ? ` pukul ${jam(checkIn)}` : ""}.{st.survey === "sudah" && " Survei juga sudah terkirim."}</p>
              </div>
              <LinkButton href={`/peserta/${st.rapat.id}`} className="min-h-[52px] w-full text-base">Lihat notulensi</LinkButton>
              {st.survey === "belum" && <Button variant="secondary" onClick={() => { setKe(0); setStep("survey"); }} className="w-full">Isi survei</Button>}
              <p className="text-xs text-slate-500">Notulensi hanya terbuka di perangkat ini. Salah isi data? Hubungi notulis rapat.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
