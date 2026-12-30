"use client";
import { Ikon } from "@/components/icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, cx } from "@/components/ui";
import { api } from "@/lib/api-client";

type L = { id: string; jenis: string; namaFile: string; mime: string; ukuran: number; caption: string; urutan: number };

const isHeic = (f: File) => /image\/hei[cf]/i.test(f.type) || /\.(heic|heif)$/i.test(f.name);

function muatGambar(blob: Blob): Promise<HTMLImageElement & { _url: string }> {
  const url = URL.createObjectURL(blob);
  return new Promise((res, rej) => {
    const i = new Image() as HTMLImageElement & { _url: string };
    i._url = url;
    i.onload = () => res(i);
    i.onerror = () => {
      URL.revokeObjectURL(url);
      rej(new Error("gagal dibaca"));
    };
    i.src = url;
  });
}

/**
 * Kompres foto di browser: sisi panjang 1600 px, JPEG 80% (NFR-6).
 * HEIC/HEIF (foto iPhone): Safari membacanya langsung; di Chrome/Edge/Firefox laptop dikonversi dulu
 * dengan libheif (paket heic-to, dimuat hanya saat ada file HEIC) sehingga server tetap menerima JPEG.
 */
async function kompres(file: File, onInfo?: (s: string) => void): Promise<Blob> {
  let img: HTMLImageElement & { _url: string };
  try {
    img = await muatGambar(file);
  } catch {
    if (!isHeic(file)) throw new Error(`Format foto ${file.name} tidak didukung browser ini. Ubah ke JPG/PNG dulu.`);
    onInfo?.(`Mengonversi HEIC ${file.name}...`);
    try {
      const { heicTo } = await import("heic-to");
      const jpg = await heicTo({ blob: file, type: "image/jpeg", quality: 0.92 });
      img = await muatGambar(jpg);
    } catch {
      throw new Error(`Foto HEIC ${file.name} gagal dikonversi. Coba ekspor ke JPG dari galeri, atau unggah dari Safari/iPhone.`);
    }
  }
  try {
    const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Gagal kompres"))), "image/jpeg", 0.8));
  } finally {
    URL.revokeObjectURL(img._url);
  }
}

/** Batas unggah server (body Vercel 4,5 MB); dicek di browser agar pesannya jelas (BUG-P2-003). */
const MAKS_BYTE = 4 * 1024 * 1024;

