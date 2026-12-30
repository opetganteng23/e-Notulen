import { LABEL_STATUS, type StatusRapat } from "@/lib/klasifikasi";
import { notFound } from "next/navigation";
import { Types } from "@/lib/odm";
import { requirePageUser } from "@/lib/auth";
import { DokumenFinal, Log, Rapat } from "@/models";
import { Alert, Badge, Card, LinkButton, PageHeader, Sorotan } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { Stepper } from "@/components/rapat/Stepper";
import { BukaRevisi, ProsesUlang, SignBox, UploadTtd, VerifikasiUpload } from "@/components/final/FinalActions";
import { PosisiTtd } from "@/components/final/PosisiTtd";
import { posisiSigner } from "@/lib/sign/flow";
import type { Kotak, Posisi } from "@/lib/sign/stamp";
import { bolehDataPribadi, bolehEdit, bolehLihat, isAdminUnit } from "@/lib/rapat";
import { fmtWaktu } from "@/lib/time";

export const metadata = { title: "Finalisasi" };

type Signer = { _id: unknown; peran: string; userId: unknown; nama: string; jabatan: string; status: string; signedAt?: Date; alasanTolak?: string; posisi?: Posisi | null; posisiTerkunci?: boolean; posisiOleh?: string | null };

export default async function Finalisasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requirePageUser(undefined, `/rapat/${id}/finalisasi`);
  if (!Types.ObjectId.isValid(id)) notFound();
  const r = await Rapat.findById(id).lean();
  if (!r || !(await bolehLihat(u, r))) notFound();
  const [doks, logs] = await Promise.all([
    DokumenFinal.find({ rapatId: r._id }).sort({ versi: -1 }).lean(),
    Log.find({ rapatId: r._id }).sort({ at: -1 }).limit(30).lean(),
  ]);
  const dok = doks.find((d) => d.versi === r.versiAktif);
  const signers = (dok?.signers ?? []) as unknown as Signer[];
  const saya = signers.find((s) => String(s.userId) === u.id && s.status === "pending");
  const bolehPdf = bolehDataPribadi(u, r); // NFR-4: PDF memuat NIP & TTD peserta
  const pdfUrl = (versi: number, jenis = "final", dl = false) => `/api/rapat/${id}/pdf?versi=${versi}&jenis=${jenis}${dl ? "&dl=1" : ""}`;

  return (
    <div>
      <PageHeader back={{ href: `/rapat/${id}`, label: r.namaRtm }} title="Tanda tangan dan arsip" subtitle={dok ? `${dok.nomorDokumen} · versi ${dok.versi} · ${dok.halaman} halaman` : undefined} />
      <Sorotan className="mb-4"><Stepper status={r.status} /></Sorotan>
      {!dok ? (
        <Alert>PDF final dibuat otomatis setelah penyetuju menyetujui notulensi. Status saat ini: {LABEL_STATUS[r.status as StatusRapat] ?? r.status}.</Alert>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          <Card title="Dokumen">
            <div className="space-y-3 text-sm">
              <div className="rounded-md bg-slate-50 p-3">
                <div className="font-semibold">{dok.nomorDokumen} · v{dok.versi}</div>
                <div className="text-xs text-slate-600">Notulensi, daftar hadir ({dok.snapshot?.hadir?.length ?? 0}), rekap survei, foto ({dok.snapshot?.foto?.length ?? 0}), area tanda tangan</div>
                <div className="mt-1 break-all text-[11px] text-slate-500">Sidik jari sebelum tanda tangan (SHA-256): {dok.hashDraft}</div>
              </div>
              <div className="flex flex-col gap-2">
                {bolehPdf ? (
                  <>
                    <LinkButton href={pdfUrl(dok.versi, "draft")} target="_blank" variant="secondary">Lihat PDF tanpa tanda tangan</LinkButton>
                    {dok.pdfFinalKey && <LinkButton href={pdfUrl(dok.versi, "final", true)}><Ikon nama="unduh" size={18} />Unduh PDF bertanda tangan</LinkButton>}
                  </>
                ) : (
                  <Alert>PDF risalah memuat NIP dan tanda tangan peserta, jadi hanya bisa dibuka admin, notulis, penyetuju, dan auditor. Status tugas Anda ada di halaman Tindak lanjut; keaslian dokumen bisa dicek di halaman verifikasi publik.</Alert>
                )}
                <LinkButton href={`/verify/${dok.kodeVerifikasi}`} target="_blank" variant="ghost">Halaman verifikasi publik</LinkButton>
              </div>
              {dok.hashFinal && <div className="break-all text-[11px] text-slate-500">Sidik jari PDF final (SHA-256): {dok.hashFinal}</div>}
            </div>
          </Card>
          <Card title="Tanda tangan">
            <ul className="mb-3 space-y-2 text-sm">
              {signers.map((s) => (
                <li key={String(s._id)} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 p-3">
                  <div><div className="font-medium">{s.peran === "penyetuju" ? "Disetujui oleh" : "Dibuat oleh"}: {s.nama}</div><div className="text-xs text-slate-500">{s.jabatan}{s.signedAt && ` · ${fmtWaktu(s.signedAt)}`}{s.alasanTolak && ` · ditolak: ${s.alasanTolak}`}</div></div>
                  <Badge tone={s.status === "signed" ? "green" : s.status === "rejected" ? "red" : "amber"}>{s.status === "signed" ? "Sudah" : s.status === "rejected" ? "Ditolak" : s.posisiTerkunci ? "Posisi terkunci" : "Menunggu"}</Badge>
                  {r.status === "menunggu_ttd" && s.status === "pending" && (String(s.userId) === u.id || bolehEdit(u, r)) && (
                    <div className="basis-full">
                      <PosisiTtd
                        rapatId={id}
                        signerId={String(s._id)}
                        pdfUrl={pdfUrl(dok.versi, "draft")}
                        awal={posisiSigner(s as never, dok.kotak as Record<string, Kotak>)}
                        terkunci={!!s.posisiTerkunci}
                        nama={s.nama}
                        jabatan={s.jabatan}
                        bolehAtur
                        atasNama={String(s.userId) !== u.id}
                        oleh={s.posisiOleh}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {r.status === "menunggu_ttd" && saya && <SignBox rapatId={id} nama={u.nama} peran={saya.peran === "penyetuju" ? "Penyetuju" : "Notulis"} terkunci={!!(saya as Signer).posisiTerkunci} />}
            {r.status === "menunggu_ttd" && signers.length > 0 && signers.every((s) => s.status === "signed") && bolehEdit(u, r) && <ProsesUlang rapatId={id} />}
            {r.status === "menunggu_ttd" && !saya && <p className="text-xs text-slate-500">Undangan tanda tangan dikirim lewat email. Penanda tangan juga bisa login dan membuka halaman ini.</p>}
            {r.status === "closed" && dok.sumberFinal === "esign" && <Alert tone="success">Semua tanda tangan lengkap. Rapat selesai otomatis.</Alert>}
          </Card>
          {(r.status === "closed" || bolehEdit(u, r) || dok.uploadTtd) && <Card title={r.status === "closed" ? "Arsip" : "Tanda tangan basah"} className="lg:col-span-2 2xl:col-span-1">
            <div className="space-y-3 text-sm">
              {r.status === "closed" ? (
                <Alert tone="success">Selesai {dok.closedAt && fmtWaktu(dok.closedAt)}{dok.diverifikasiOleh && `, ${dok.diverifikasiOleh}`}. Isi rapat terkunci; perubahan hanya lewat &quot;Buka revisi&quot; oleh admin.</Alert>
              ) : (
                <>
                  <p className="text-slate-600">Pakai ini hanya bila risalah ditandatangani di kertas. Unggah PDF hasil pindai, lalu admin memeriksanya.</p>
                  {dok.uploadTtd?.status === "menunggu_verifikasi" ? (
                    <div className="space-y-2">
                      <div className="rounded-md bg-slate-50 p-2">{bolehPdf ? <a className="text-brand hover:underline" href={pdfUrl(dok.versi, "upload")} target="_blank" rel="noreferrer">{dok.uploadTtd.namaFile}</a> : <span>{dok.uploadTtd.namaFile}</span>}<div className="text-xs text-slate-500">diunggah {dok.uploadTtd.oleh} · {fmtWaktu(dok.uploadTtd.at!)}</div></div>
                      {(() => {
                        const cek = dok.uploadTtd.cek as { status?: string; pesan?: string } | null | undefined;
                        if (cek?.status === "cocok") return <Alert tone="success">Cek otomatis: {cek.pesan} Pastikan TTD lengkap sebelum verifikasi.</Alert>;
                        if (cek?.status === "versi_lain" || cek?.status === "dokumen_lain") return <Alert tone="error">Peringatan: {cek.pesan}</Alert>;
                        return <Alert tone="warn">{cek?.pesan ?? "Periksa manual."} Yang benar: &quot;{dok.nomorDokumen}&quot; versi {dok.versi}, dan TTD lengkap.</Alert>;
                      })()}
                      {isAdminUnit(u, r) ? <VerifikasiUpload rapatId={id} /> : <p className="text-xs text-slate-500">Menunggu verifikasi admin.</p>}
                    </div>
                  ) : (
                    <>
                      {dok.uploadTtd?.status === "ditolak" && <Alert tone="error">File sebelumnya ditolak: {dok.uploadTtd.catatan}</Alert>}
                      {bolehEdit(u, r) && r.status === "menunggu_ttd" && <UploadTtd rapatId={id} />}
                    </>
                  )}
                </>
              )}
              {isAdminUnit(u, r) && ["menunggu_ttd", "closed"].includes(r.status) && <BukaRevisi rapatId={id} />}
            </div>
          </Card>}
        </div>
      )}
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {doks.length > 1 && (
          <Card title="Riwayat versi">
            <ul className="space-y-2 text-sm">
              {doks.map((d) => (
                <li key={String(d._id)} className="flex flex-wrap items-center justify-between gap-2">
                  <span>v{d.versi} · {d.nomorDokumen}</span>
                  <span className="flex items-center gap-2"><Badge tone={d.status === "berlaku" ? "green" : d.status === "menunggu_ttd" ? "amber" : "slate"}>{({ berlaku: "Berlaku", menunggu_ttd: "Menunggu TTD", diganti: "Diganti" } as Record<string, string>)[d.status] ?? d.status.charAt(0).toUpperCase() + d.status.slice(1)}</Badge>{bolehPdf && <a className="text-brand hover:underline" href={pdfUrl(d.versi)} target="_blank" rel="noreferrer">PDF</a>}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title="Log aktivitas">
          <ul className="space-y-2 text-sm">
            {logs.map((l) => (
              <li key={String(l._id)}><span className="text-xs text-slate-500">{fmtWaktu((l as unknown as { at: Date }).at)} · {l.aktor}</span><div>{l.detail || l.aksi}</div></li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
