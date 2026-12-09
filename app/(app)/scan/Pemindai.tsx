"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { Alert, Button } from "@/components/ui";
import { Ikon } from "@/components/icons";

/** Ambil token presensi dari isi QR (tautan /h/<token>) atau dari teks token yang diketik. */
function tokenDari(teks: string) {
  const m = /\/h\/([0-9A-Za-z]{8,32})(?:[/?#]|$)/.exec(teks.trim());
  if (m) return m[1];
  return /^[0-9A-Za-z]{8,32}$/.test(teks.trim()) ? teks.trim() : null;
}

export function Pemindai() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");
  const [manual, setManual] = useState("");

  useEffect(() => {
    let jalan = true;
    let stream: MediaStream | null = null;
    const kanvas = document.createElement("canvas");
    async function mulai() {
      if (!navigator.mediaDevices?.getUserMedia) return setErr("Kamera tidak tersedia di peramban ini. Ketik kode di bawah, atau pakai kamera bawaan HP lalu buka tautannya.");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const ctx = kanvas.getContext("2d", { willReadFrequently: true })!;
        const baca = () => {
          if (!jalan || !video.current) return;
          const v = video.current;
          if (v.videoWidth) {
            const skala = Math.min(1, 640 / v.videoWidth);
            kanvas.width = v.videoWidth * skala;
            kanvas.height = v.videoHeight * skala;
            ctx.drawImage(v, 0, 0, kanvas.width, kanvas.height);
            const img = ctx.getImageData(0, 0, kanvas.width, kanvas.height);
            const hasil = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
            const t = hasil && tokenDari(hasil.data);
            if (t) {
              jalan = false;
              router.push(`/h/${t}`);
              return;
            }
          }
          setTimeout(baca, 150);
        };
        baca();
      } catch {
        setErr("Izin kamera ditolak. Izinkan kamera di pengaturan peramban, atau ketik kode di bawah.");
      }
    }
    mulai();
    return () => {
      jalan = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [router]);

  function buka(e: React.FormEvent) {
    e.preventDefault();
    const t = tokenDari(manual);
    if (!t) return setErr("Kode tidak dikenali. Tempel tautan presensi atau kode 12 karakter di layar rapat.");
    router.push(`/h/${t}`);
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-square w-full overflow-hidden rounded-md bg-slate-900">
        <video ref={video} playsInline muted className="h-full w-full object-cover" />
        <div className="pointer-events-none absolute inset-[14%] border-2 border-white/80" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-black/50 px-3 py-2 text-xs text-white"><Ikon nama="scan" size={16} />Mencari QR presensi</div>
      </div>
      {err && <Alert tone="warn">{err}</Alert>}
      <form onSubmit={buka} className="rounded-md border border-slate-200 bg-white p-4">
        <label className="block text-sm font-medium text-slate-700">Tidak bisa memindai? Ketik kode atau tempel tautan
          <input value={manual} onChange={(e) => setManual(e.target.value)} className="field-input mt-1" placeholder="Kode 12 karakter atau tautan presensi" autoComplete="off" />
        </label>
        <Button type="submit" variant="secondary" className="mt-3 w-full">Buka halaman presensi</Button>
      </form>
    </div>
  );
}
