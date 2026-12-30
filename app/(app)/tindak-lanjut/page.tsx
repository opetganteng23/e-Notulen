import Link from "next/link";
import { punya, requirePageUser } from "@/lib/auth";
import { Rapat, TindakLanjut, User, poinOf } from "@/models";
import { PilihKirim } from "@/components/PilihKirim";
import { Ikon } from "@/components/icons";
import { Avatar, Cincin, LingkarHari, LinkButton, PageHeader, PoinBadge, Sorotan, cx } from "@/components/ui";
import { STATUS_POIN, labelPoin } from "@/lib/klasifikasi";
import { scopeRapat } from "@/lib/rapat";
import { KELOMPOK_TENGGAT, kelompokTenggat, statusTerkini } from "@/lib/tindak";
import { fmtTanggalPendek, fmtWaktu, sisaHari } from "@/lib/time";
import { UpdateTL } from "./UpdateTL";

export const metadata = { title: "Tindak lanjut" };

type SP = { status?: string; saya?: string; pic?: string; tenggat?: string; q?: string };

export default async function TindakLanjutPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requirePageUser();
  const sp = await searchParams;
  const scope = await scopeRapat(u);
  const rapat = await Rapat.find({ ...scope, status: { $in: ["menunggu_ttd", "closed"] } }, { namaRtm: 1, mulai: 1, poin: 1, notulisId: 1, unitId: 1 }).sort({ mulai: -1 }).limit(200).lean();
  const semua = rapat.flatMap((r) => poinOf(r).map((p) => ({ r, p })));
  const poinIds = semua.map((x) => x.p._id);
  const [st, users, riwayat] = await Promise.all([
    statusTerkini(poinIds),
    User.find({ _id: { $in: semua.map((x) => x.p.pic?.userId).filter(Boolean) } }, { nama: 1 }).lean(),
    TindakLanjut.find({ poinId: { $in: poinIds } }).sort({ createdAt: -1 }).lean(),
  ]);
  const riwayatPer = new Map<string, typeof riwayat>();
  for (const t of riwayat) {
    const k = String(t.poinId);
    riwayatPer.set(k, [...(riwayatPer.get(k) ?? []), t]);
  }
  const all = semua.map(({ r, p }) => {
    const t = st.get(String(p._id));
    const pic = p.pic?.userId ? users.find((x) => String(x._id) === String(p.pic!.userId))?.nama ?? "" : p.pic?.nama ?? "";
    const status = t?.status ?? p.status ?? "Open";
    return { r, p, status, kel: kelompokTenggat(p.target, status), catatan: t?.catatan ?? "", pic, picKey: p.pic?.userId ? `u:${p.pic.userId}` : pic ? `n:${pic.trim().toLowerCase()}` : "" };
  });
  const daftarPic = [...new Map(all.filter((x) => x.picKey).map((x) => [x.picKey, x.pic])).entries()].sort((a, b) => a[1].localeCompare(b[1], "id"));
  // Filter orang, status, dan kata kunci dulu; angka per tenggat dihitung dari hasilnya
  const kata = (sp.q ?? "").trim().toLowerCase();
  const dasar = all
    .filter((x) => !sp.status || x.status === sp.status)
    .filter((x) => !sp.saya || String(x.p.pic?.userId) === u.id)
    .filter((x) => !sp.pic || x.picKey === sp.pic)
    .filter((x) => !kata || [x.p.topik, x.p.rencanaTindakan, x.r.namaRtm].some((t) => (t ?? "").toLowerCase().includes(kata)));
  const n = (k: string) => dasar.filter((x) => x.kel === k).length;
  const tenggat = KELOMPOK_TENGGAT.some((t) => t.k === sp.tenggat) ? sp.tenggat : undefined;
  const grup = KELOMPOK_TENGGAT.filter((g) => !tenggat || g.k === tenggat)
    .map((g) => ({ ...g, rows: dasar.filter((x) => x.kel === g.k).sort((a, b) => +new Date(a.p.target ?? 8.64e15) - +new Date(b.p.target ?? 8.64e15)) }))
    .filter((g) => g.rows.length);
  const aktifFilter = !!(sp.status || sp.saya || sp.pic || tenggat || kata);
  const url = (ubah: Partial<SP>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...ubah })) if (v) q.set(k, v);
    return `/tindak-lanjut${q.size ? `?${q}` : ""}`;
  };

  const baris = ({ r, p, status, catatan, pic }: (typeof all)[number]) => {
    const bisa = String(p.pic?.userId) === u.id || String(r.notulisId) === u.id || (punya(u, "admin") && String(r.unitId) === u.unitId);
    const hist = riwayatPer.get(String(p._id)) ?? [];
    const nBukti = hist.filter((h) => h.buktiKey).length;
    return (
      <li key={String(p._id)} className="flex gap-3.5 px-4 py-3 sm:px-5">
        {status === "Selesai" ? <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-800"><Ikon nama="centang" size={22} /></span> : <LingkarHari hari={p.target ? sisaHari(p.target) : null} />}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-[min(100%,14rem)] flex-1">
            <div className="break-words text-[15px] font-semibold leading-snug text-slate-900">{p.topik || "(tanpa topik)"}</div>
            {p.rencanaTindakan && <p className="break-words text-sm">{p.rencanaTindakan}</p>}
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-slate-500">
              {pic ? <span className="inline-flex items-center gap-1.5"><Avatar nama={pic} className="h-6! w-6! text-[10px]!" />{String(p.pic?.userId) === u.id ? "Saya" : pic}</span> : <span className="font-semibold text-aksen-teks">Belum ada PIC</span>}
              {p.target && <span>Target {fmtTanggalPendek(p.target)}</span>}
              <Link className="inline-flex min-h-8 items-center hover:text-link hover:underline" href={`/rapat/${r._id}`}>{r.namaRtm}</Link>
            </div>
            {catatan && <p className="mt-0.5 break-words text-[13px]">Catatan terakhir: {catatan}</p>}
            {hist.length > 0 && (
              <details className="text-[13px]">
                <summary className="inline-flex min-h-9 cursor-pointer items-center font-semibold text-link hover:underline">Riwayat ({hist.length})</summary>
                <ol className="mb-1 space-y-1.5 border-l-2 border-dashed border-[#f3a878] pl-3">
                  {hist.map((h) => (
                    <li key={String(h._id)} className="break-words">
                      <b className="font-semibold text-slate-900">{labelPoin(h.status)}</b> oleh {h.oleh}, {fmtWaktu(h.createdAt)}
                      {h.catatan && <span className="block">{h.catatan}</span>}
                      {h.buktiKey && <a className="tautan block" href={`/api/file/bukti/${h._id}`} target="_blank" rel="noopener">{h.buktiNama || "Buka bukti"}</a>}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </div>
          <div className="flex items-center gap-3">
            <PoinBadge status={status} />
            {nBukti > 0 && <span className="inline-flex items-center gap-1 text-[13px]" title={`${nBukti} bukti`}><Ikon nama="lampiran" size={16} />{nBukti}<span className="sr-only"> bukti</span></span>}
          </div>
          {bisa && <UpdateTL rapatId={String(r._id)} poinId={String(p._id)} status={status} judul={p.topik || "(tanpa topik)"} />}
        </div>
      </li>
    );
  };

  return (
    <div>
      <PageHeader title="Tindak lanjut" subtitle="Semua keputusan rapat yang sudah disetujui, dari semua RTM. Pembaruan di sini tidak mengubah PDF risalah." />
      {all.length > 0 && (
        <Sorotan className="mb-4 grid gap-5 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
          <div className="flex items-center gap-4 lg:border-r lg:border-white/20 lg:pr-7">
            <Cincin gelap nilai={dasar.length ? n("selesai") / dasar.length : 0} teks={`${dasar.length ? Math.round((n("selesai") / dasar.length) * 100) : 0}%`} ukuran={88} />
            <div><b className="block text-lg font-bold text-white">{n("selesai")} dari {dasar.length} selesai</b>{n("lewat")} lewat target</div>
          </div>
          <nav aria-label="Saring menurut tenggat" className="tanpa-bilah -mx-2 grid grid-cols-[repeat(6,minmax(88px,1fr))] overflow-x-auto px-2 py-1">
            {KELOMPOK_TENGGAT.map((g, i) => {
              const pilih = tenggat === g.k;
              return (
                <Link key={g.k} href={url({ tenggat: pilih ? undefined : g.k })} scroll={false} aria-current={pilih ? "true" : undefined} className={cx("relative grid justify-items-center gap-1.5 rounded-md py-1 text-center text-[13px] hover:text-white", pilih && "bg-white/10 font-semibold text-white")}>
                  {i > 0 && <span aria-hidden className="absolute right-1/2 top-7 w-full border-t-2 border-dashed border-[#f3a878]/70" />}
                  <b className={cx("relative z-10 grid h-12 w-12 place-items-center rounded-full text-lg", !n(g.k) ? "border border-white/45 bg-brand text-di-gelap" : g.k === "lewat" ? "bg-[#ffd9d6] text-red-700" : g.k === "7" ? "bg-aksen text-aksen-tinta" : g.k === "selesai" ? "bg-emerald-100 text-emerald-800" : "border border-white/45 bg-brand text-white")}>{n(g.k)}</b>
                  {g.l}
                </Link>
              );
            })}
          </nav>
        </Sorotan>
      )}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <form method="get" className="grid grid-cols-2 gap-2.5 border-b border-slate-200 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_auto_12rem_11rem]">
          {tenggat && <input type="hidden" name="tenggat" value={tenggat} />}
          {sp.saya && <input type="hidden" name="saya" value="1" />}
          <div className="relative col-span-2 lg:col-span-1">
            <input type="search" name="q" defaultValue={sp.q} aria-label="Cari tugas atau rapat" placeholder="Cari tugas atau rapat" className="field-input" style={{ paddingRight: "3rem" }} />
            <button className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 hover:text-link" aria-label="Cari"><Ikon nama="cari" size={20} /></button>
          </div>
          <div className="col-span-2 flex rounded-lg border border-field p-[3px] lg:col-span-1" role="group" aria-label="Pemilik tugas">
            {[{ l: "Semua", on: !sp.saya, v: undefined }, { l: "Tugas saya", on: !!sp.saya, v: "1" }].map((x) => <Link key={x.l} href={url({ saya: x.v })} scroll={false} aria-current={x.on ? "true" : undefined} className={cx("flex min-h-9 flex-1 items-center justify-center whitespace-nowrap rounded-[9px] px-3.5 text-sm font-semibold", x.on ? "bg-brand text-white" : "hover:bg-slate-100")}>{x.l}</Link>)}
          </div>
          <PilihKirim name="pic" aria-label="PIC" defaultValue={sp.pic ?? ""} className="field-input"><option value="">Semua PIC</option>{daftarPic.map(([k, nama]) => <option key={k} value={k}>{nama}</option>)}</PilihKirim>
          <PilihKirim name="status" aria-label="Status" defaultValue={sp.status ?? ""} className="field-input"><option value="">Semua status</option>{STATUS_POIN.map((x) => <option key={x} value={x}>{labelPoin(x)}</option>)}</PilihKirim>
        </form>
        {!grup.length ? (
          <div className="px-5 py-9 text-center text-sm">
            <b className="block text-base text-slate-900">{aktifFilter ? "Tidak ada tugas yang cocok" : "Belum ada tindak lanjut"}</b>
            <p className="mx-auto mt-1 max-w-xl">Poin muncul di sini setelah risalah disetujui.{(sp.saya || sp.pic) && " Poin yang belum diberi PIC tidak ikut tersaring; minta notulis mengisi kolom PIC di notulensi."}</p>
            {aktifFilter && <LinkButton href="/tindak-lanjut" variant="secondary" className="mt-3.5">Tampilkan semua</LinkButton>}
          </div>
        ) : (
          grup.map((g) => {
            const judul = <><b className={cx("font-bold", g.k === "lewat" ? "text-red-700" : "text-slate-900")}>{g.judul}</b> <span className="text-slate-500">{g.rows.length}</span></>;
            const isi = <ul className="divide-y divide-slate-200 border-b border-slate-200">{g.rows.map(baris)}</ul>;
            // Yang sudah selesai dilipat agar tugas aktif tetap di depan
            return g.k === "selesai" && !tenggat && !sp.status ? (
              <details key={g.k}><summary className="flex min-h-14 cursor-pointer items-center px-4 text-sm font-semibold text-link hover:underline sm:px-5">Lihat {g.rows.length} yang sudah selesai</summary><div className="border-t border-slate-200">{isi}</div></details>
            ) : (
              <div key={g.k}><h2 className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm sm:px-5">{judul}</h2>{isi}</div>
            );
          })
        )}
      </section>
    </div>
  );
}
