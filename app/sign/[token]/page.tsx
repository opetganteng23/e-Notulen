import { BingkaiPublik } from "@/components/BingkaiPublik";
import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { DokumenFinal, Rapat } from "@/models";
import { sha256 } from "@/lib/token";
import { Alert, Badge, LinkButton } from "@/components/ui";
import { SignBox } from "@/components/final/FinalActions";
import { PosisiTtd } from "@/components/final/PosisiTtd";
import { posisiSigner } from "@/lib/sign/flow";
import type { Kotak, Posisi } from "@/lib/sign/stamp";
import { fmtHariTanggal, fmtWaktu } from "@/lib/time";

export const metadata = { title: "Tanda tangan" };

type Signer = { _id: unknown; userId: unknown; nama: string; jabatan?: string; peran: string; status: string; tokenHash: string; signedAt?: Date; posisi?: Posisi | null; posisiTerkunci?: boolean; posisiOleh?: string | null };

export default async function SignPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const u = await requirePageUser(undefined, `/sign/${token}`);
  const valid = /^[0-9a-f]{64}$/.test(token);
  const dok = valid ? await DokumenFinal.findOne({ "signers.tokenHash": sha256(token) }).lean() : null;
  const s = dok ? ((dok.signers as unknown as Signer[]).find((x) => x.tokenHash === sha256(token)) ?? null) : null;
  const r = dok ? await Rapat.findById(dok.rapatId).lean() : null;

  return (
    <BingkaiPublik href="/dashboard">
      <div>
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          {!dok || !s || !r ? (
            <Alert tone="error">Tautan tanda tangan tidak valid.</Alert>
          ) : String(s.userId) !== u.id ? (
            <Alert tone="error">Tautan ini untuk {s.nama}. Anda masuk sebagai {u.nama}. Keluar lalu masuk dengan akun yang benar.</Alert>
          ) : (
            <>
              <div>
                <div className="text-[13px] font-semibold text-aksen-teks">Permintaan tanda tangan</div>
                <h1 className="mt-0.5 break-words text-[22px] font-bold leading-tight">{r.namaRtm}</h1>
                <p className="text-sm text-slate-600">{dok.nomorDokumen} · versi {dok.versi} · {fmtHariTanggal(r.mulai)}</p>
              </div>
              <LinkButton href={`/api/rapat/${String(r._id)}/pdf?versi=${dok.versi}&jenis=draft`} target="_blank" variant="secondary" className="w-full">Baca PDF risalah ({dok.halaman} halaman)</LinkButton>
              {dok.versi !== r.versiAktif || dok.status !== "menunggu_ttd" ? (
                <Alert tone="warn">Dokumen versi ini tidak lagi menunggu tanda tangan.</Alert>
              ) : s.status === "signed" ? (
                <Alert tone="success">Anda sudah menandatangani pada {fmtWaktu(s.signedAt!)}.</Alert>
              ) : s.status === "rejected" ? (
                <Alert tone="warn">Anda sudah menolak dokumen ini.</Alert>
              ) : (
                <div className="space-y-3">
                  <PosisiTtd
                    rapatId={String(r._id)}
                    signerId={String(s._id)}
                    pdfUrl={`/api/rapat/${String(r._id)}/pdf?versi=${dok.versi}&jenis=draft`}
                    awal={posisiSigner(s as never, dok.kotak as Record<string, Kotak>)}
                    terkunci={!!s.posisiTerkunci}
                    nama={s.nama}
                    jabatan={s.jabatan ?? ""}
                    bolehAtur
                    oleh={s.posisiOleh}
                  />
                  <SignBox rapatId={String(r._id)} token={token} nama={u.nama} peran={s.peran === "penyetuju" ? "Penyetuju (Disetujui oleh)" : "Notulis (Dibuat oleh)"} terkunci={!!s.posisiTerkunci} />
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span><Badge tone={s.status === "signed" ? "green" : s.status === "rejected" ? "red" : "amber"}>{s.status === "signed" ? "Sudah ditandatangani" : s.status === "rejected" ? "Ditolak" : "Menunggu"}</Badge></span>
                <Link className="tautan inline-flex min-h-11 items-center" href={`/rapat/${String(r._id)}/finalisasi`}>Lihat status dokumen</Link>
              </div>
            </>
          )}
        </div>
      </div>
    </BingkaiPublik>
  );
}
