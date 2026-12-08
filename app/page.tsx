import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Poppins } from "next/font/google";
import { getUser } from "@/lib/auth";
import { LandingNav } from "@/components/landing/LandingNav";
import { VerifyForm } from "@/components/landing/VerifyForm";

const poppins = Poppins({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: { absolute: "e-Notulen AILO | Notulensi Rapat Tinjauan Manajemen Digital" },
  description:
    "e-Notulen AILO: kelola Rapat Tinjauan Manajemen dari presensi QR, pencatatan notulensi, risalah PDF, hingga pemantauan tindak lanjut dan jejak audit.",
};

/* ── Ikon (stroke, 24×24) ─────────────────────────────────────────────── */
const I = {
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4" /></>,
  note: <><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z" /></>,
  list: <><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></>,
  pdf: <><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="13" y2="17" /></>,
  task: <><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" /></>,
  audit: <><path d="M12 8v4l3 3" /><circle cx="12" cy="12" r="10" /></>,
  sign: <><path d="M3 17c3-3 5-9 7-9s-1 9 2 9 3-4 5-4 2 3 4 3" /><line x1="3" y1="21" x2="21" y2="21" /></>,
  users: <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" /></>,
  pin: <><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></>,
  check: <polyline points="20 6 9 17 4 12" />,
  arrow: <><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></>,
};
function Ico({ d, size = 22, w = 2, className }: { d: React.ReactNode; size?: number; w?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {d}
    </svg>
  );
}

const SHADOW = "shadow-[0_10px_30px_-12px_rgba(15,35,64,0.18),0_2px_6px_rgba(15,35,64,0.05)]";
const STATUS_WARNA: Record<string, string> = {
  Open: "bg-slate-100 text-slate-700",
  "On Progress": "bg-amber-50 text-amber-700",
  Selesai: "bg-green-50 text-green-700",
};

const FITUR = [
  { icon: I.calendar, t: "Jadwal & Peserta", d: "Buat RTM per unit, tentukan waktu, tempat atau tautan Zoom, notulis, penyetuju, dan daftar peserta dalam satu formulir." },
  { icon: I.qr, t: "Presensi QR", d: "Tampilkan QR di layar rapat. Peserta check-in dari ponsel tanpa akun, lengkap dengan waktu hadir dan paraf digital." },
  { icon: I.note, t: "Notulensi per Materi RTM", d: "Notulis mencatat pembahasan mengikuti 13 materi RTM standar, dari tindak lanjut RTM sebelumnya hingga rekomendasi peningkatan." },
  { icon: I.pdf, t: "Risalah PDF Otomatis", d: "Notulensi, daftar hadir, foto kegiatan, dan hasil survey disusun otomatis menjadi risalah berkop resmi yang siap disahkan." },
  { icon: I.task, t: "Tindak Lanjut Terpantau", d: "Setiap keputusan menjadi butir tindak lanjut dengan PIC dan target. Butir yang belum selesai terbawa ke RTM berikutnya." },
  { icon: I.audit, t: "Jejak Audit & Arsip", d: "Riwayat perubahan, revisi, dan pengesahan tercatat. Paket bukti rapat bisa diunduh sekaligus untuk kebutuhan audit mutu." },
];

const ALUR = [
  { t: "Jadwalkan RTM", d: "Isi agenda, unit, waktu, notulis, dan peserta rapat." },
  { t: "Presensi via QR", d: "Peserta memindai QR di ruang rapat atau dari layar Zoom." },
  { t: "Catat notulensi", d: "Notulis mencatat pembahasan, keputusan, PIC, dan target." },
  { t: "Sahkan & pantau", d: "Risalah disahkan penyetuju, lalu tindak lanjut dipantau hingga selesai." },
];

const TL_CONTOH = [
  { no: 1, topik: "Pemutakhiran dokumen SOP layanan", pic: "Kabag Layanan", target: "15 Jan 2027", status: "On Progress" },
  { no: 2, topik: "Tindak lanjut temuan audit internal", pic: "Koord. Mutu", target: "31 Des 2026", status: "Selesai" },
  { no: 3, topik: "Penambahan SDM tim riset AI", pic: "Kepala Unit", target: "28 Feb 2027", status: "Open" },
];

export default async function Home() {
  const u = await getUser();
  const masuk = u ? { href: "/dashboard", label: "Ke Dashboard" } : { href: "/login", label: "Masuk" };
  const tahun = new Date().getFullYear();

  return (
    <div className={`lp-root ${poppins.className} min-h-screen bg-cloud text-slate-600 antialiased`}>
      <LandingNav masuk={masuk} />

      <main>
        {/* ── Hero ── */}
        <section className="relative overflow-hidden pb-16 pt-10 sm:pt-14 lg:pb-24 lg:pt-20">
          <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[720px] w-[720px] rounded-full bg-[radial-gradient(closest-side,rgba(26,58,107,0.08),transparent_70%)]" />
          <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-ailo shadow-sm sm:text-[0.8rem]">
                <span className="h-2 w-2 rounded-full bg-green-600 shadow-[0_0_0_3px_rgba(22,163,74,0.18)]" />
                Notulensi Rapat Tinjauan Manajemen
              </span>
              <h1 className="mt-5 mb-4 text-[2rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-[3.2rem]">
                Catat rapat, sahkan risalah, dan{" "}
                <span className="relative isolate whitespace-nowrap text-ailo">
                  kawal
                  <span aria-hidden className="absolute inset-x-0 bottom-[0.06em] -z-10 h-[0.28em] rounded bg-amber-400/40" />
                </span>{" "}
                tindak lanjutnya.
              </h1>
              <p className="max-w-xl text-base leading-relaxed sm:text-[1.08rem]">
                e-Notulen AILO merapikan seluruh siklus RTM: presensi lewat QR, notulensi per materi RTM, risalah PDF otomatis, sampai pemantauan tindak lanjut. Tidak ada lagi daftar hadir kertas atau notulen yang tercecer.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link href={masuk.href} className="lp-btn lp-btn-primary lp-btn-lg">
                  {masuk.label}
                  <Ico d={I.arrow} size={18} />
                </Link>
                <a href="#fitur" className="lp-btn lp-btn-ghost lp-btn-lg">
                  Lihat Fitur
                </a>
              </div>
              <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2.5">
                {["Presensi tanpa kertas", "Notulen langsung jadi risalah", "Tindak lanjut tidak terlupa"].map((x) => (
                  <li key={x} className="flex items-center gap-1.5 text-sm text-slate-500">
                    <Ico d={I.check} size={16} w={2.5} className="text-green-600" />
                    {x}
                  </li>
                ))}
              </ul>
            </div>

            {/* Ilustrasi: ruang rapat digital */}
            <div aria-hidden className="relative mx-auto w-full max-w-[460px] pb-14 pt-12 lg:max-w-none lg:pl-6">
              <div className={`relative mx-auto w-[min(420px,92%)] rounded-xl border border-slate-200 bg-white ${SHADOW}`}>
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                  <div className="min-w-0">
                    <div className="text-[0.62rem] font-semibold uppercase tracking-wider text-ailo">Ruang Rapat</div>
                    <div className="truncate text-sm font-semibold text-slate-900">RTM Semester II 2026</div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[0.66rem] text-slate-500">
                      <span className="flex items-center gap-1"><Ico d={I.calendar} size={11} />8 Des 2026 · 09.00</span>
                      <span className="flex items-center gap-1"><Ico d={I.pin} size={11} />R. Rapat CoE</span>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-[0.62rem] font-semibold text-blue-800">● Berlangsung</span>
                </div>
                <div className="space-y-3 px-5 py-4">
                  {[
                    { k: "Materi 1 · Tindak lanjut RTM sebelumnya", w: [94, 72] },
                    { k: "Materi 5 · Pencapaian sasaran mutu", w: [88, 80, 54] },
                    { k: "Materi 7 · Hasil audit", w: [90, 64] },
                  ].map((m, i) => (
                    <div key={m.k} className={`rounded-lg border p-3 ${i === 1 ? "border-ailo/40 bg-ailo-50/60" : "border-slate-200"}`}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="truncate text-[0.68rem] font-semibold text-slate-800">{m.k}</span>
                        {i === 1 && <span className="flex shrink-0 items-center gap-1 text-[0.6rem] text-ailo"><Ico d={I.note} size={10} />mengetik…</span>}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {m.w.map((w, j) => <span key={j} className="block h-1.5 rounded bg-slate-200/80" style={{ width: `${w}%` }} />)}
                      </div>
                      {i === 1 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-dashed border-ailo/30 pt-2 text-[0.6rem]">
                          <span className="font-semibold text-slate-700">Keputusan:</span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-slate-600 ring-1 ring-slate-200">PIC Koord. Mutu</span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-slate-600 ring-1 ring-slate-200">Target 31 Des</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-[0.66rem] text-slate-500">
                  <span className="flex items-center gap-1.5"><Image src="/img/ailo-logo.png" alt="" width={16} height={16} className="h-4 w-4" />Notulis: Sekretariat CoE</span>
                  <span className="flex items-center gap-1 font-medium text-ailo"><Ico d={I.pdf} size={12} />Susun risalah</span>
                </div>
              </div>

              <div className={`lp-float-rev absolute right-0 top-0 w-[176px] rounded-xl border border-slate-200 bg-white px-3.5 py-3 sm:w-[200px] ${SHADOW}`}>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-900"><Ico d={I.qr} size={13} className="text-ailo" />Presensi</span>
                  <span className="rounded-full bg-green-50 px-2 py-0.5 text-[0.64rem] font-semibold text-green-600">18/20</span>
                </div>
                <div className="mb-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><span className="block h-full w-[90%] rounded-full bg-ailo" /></div>
                <div className="flex -space-x-1.5">
                  {[["AS", "bg-ailo"], ["RP", "bg-teal-700"], ["DW", "bg-amber-500"], ["NH", "bg-slate-500"]].map(([a, c]) => (
                    <span key={a} className={`flex h-6 w-6 items-center justify-center rounded-full text-[0.56rem] font-semibold text-white ring-2 ring-white ${c}`}>{a}</span>
                  ))}
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-[0.56rem] font-semibold text-slate-600 ring-2 ring-white">+14</span>
                </div>
              </div>

              <div className={`lp-float absolute bottom-0 left-0 w-[210px] rounded-xl border border-slate-200 bg-white px-3.5 py-3 sm:w-[232px] ${SHADOW}`}>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900"><Ico d={I.task} size={13} className="text-ailo" />Tindak lanjut</div>
                {TL_CONTOH.slice(0, 2).map((t) => (
                  <div key={t.no} className="mt-1.5 flex items-center gap-2">
                    <span className="flex-1 truncate text-[0.66rem] text-slate-700">{t.topik}</span>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[0.56rem] font-semibold ${STATUS_WARNA[t.status]}`}>{t.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── Strip ── */}
        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
            {[
              ["Presensi QR", "Check-in dari ponsel peserta"],
              ["13 Materi RTM", "Notulensi sesuai standar"],
              ["Risalah PDF", "Tersusun otomatis & berkop"],
              ["Tindak Lanjut", "PIC, target, dan status"],
            ].map(([t, d], i) => (
              <div
                key={t}
                className={`flex flex-col gap-0.5 border-slate-200 py-5 sm:py-6 ${i > 0 ? "border-t sm:border-t-0" : ""} ${i >= 2 ? "sm:border-t lg:border-t-0" : ""} ${i % 2 === 1 ? "sm:border-l sm:pl-5" : ""} ${i === 2 ? "lg:border-l lg:pl-5" : ""}`}
              >
                <strong className="text-[0.98rem] text-ailo">{t}</strong>
                <span className="text-sm text-slate-500">{d}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ── Fitur ── */}
        <section id="fitur" className="scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <span className="mb-2.5 inline-block text-xs font-semibold uppercase tracking-[0.08em] text-amber-600">Fitur</span>
              <h2 className="text-[1.6rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">Satu tempat untuk seluruh siklus RTM</h2>
              <p className="mt-3.5">Dari undangan rapat sampai butir tindak lanjut terakhir ditutup, semua tercatat rapi dan mudah ditelusuri.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FITUR.map((f) => (
                <article key={f.t} className={`rounded-[14px] border border-slate-200 bg-white p-6 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_30px_-12px_rgba(15,35,64,0.18)] sm:p-7`}>
                  <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-[11px] bg-ailo-50 text-ailo"><Ico d={f.icon} /></span>
                  <h3 className="mb-2 text-[1.05rem] font-semibold text-slate-900">{f.t}</h3>
                  <p className="text-sm leading-relaxed">{f.d}</p>
                </article>
              ))}
            </div>
            <div className="mt-5 flex flex-col items-start gap-4 rounded-[14px] border border-dashed border-slate-300 bg-white/60 p-5 sm:flex-row sm:items-center sm:p-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] bg-amber-50 text-amber-600"><Ico d={I.sign} /></span>
              <p className="text-sm leading-relaxed">
                <strong className="font-semibold text-slate-900">Pengesahan risalah secara elektronik.</strong> Pembuat dan penyetuju menandatangani risalah lewat tautan pribadi. Risalah yang sudah sah terkunci, revisi menjadi versi baru, dan keasliannya bisa dicek lewat kode verifikasi.
              </p>
            </div>
          </div>
        </section>

        {/* ── Alur ── */}
        <section id="alur" className="scroll-mt-20 border-y border-slate-200 bg-white py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <span className="mb-2.5 inline-block text-xs font-semibold uppercase tracking-[0.08em] text-amber-600">Alur Kerja</span>
              <h2 className="text-[1.6rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">Empat langkah, dari undangan sampai tindak lanjut</h2>
            </div>
            <ol className="relative grid gap-9 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
              <span aria-hidden className="absolute left-[12%] right-[12%] top-[22px] hidden border-t-2 border-dashed border-slate-300 lg:block" />
              {ALUR.map((a, i) => (
                <li key={a.t} className="relative px-2 text-center">
                  <span className="mx-auto mb-4 flex h-[46px] w-[46px] items-center justify-center rounded-full border-2 border-ailo bg-white font-bold text-ailo shadow-[0_0_0_6px_#fff]">{i + 1}</span>
                  <h3 className="mb-1.5 font-semibold text-slate-900">{a.t}</h3>
                  <p className="text-sm">{a.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Tindak lanjut ── */}
        <section id="tindak-lanjut" className="scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
            <div>
              <span className="mb-2.5 inline-block text-xs font-semibold uppercase tracking-[0.08em] text-amber-600">Tindak Lanjut</span>
              <h2 className="text-[1.6rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">Keputusan rapat tidak berhenti di notulen</h2>
              <p className="mb-6 mt-3.5">Setiap keputusan dicatat lengkap dengan rencana tindakan, PIC, dan target. PIC memperbarui progres sendiri, dan pimpinan melihat statusnya kapan saja.</p>
              <ul className="flex flex-col gap-3.5">
                {[
                  ["PIC dan target jelas.", "Setiap butir punya penanggung jawab dan tenggat waktu."],
                  ["Progres dengan bukti.", "PIC memperbarui status dan melampirkan bukti penyelesaian."],
                  ["Terbawa ke RTM berikutnya.", "Butir yang belum selesai otomatis muncul di materi tindak lanjut RTM sebelumnya."],
                  ["Siap diaudit.", "Risalah, daftar hadir, survey, dan riwayat tindak lanjut tersimpan dalam satu paket bukti."],
                ].map(([b, t]) => (
                  <li key={b} className="flex gap-3 text-[0.92rem]">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-50 text-green-600"><Ico d={I.check} size={11} w={3.5} /></span>
                    <span><strong className="font-semibold text-slate-900">{b}</strong> {t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className={`overflow-hidden rounded-[14px] border border-slate-200 bg-white ${SHADOW}`}>
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div>
                  <strong className="block text-sm text-slate-900">Tindak lanjut RTM Semester II</strong>
                  <small className="text-xs text-slate-500">Contoh tampilan pemantauan</small>
                </div>
                <span className="rounded-full bg-ailo-50 px-2.5 py-1 text-xs font-semibold text-ailo">1/3 selesai</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {TL_CONTOH.map((t) => (
                  <li key={t.no} className="flex items-start gap-3 px-5 py-3.5">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{t.no}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900">{t.topik}</div>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1"><Ico d={I.users} size={12} />{t.pic}</span>
                        <span className="flex items-center gap-1"><Ico d={I.calendar} size={12} />{t.target}</span>
                      </div>
                    </div>
                    <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_WARNA[t.status]}`}>{t.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ── Verifikasi ── */}
        <section id="verifikasi" className="scroll-mt-20 pb-16 sm:pb-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className={`relative grid items-center gap-8 overflow-hidden rounded-[18px] border border-slate-200 bg-white p-6 sm:p-10 lg:grid-cols-2 lg:gap-10 lg:px-12 ${SHADOW}`}>
              <span aria-hidden className="absolute inset-y-0 left-0 w-[5px] bg-ailo" />
              <div>
                <h2 className="mb-2.5 text-[1.4rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-[1.8rem]">Menerima salinan risalah RTM?</h2>
                <p className="text-[0.95rem]">Masukkan kode verifikasi yang tertera di kaki halaman risalah untuk memastikan dokumen itu resmi dan versi terbaru. Tidak perlu akun.</p>
              </div>
              <VerifyForm />
            </div>
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="pb-16 text-center sm:pb-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <h2 className="text-[1.6rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">{u ? `Selamat datang kembali, ${u.nama.split(" ")[0]}` : "Siap merapikan notulensi RTM?"}</h2>
            <p className="mt-2.5">{u ? "Lanjutkan rapat dan tindak lanjut Anda di dashboard." : "Masuk dengan akun yang diberikan admin untuk mulai menjadwalkan rapat."}</p>
            <div className="mt-7 flex justify-center">
              <Link href={masuk.href} className="lp-btn lp-btn-primary lp-btn-lg w-full sm:w-auto">
                {masuk.label}
                <Ico d={I.arrow} size={18} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-7">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-4 px-4 sm:px-6 md:flex-row md:items-center md:gap-7">
          <Link href="/" className="flex items-center gap-2.5 text-slate-900">
            <Image src="/img/ailo-logo.png" alt="AILO" width={28} height={28} className="h-7 w-7" />
            <span>e-Notulen <strong className="font-bold text-ailo">AILO</strong></span>
          </Link>
          <nav className="flex flex-1 flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">
            <a href="#fitur" className="hover:text-ailo">Fitur</a>
            <a href="#alur" className="hover:text-ailo">Alur Kerja</a>
            <a href="#tindak-lanjut" className="hover:text-ailo">Tindak Lanjut</a>
            <a href="#verifikasi" className="hover:text-ailo">Cek Risalah</a>
            <Link href={masuk.href} className="hover:text-ailo">{masuk.label}</Link>
          </nav>
          <small className="text-xs text-slate-500">© {tahun} Direktorat CoE AILO · Telkom University</small>
        </div>
      </footer>
    </div>
  );
}
