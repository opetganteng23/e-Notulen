"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, cx } from "@/components/ui";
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

export function PresensiClient({ token }: { token: string }) {
  const [st, setSt] = useState<Status | null>(null);
  const [err, setErr] = useState("");
  const [fatal, setFatal] = useState("");
  const [step, setStep] = useState<"form" | "survey" | "selesai">("form");
  const [busy, setBusy] = useState(false);
  const [kategori, setKategori] = useState<"internal" | "mitra" | "tamu">("internal");
  const [ttd, setTtd] = useState<string | null>(null);
  const [nilai, setNilai] = useState<Record<string, number>>({});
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
    if (!lewati && (st?.pertanyaan ?? []).some((q) => !nilai[q.key])) return setErr("Beri nilai untuk semua pertanyaan, atau lewati survey.");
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

  const header = st && (
    <div className="mb-4">
      <div className="text-xs font-medium uppercase tracking-wide text-brand">{step === "form" ? "Langkah 1 dari 2 · Daftar hadir" : step === "survey" ? "Langkah 2 dari 2 · Survey kepuasan" : "Selesai"}</div>
      <h1 className="mt-1 text-xl font-semibold leading-tight">{st.rapat.namaRtm}</h1>
      <p className="text-sm text-slate-600">{st.rapat.unit} · {tgl(st.rapat.mulai)} · {jam(st.rapat.mulai)}</p>
    </div>
  );

  return (
    <div className="min-h-dvh bg-slate-50">
      <div className="mx-auto w-full max-w-md px-4 py-5 sm:py-10">
        <div className="mb-4 flex items-center gap-2">
          <Image src="/img/ailo-logo.png" alt="AILO" width={32} height={32} className="h-8 w-8" />
          <span className="text-sm font-semibold text-slate-700">e-Notulen AILO</span>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          {fatal && <Alert tone="error">{fatal}</Alert>}
          {!st && !fatal && <p className="py-10 text-center text-sm text-slate-500">Memuat…</p>}
          {st && header}
          {err && <div className="mb-3"><Alert tone="error">{err}</Alert></div>}

          {st && step === "form" && !st.aktif && <Alert tone="warn">{st.alasan}</Alert>}
          {st && step === "form" && st.aktif && (
            <form onSubmit={kirim} className="space-y-4">
              {pesan && <Alert tone="info">{pesan}</Alert>}
              <p className="text-xs text-slate-500">Kolom bertanda <span className="text-red-600">*</span> wajib diisi.</p>
              <div>
                <span className="mb-1 block text-sm font-medium">Kategori</span>
                <div className="grid grid-cols-3 gap-2">
                  {(["internal", "mitra", "tamu"] as const).map((k) => (
                    <button key={k} type="button" onClick={() => setKategori(k)} className={cx("min-h-11 rounded-lg border text-sm capitalize", kategori === k ? "border-brand bg-brand-soft font-semibold text-brand" : "border-slate-300")}>{k}</button>
                  ))}
                </div>
              </div>
              <label className="block"><span className="mb-1 block text-sm font-medium">NIP / NIM / ID{kategori === "internal" ? <span className="text-red-600" aria-hidden> *</span> : " (jika ada)"}</span><input name="idNomor" inputMode={kategori === "internal" ? "numeric" : "text"} autoComplete="off" required={kategori === "internal"} onBlur={cariNip} className="field-input min-h-11" /></label>
              {isiOtomatis && <p className="-mt-2 text-xs text-emerald-700">Nama, jabatan, dan unit diisi otomatis dari data staf. Periksa dan ubah bila perlu.</p>}
              <label className="block"><span className="mb-1 block text-sm font-medium">Nama lengkap<span className="text-red-600" aria-hidden> *</span></span><input name="nama" autoComplete="name" required minLength={2} className="field-input min-h-11" /></label>
              <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2">
                <label className="block"><span className="mb-1 block text-sm font-medium">Jabatan</span><input name="jabatan" autoComplete="organization-title" className="field-input min-h-11" /></label>
                <label className="block"><span className="mb-1 block text-sm font-medium">Unit / instansi</span><input name="unit" autoComplete="organization" className="field-input min-h-11" /></label>
              </div>
              <label className="block"><span className="mb-1 block text-sm font-medium">Email (opsional)</span><input name="email" type="email" autoComplete="email" className="field-input min-h-11" /></label>
              <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
              {st.rapat.ttdPeserta && <div><span className="mb-1 block text-sm font-medium">Tanda tangan<span className="text-red-600" aria-hidden> *</span></span><SignaturePad onChange={onTtd} /></div>}
              <Button type="submit" disabled={busy} className="min-h-12 w-full text-base">{busy ? "Mengirim…" : "Kirim kehadiran"}</Button>
              <p className="text-center text-xs text-slate-500">Data dipakai hanya untuk daftar hadir rapat ini.</p>
            </form>
          )}

          {st && step === "survey" && (
            <div className="space-y-5">
              {checkIn && <Alert tone="success">✓ Kehadiran Anda tercatat pukul {jam(checkIn)}</Alert>}
              <p className="text-sm text-slate-600">Seberapa puas Anda dengan rapat ini? 1 = sangat kurang, 5 = sangat baik.</p>
              {(st?.pertanyaan ?? []).map((q) => (
                <fieldset key={q.key}>
                  <legend className="mb-1 text-sm font-medium">{q.label}</legend>
                  <div className="flex gap-1" role="radiogroup">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={nilai[q.key] === n} aria-label={`${n} bintang`} onClick={() => setNilai((v) => ({ ...v, [q.key]: n }))} className={cx("flex h-11 flex-1 items-center justify-center rounded-lg text-2xl transition", (nilai[q.key] ?? 0) >= n ? "text-amber-400" : "text-slate-300", "hover:bg-slate-50")}>★</button>
                    ))}
                  </div>
                </fieldset>
              ))}
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Masukan untuk rapat ini (opsional)</span>
                <textarea rows={3} maxLength={500} value={masukan} onChange={(e) => setMasukan(e.target.value)} className="field-input" />
                <span className="text-xs text-slate-500">{masukan.length}/500</span>
              </label>
              <p className="text-xs text-slate-500">Jawaban survey disimpan terpisah dari nama Anda dan hanya ditampilkan sebagai rekap.</p>
              <Button disabled={busy} onClick={() => kirimSurvey(false)} className="min-h-12 w-full text-base">Kirim survey</Button>
              <button disabled={busy} onClick={() => kirimSurvey(true)} className="w-full py-2 text-sm text-slate-600 underline">Lewati, kehadiran tetap tercatat</button>
            </div>
          )}

          {st && step === "selesai" && (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">✓</div>
              <h2 className="text-lg font-semibold">Terima kasih!</h2>
              <p className="text-sm text-slate-600">Kehadiran{st.survey === "sudah" ? " dan survey" : ""} Anda untuk {st.rapat.namaRtm} sudah tercatat. Anda boleh menutup halaman ini.</p>
              <dl className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-left text-xs">
                <div><dt className="text-slate-500">Check-in</dt><dd className="font-medium">{checkIn ? jam(checkIn) : "-"}</dd></div>
                <div><dt className="text-slate-500">Survey</dt><dd className="font-medium">{st.survey === "sudah" ? "Terkirim" : st.survey === "belum" ? "Belum" : st.survey === "tutup" ? "Ditutup" : "-"}</dd></div>
                <div><dt className="text-slate-500">Tempat</dt><dd className="font-medium">{st.rapat.tempat}</dd></div>
              </dl>
              <Link href={`/peserta/${st.rapat.id}`} className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">Lihat notulensi rapat</Link>
              {st.survey === "belum" && <Button variant="secondary" onClick={() => setStep("survey")} className="w-full">Isi survey sekarang</Button>}
              <p className="text-xs text-slate-500">Salah isi data? Hubungi notulis rapat. Tautan notulensi hanya berlaku di perangkat ini.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
