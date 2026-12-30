import { BingkaiPublik } from "@/components/BingkaiPublik";
import { Ikon } from "@/components/icons";
import { DokumenFinal, Rapat, Unit } from "@/models";
import { db } from "@/lib/db";
import { Alert } from "@/components/ui";
import { fmtHariTanggal, fmtWaktu } from "@/lib/time";
import { headers } from "next/headers";
import { batasLajuBersama } from "@/lib/laju";
import { CekFile } from "./CekFile";

export const metadata = { title: "Verifikasi dokumen", robots: { index: false } };

const NADA = { green: "bg-emerald-100 text-emerald-800", amber: "bg-amber-100 text-amber-800", red: "bg-red-100 text-red-700", slate: "bg-slate-100 text-slate-700" };

type Signer = { nama: string; jabatan: string; peran: string; status: string; signedAt?: Date; verCode?: string };

/** Halaman publik terbatas (FR-H5): tanpa data peserta. */
export default async function Verify({ params, searchParams }: { params: Promise<{ kode: string }>; searchParams: Promise<{ s?: string }> }) {
  const { kode } = await params;
  const { s } = await searchParams;
  await db();
  // Batasi tebak-tebakan kode: 30 permintaan per menit per alamat.
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "tanpa-ip";
  const boleh = await batasLajuBersama(`verify:${ip}`, 30, 60_000);
  const dok = boleh && /^[0-9A-F]{16}$/.test(kode) ? await DokumenFinal.findOne({ kodeVerifikasi: kode }).lean() : null;
  const r = dok ? await Rapat.findById(dok.rapatId, { namaRtm: 1, mulai: 1, unitId: 1, versiAktif: 1 }).lean() : null;
  const unit = r ? await Unit.findById(r.unitId).lean() : null;
  const signers = (dok?.signers ?? []) as unknown as Signer[];
  const STATUS: Record<string, { t: string; tone: "green" | "amber" | "red" | "slate" }> = {
    berlaku: { t: "Dokumen sah dan berlaku", tone: "green" },
    menunggu_ttd: { t: "Belum ditandatangani lengkap", tone: "amber" },
    digantikan: { t: `Digantikan oleh versi yang lebih baru (v${r?.versiAktif ?? "?"})`, tone: "red" },
    dibatalkan: { t: "Versi dibatalkan (dibuka revisi sebelum ditandatangani)", tone: "red" },
  };
  const st = dok ? STATUS[dok.status] : null;
  return (
    <BingkaiPublik>
      <h1 className="mb-4 text-[22px] font-bold sm:text-[26px]">Cek keaslian risalah</h1>
      <div>
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          {!dok || !r ? (
            <Alert tone="error">{boleh ? "Kode verifikasi tidak dikenal." : "Terlalu banyak percobaan. Coba lagi sebentar lagi."} Dokumen ini tidak diterbitkan oleh e-Notulen AILO.</Alert>
          ) : (
            <>
              <div className={`flex items-center gap-3 rounded-xl p-4 ${NADA[st!.tone]}`}><Ikon nama={st!.tone === "green" ? "aman" : "peringatan"} size={28} className="shrink-0" /><p className="text-[17px] font-bold leading-snug">{st!.t}</p></div>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
                <dt className="text-slate-500">Nomor dokumen</dt><dd className="font-medium">{dok.nomorDokumen} · versi {dok.versi}</dd>
                <dt className="text-slate-500">Jenis dokumen</dt><dd>Risalah Rapat Tinjauan Manajemen</dd>
                <dt className="text-slate-500">Unit</dt><dd>{unit?.nama}</dd>
                <dt className="text-slate-500">Tanggal rapat</dt><dd>{fmtHariTanggal(r.mulai)}</dd>
                <dt className="text-slate-500">Jumlah halaman</dt><dd>{dok.halaman}</dd>
                {dok.closedAt && (<><dt className="text-slate-500">Ditetapkan</dt><dd>{fmtWaktu(dok.closedAt)} · {dok.sumberFinal === "esign" ? "tanda tangan elektronik" : "tanda tangan basah, diperiksa admin"}</dd></>)}
              </dl>
              <div>
                <h2 className="mb-2 text-[17px] font-bold">Penanda tangan</h2>
                <ul className="space-y-2 text-sm">
                  {signers.map((x, i) => (
                    <li key={i} className={`rounded-xl border p-3 ${s && x.verCode === s ? "border-emerald-400 bg-emerald-50" : "border-slate-200"}`}>
                      <div className="font-medium">{x.nama}</div>
                      <div className="text-xs text-slate-600">{x.jabatan} · {x.peran === "penyetuju" ? "Disetujui oleh" : "Dibuat oleh"} · {x.status === "signed" ? `ditandatangani ${fmtWaktu(x.signedAt!)}` : dok.sumberFinal === "upload" ? "pada dokumen unggahan" : "belum"}</div>
                      {s && x.verCode === s && <div className="mt-1 text-xs font-medium text-emerald-700">QR tanda tangan ini cocok</div>}
                    </li>
                  ))}
                </ul>
              </div>
              <CekFile hashes={[{ h: dok.hashFinal ?? "", label: "PDF final bertanda tangan" }, { h: dok.hashDraft ?? "", label: "PDF sebelum tanda tangan (belum final)" }].filter((x) => x.h)} />
              <p className="text-xs text-slate-500">Tanda tangan elektronik memakai sertifikat organisasi (self-signed), bukan sertifikat PSrE. Keaslian dibuktikan oleh kecocokan sidik jari file dengan arsip sistem ini.</p>
            </>
          )}
        </div>
      </div>
    </BingkaiPublik>
  );
}