/** 36 KB, 1,25 MB: ukuran kecil tidak lagi tampil "0.0 MB" (BUG-P1-004). */
export function fmtUkuran(b: number) {
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024)).toLocaleString("id-ID")} KB`;
  return `${(b / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 2 })} MB`;
}

export function FotoPanel({ rapatId, editable, zoom, jumlahFotoAwal }: { rapatId: string; editable: boolean; zoom: boolean; jumlahFotoAwal: number }) {
  const router = useRouter();
  const dikenal = useRef(jumlahFotoAwal);
  const [list, setList] = useState<L[]>([]);
  const [err, setErr] = useState("");
  const [progres, setProgres] = useState("");
  const [drag, setDrag] = useState<string | null>(null);

  const muat = useCallback(async () => {
    const r = await api<{ list: L[] }>(`/api/rapat/${rapatId}/lampiran`);
    setList(r.list);
    // BUG-P1-003: label tab "Foto (n)" dirender server; segarkan bila jumlah berubah.
    const n = r.list.filter((x) => x.jenis === "foto").length;
    if (n !== dikenal.current) {
      dikenal.current = n;
      router.refresh();
    }
  }, [rapatId, router]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    muat().catch((e) => setErr(e.message));
  }, [muat]);

  async function unggah(files: FileList | null, jenis: "foto" | "materi") {
    if (!files?.length) return;
    setErr("");
    const arr = Array.from(files);
    const gagal: string[] = [];
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i];
      setProgres(`Mengunggah ${i + 1} dari ${arr.length}...`);
      try {
        const fd = new FormData();
        fd.set("jenis", jenis);
        if (jenis === "foto") {
          const b = await kompres(f, setProgres);
          if (b.size > MAKS_BYTE) throw new Error(`setelah dikompres masih ${fmtUkuran(b.size)}, melebihi batas maks. 4 MB.`);
          fd.set("file", new File([b], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }));
        } else {
          if (f.size > MAKS_BYTE) throw new Error(`ukuran ${fmtUkuran(f.size)} melebihi batas maks. 4 MB per file. Perkecil atau pisah file PDF dulu.`);
          fd.set("file", f);
        }
        const res = await fetch(`/api/rapat/${rapatId}/lampiran`, { method: "POST", body: fd });
        if (res.status === 413) throw new Error("file terlalu besar, maks. 4 MB per file.");
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Gagal unggah (HTTP ${res.status}).`);
      } catch (e) {
        gagal.push(`${f.name}: ${(e as Error).message}`);
      }
    }
    if (gagal.length) setErr(gagal.join(" "));
    setProgres("");
    muat();
  }
  async function caption(id: string, c: string) {
    await api(`/api/rapat/${rapatId}/lampiran/${id}`, { method: "PATCH", json: { caption: c } }).catch((e) => setErr(e.message));
  }
  async function hapus(id: string) {
    await api(`/api/rapat/${rapatId}/lampiran/${id}`, { method: "DELETE" }).catch((e) => setErr(e.message));
    muat();
  }
  async function simpanUrutan(baru: L[]) {
    setList((cur) => [...baru, ...cur.filter((x) => x.jenis !== "foto")]);
    await api(`/api/rapat/${rapatId}/lampiran`, { method: "PUT", json: { urutan: baru.map((x) => x.id) } }).catch((e) => setErr(e.message));
  }
  const foto = list.filter((x) => x.jenis === "foto");
  const materi = list.filter((x) => x.jenis === "materi");
  const geser = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= foto.length) return;
    const n = [...foto];
    [n[i], n[j]] = [n[j], n[i]];
    simpanUrutan(n);
  };
  function drop(target: string) {
    if (!drag || drag === target) return;
    const n = [...foto];
    const from = n.findIndex((x) => x.id === drag);
    const to = n.findIndex((x) => x.id === target);
    const [m] = n.splice(from, 1);
    n.splice(to, 0, m);
    setDrag(null);
    simpanUrutan(n);
  }

  return (
    <div className="@container space-y-5">
      {err && <Alert tone="error">{err}</Alert>}
      {zoom && <Alert>Rapat Zoom: unggah tangkapan layar galeri peserta sebagai bukti foto.</Alert>}
      {editable && (
        <div className="grid gap-2 @md:grid-cols-2">
          <label className="flex cursor-pointer flex-col items-center justify-center min-h-28 rounded-xl border border-dashed border-field bg-white p-4 focus-within:outline-3 focus-within:outline-aksen text-center text-sm hover:border-brand">
            <Ikon nama="foto" size={28} className="mb-1 text-brand" />
            <span className="font-semibold text-slate-800">Ambil atau pilih foto</span>
            <span className="text-xs text-slate-500">JPG, PNG, atau HEIC, bisa banyak sekaligus</span>
            <input type="file" accept="image/*,.heic,.heif" multiple className="sr-only" onChange={(e) => { unggah(e.target.files, "foto"); e.target.value = ""; }} />
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center min-h-28 rounded-xl border border-dashed border-field bg-white p-4 focus-within:outline-3 focus-within:outline-aksen text-center text-sm hover:border-brand">
            <Ikon nama="berkas" size={28} className="mb-1 text-brand" />
            <span className="font-semibold text-slate-800">Unggah materi PDF atau PPT</span>
            <span className="text-xs text-slate-500">Maksimal 4 MB per file. PDF ikut di risalah.</span>
            <input type="file" accept=".pdf,.ppt,.pptx,application/pdf" multiple className="sr-only" onChange={(e) => { unggah(e.target.files, "materi"); e.target.value = ""; }} />
          </label>
        </div>
      )}
      {progres && <p className="text-sm text-slate-600" aria-live="polite">{progres}</p>}
      <div>
        <h3 className="mb-2 text-[15px] font-bold">Foto kegiatan ({foto.length})</h3>
        {!foto.length ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm">Belum ada foto. Perlu minimal 1 foto sebelum dikirim untuk ditinjau.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @2xl:grid-cols-3 @5xl:grid-cols-4">
            {foto.map((f, i) => (
              <li
                key={f.id}
                draggable={editable}
                onDragStart={() => setDrag(f.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => drop(f.id)}
                className={cx("overflow-hidden rounded-xl border bg-white", drag === f.id ? "border-brand opacity-60" : "border-slate-200")}
              >
                <img src={`/api/file/lampiran/${f.id}`} alt={f.caption || `Foto ${i + 1}`} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                <div className="space-y-2 p-2">
                  <input className="field-input" placeholder={`Caption foto ${i + 1}`} defaultValue={f.caption} disabled={!editable} onBlur={(e) => e.target.value !== f.caption && caption(f.id, e.target.value)} />
                  {editable && (
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex gap-1">
                        <button className="flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-slate-100" onClick={() => geser(i, -1)} aria-label="Geser ke kiri"><Ikon nama="kembali" size={16} /></button>
                        <button className="flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-slate-100" onClick={() => geser(i, 1)} aria-label="Geser ke kanan"><Ikon nama="kembali" size={16} className="rotate-180" /></button>
                      </div>
                      <button className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 font-medium text-red-700 hover:bg-red-50" onClick={() => hapus(f.id)}><Ikon nama="hapus" size={16} />Hapus</button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <h3 className="mb-2 text-[15px] font-bold">Materi ({materi.length})</h3>
        {!materi.length ? (
          <p className="text-sm text-slate-500">Belum ada materi.</p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white text-sm">
            {materi.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 p-3">
                <a href={`/api/file/lampiran/${m.id}`} target="_blank" className="min-w-0 truncate font-semibold text-link hover:underline" rel="noreferrer">{m.namaFile}</a>
                <span className="flex shrink-0 items-center gap-3 text-xs text-slate-500">{fmtUkuran(m.ukuran)}{editable && <button className="inline-flex min-h-11 items-center rounded-md px-3 font-medium text-red-700 hover:bg-red-50" onClick={() => hapus(m.id)}>Hapus</button>}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
