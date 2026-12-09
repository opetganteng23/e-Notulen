"use client";
import { useEffect, useRef } from "react";

/** Kanvas tanda tangan jari (pointer events). Mengembalikan data URL PNG atau null. */
export function SignaturePad({ onChange }: { onChange: (v: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const kosong = useRef(true);

  useEffect(() => {
    const c = ref.current!;
    const resize = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = r.width * dpr;
      c.height = r.height * dpr;
      const ctx = c.getContext("2d")!;
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#111";
      kosong.current = true;
      onChange(null);
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [onChange]);

  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function down(e: React.PointerEvent) {
    e.preventDefault();
    ref.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = ref.current!.getContext("2d")!;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return;
    const ctx = ref.current!.getContext("2d")!;
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    kosong.current = false;
  }
  function up() {
    if (!drawing.current) return;
    drawing.current = false;
    if (!kosong.current) {
      // Perkecil ke lebar 400 px agar ringan
      const src = ref.current!;
      const s = Math.min(1, 400 / src.width);
      const out = document.createElement("canvas");
      out.width = Math.round(src.width * s);
      out.height = Math.round(src.height * s);
      out.getContext("2d")!.drawImage(src, 0, 0, out.width, out.height);
      onChange(out.toDataURL("image/png"));
    }
  }
  function ulang() {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    kosong.current = true;
    onChange(null);
  }
  return (
    <div>
      <canvas ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className="h-36 w-full touch-none rounded-md border border-dashed border-slate-400 bg-white" aria-label="Area tanda tangan" />
      <div className="mt-1 flex justify-between text-xs text-slate-500">
        <span>Tanda tangan dengan jari di sini</span>
        <button type="button" onClick={ulang} className="font-medium text-brand">Ulangi</button>
      </div>
    </div>
  );
}
