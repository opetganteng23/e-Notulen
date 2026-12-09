import Image from "next/image";
import { DokumenFinal, Rapat, Unit } from "@/models";
import { db } from "@/lib/db";
import { Alert, Badge } from "@/components/ui";
import { fmtHariTanggal, fmtWaktu } from "@/lib/time";
import { headers } from "next/headers";
import { batasLajuBersama } from "@/lib/laju";
import { CekFile } from "./CekFile";

export const metadata = { title: "Verifikasi dokumen", robots: { index: false } };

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
    <div className="min-h-dvh bg-slate-50">
      <div className="mx-auto w-full max-w-xl px-4 py-6 sm:py-12">
        <div className="mb-4 flex items-center gap-2">
          <Image src="/img/ailo-logo.png" alt="AILO" width={32} height={32} className="h-8 w-8" />
          <span className="text-sm font-semibold text-slate-700">Verifikasi dokumen · e-Notulen AILO</span>
        </div>
        <div className="space-y-4 rounded-md border border-slate-200 bg-white p-4 sm:p-6">
          {!dok || !r ? (
            <Alert tone="error">{boleh ? "Kode verifikasi tidak dikenal." : "Terlalu banyak percobaan. Coba lagi sebentar lagi."}  Dokumen ini tidak diterbitkan oleh e-Notulen AILO.</Alert>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2"><Badge tone={st!.tone}>{st!.t}</Badge></div>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
                <dt className="text-slate-500">Nomor dokumen</dt><dd className="font-medium">{dok.nomorDokumen} · versi {dok.versi}</dd>
                <dt className="text-slate-500">Jenis dokumen</dt><dd>Risalah Rapat Tinjauan Manajemen</dd>
                <dt className="text-slate-500">Unit</dt><dd>{unit?.nama}</dd>
                <dt className="text-slate-500">Tanggal rapat</dt><dd>{fmtHariTanggal(r.mulai)}</dd>
                <dt className="text-slate-500">Jumlah halaman</dt><dd>{dok.halaman}</dd>
                {dok.closedAt && (<><dt className="text-slate-500">Ditetapkan</dt><dd>{fmtWaktu(dok.closedAt)} · {dok.sumberFinal === "esign" ? "TTD elektronik" : "TTD basah, diverifikasi admin"}</dd></>)}
              </dl>
              <div>
                <h2 className="mb-2 text-sm font-semibold">Penanda tangan</h2>
                <ul className="space-y-2 text-sm">
                  {signers.map((x, i) => (
                    <li key={i} className={`rounded-md border p-2 ${s && x.verCode === s ? "border-emerald-400 bg-emerald-50" : "border-slate-200"}`}>
                      <div className="font-medium">{x.nama}</div>
                      <div className="text-xs text-slate-600">{x.jabatan} · {x.peran === "penyetuju" ? "Disetujui oleh" : "Dibuat oleh"} · {x.status === "signed" ? `ditandatangani ${fmtWaktu(x.signedAt!)}` : dok.sumberFinal === "upload" ? "TTD pada dokumen unggahan" : "belum"}</div>
                      {s && x.verCode === s && <div className="mt-1 text-xs font-medium text-emerald-700">QR tanda tangan ini cocok</div>}
                    </li>
                  ))}
                </ul>
              </div>
              <CekFile hashes={[{ h: dok.hashFinal ?? "", label: "PDF final bertanda tangan" }, { h: dok.hashDraft ?? "", label: "PDF sebelum tanda tangan (belum final)" }].filter((x) => x.h)} />
              <p className="text-xs text-slate-500">Tanda tangan elektronik memakai sertifikat organisasi (self-signed), bukan sertifikat PSrE. Keaslian dibuktikan oleh kecocokan hash file dengan arsip sistem ini.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
