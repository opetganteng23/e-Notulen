"use client";
// Port dari views/place-signature.ejs AILO E-Sign: seret kotak TTD di atas pratinjau PDF, atur ukuran
// (selalu persegi), pilih halaman, lalu "Kunci posisi". Setelah terkunci baru bisa menandatangani,
// dan stempel QR dibubuhkan tepat di kotak itu.
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { api } from "@/lib/api-client";

const FRAME_WIDTH = 794;
const FRAME_HEIGHT = 1123;
const MIN = 80;
const MAX = 300;
type Pos = { page: number; posX: number; posY: number; size: number };
type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage> };
type PdfPage = { getViewport: (o: { scale: number }) => { width: number; height: number }; render: (o: { canvas: HTMLCanvasElement; viewport: unknown }) => { promise: Promise<void> } };

const tanggalContoh = () => new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

export function PosisiTtd({
  rapatId,
  signerId,
  pdfUrl,
  awal,
  terkunci,
  nama,
  jabatan,
  bolehAtur,
  atasNama,
  oleh,
}: {
  rapatId: string;
  signerId: string;
  pdfUrl: string;
  awal: Pos;
  terkunci: boolean;
  nama: string;
  jabatan: string;
  bolehAtur: boolean;
  atasNama?: boolean;
  oleh?: string | null;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [pos, setPos] = useState<Pos>(awal);
  const [jml, setJml] = useState(1);
  const [skala, setSkala] = useState(1);
  const [status, setStatus] = useState("Memuat pratinjau dokumen...");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const docRef = useRef<PdfDoc | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ mode: "geser" | "ubah"; sx: number; sy: number; ox: number; oy: number; os: number } | null>(null);

  const render = useCallback(async (n: number) => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;
    const page = await doc.getPage(Math.max(1, Math.min(n, doc.numPages)));
    const vp1 = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(FRAME_WIDTH / vp1.width, FRAME_HEIGHT / vp1.height) });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;
    setStatus("");
  }, []);

  useEffect(() => {
    if (!buka) return;
    let batal = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs"; // disalin oleh scripts/salin-pdf-worker.mjs
        const doc = (await pdfjs.getDocument({ url: pdfUrl, withCredentials: true }).promise) as unknown as PdfDoc;
        if (batal) return;
        docRef.current = doc;
        setJml(doc.numPages);
        await render(pos.page);
      } catch (e) {
        console.error(e);
        setStatus("Gagal memuat pratinjau dokumen.");
      }
    })();
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka, pdfUrl]);

  useEffect(() => {
    if (!buka) return;
    const fit = () => setSkala(Math.min(1, (wrapRef.current?.clientWidth ?? FRAME_WIDTH) / FRAME_WIDTH));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [buka]);

  useEffect(() => {
    const titik = (e: MouseEvent | TouchEvent) => ("touches" in e ? e.touches[0] : e);
    const move = (e: MouseEvent | TouchEvent) => {
      const d = drag.current;
      if (!d) return;
      e.preventDefault();
      const p = titik(e);
      const dx = (p.clientX - d.sx) / skala;
      const dy = (p.clientY - d.sy) / skala;
      setPos((q) => {
        if (d.mode === "geser") return { ...q, posX: Math.max(0, Math.min(d.ox + dx, FRAME_WIDTH - q.size)), posY: Math.max(0, Math.min(d.oy + dy, FRAME_HEIGHT - q.size)) };
        const maks = Math.min(FRAME_WIDTH - q.posX, FRAME_HEIGHT - q.posY, MAX);
        return { ...q, size: Math.round(Math.max(MIN, Math.min(maks, d.os + (dx + dy) / 2))) };
      });
    };
    const end = () => (drag.current = null);
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", end);
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", end);
    return () => {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", end);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", end);
    };
  }, [skala]);

  function mulai(mode: "geser" | "ubah", e: React.MouseEvent | React.TouchEvent) {
    e.stopPropagation();
    const p = "touches" in e ? e.touches[0] : e;
    drag.current = { mode, sx: p.clientX, sy: p.clientY, ox: pos.posX, oy: pos.posY, os: pos.size };
  }

  async function kirim(aksi: "kunci" | "buka") {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/rapat/${rapatId}/ttd/posisi`, { method: "POST", json: { signerId, aksi, posisi: aksi === "kunci" ? { ...pos, posX: Math.round(pos.posX), posY: Math.round(pos.posY) } : null } });
      setBuka(false);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (terkunci && !buka) {
    return (
      <div className="space-y-2">
        <Alert tone="success">Posisi tanda tangan {atasNama ? `${nama} ` : ""}terkunci di halaman {awal.page}{oleh ? ` (oleh ${oleh})` : ""}.</Alert>
        {bolehAtur && <Button variant="ghost" disabled={busy} onClick={() => kirim("buka")}>Buka kunci &amp; ubah posisi</Button>}
        {err && <Alert tone="error">{err}</Alert>}
      </div>
    );
  }
  if (!buka) {
    return bolehAtur ? (
      <div className="space-y-2">
        <Alert tone="warn">Langkah 1: atur dan kunci posisi kotak tanda tangan{atasNama ? ` untuk ${nama}` : ""} sebelum menandatangani.</Alert>
        <Button variant="secondary" className="w-full" onClick={() => setBuka(true)}>Atur posisi tanda tangan{atasNama ? ` ${nama}` : ""}</Button>
      </div>
    ) : (
      <p className="text-xs text-slate-500">Posisi tanda tangan {nama} belum dikunci.</p>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 p-2 sm:p-6" role="dialog" aria-modal="true" aria-label="Atur posisi tanda tangan">
      <div className="mx-auto max-w-[860px] space-y-3 rounded-2xl bg-white p-3 shadow-xl sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-bold">Atur posisi tanda tangan</h2>
            <p className="text-xs text-slate-600">Seret kotak ke posisi yang diinginkan untuk <b>{nama}</b>, atur ukurannya, lalu kunci. Stempel QR akan dibubuhkan tepat di kotak ini saat menandatangani.</p>
          </div>
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-md hover:bg-slate-100" onClick={() => setBuka(false)} aria-label="Tutup"><Ikon nama="tutup" size={20} /></button>
        </div>
        {err && <Alert tone="error">{err}</Alert>}
        <div ref={wrapRef} className="overflow-hidden rounded border border-slate-200 bg-slate-100" style={{ height: FRAME_HEIGHT * skala }}>
          <div className="relative origin-top-left bg-white" style={{ width: FRAME_WIDTH, height: FRAME_HEIGHT, transform: `scale(${skala})` }}>
            <canvas ref={canvasRef} className="block" />
            {status && <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">{status}</div>}
            <div
              onMouseDown={(e) => mulai("geser", e)}
              onTouchStart={(e) => mulai("geser", e)}
              className="absolute flex cursor-move select-none flex-col items-center justify-between border-2 border-dashed border-aksen bg-blue-50/70 p-1 text-center text-blue-900"
              style={{ left: pos.posX, top: pos.posY, width: pos.size, height: pos.size, touchAction: "none" }}
            >
              <div style={{ fontSize: Math.max(7, pos.size * 0.05) }}>{tanggalContoh()}</div>
              <div className="flex flex-1 items-center justify-center"><div className="aspect-square h-[55%] border border-brand bg-[repeating-linear-gradient(45deg,#00495a_0_3px,transparent_3px_6px)] opacity-60" /></div>
              <div className="w-[90%] border-t border-blue-900" />
              <div className="font-semibold leading-tight" style={{ fontSize: Math.max(8, pos.size * 0.06) }}>{nama}</div>
              {jabatan && <div className="leading-tight" style={{ fontSize: Math.max(7, pos.size * 0.05) }}>{jabatan}</div>}
              <span onMouseDown={(e) => mulai("ubah", e)} onTouchStart={(e) => mulai("ubah", e)} className="absolute -bottom-1.5 -right-1.5 h-4 w-4 cursor-nwse-resize rounded-sm border-2 border-white bg-aksen" aria-label="Ubah ukuran" />
            </div>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Halaman (1-{jml})</span>
            <input type="number" min={1} max={jml} className="field-input" value={pos.page} onChange={(e) => { const n = Math.max(1, Math.min(jml, Number(e.target.value) || 1)); setPos({ ...pos, page: n }); render(n); }} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Ukuran kotak: {pos.size}×{pos.size}px <span className="font-normal text-slate-500">(selalu persegi)</span></span>
            <input type="range" min={MIN} max={MAX} value={pos.size} className="h-11 w-full accent-brand" onChange={(e) => { const s = Number(e.target.value); setPos({ ...pos, size: s, posX: Math.min(pos.posX, FRAME_WIDTH - s), posY: Math.min(pos.posY, FRAME_HEIGHT - s) }); }} />
          </label>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" disabled={busy || !!status} onClick={() => kirim("kunci")}>{busy ? "Menyimpan..." : `Kunci posisi${atasNama ? ` untuk ${nama}` : ""}`}</Button>
          <Button variant="ghost" onClick={() => setBuka(false)}>Batal</Button>
        </div>
      </div>
    </div>
  );
}
