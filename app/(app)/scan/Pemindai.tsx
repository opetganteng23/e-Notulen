"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { Button, Card, Sorotan } from "@/components/ui";
import { Ikon } from "@/components/icons";

/** Ambil token presensi dari isi QR (tautan /h/<token>) atau dari teks token yang diketik. */
function tokenDari(teks: string) {
  const m = /\/h\/([0-9A-Za-z]{8,32})(?:[/?#]|$)/.exec(teks.trim());
  if (m) return m[1];
  return /^[0-9A-Za-z]{8,32}$/.test(teks.trim()) ? teks.trim() : null;
}

export function Pemindai({ children }: { children?: ReactNode }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [kamera, setKamera] = useState<"diam" | "memuat" | "aktif" | "gagal">("diam");
  const [pesanKamera, setPesanKamera] = useState("");
  const [errKode, setErrKode] = useState("");
  const [manual, setManual] = useState("");

  // Izin kamera baru diminta setelah pengguna menekan "Buka kamera"
  const nyala = kamera === "memuat" || kamera === "aktif";
  useEffect(() => {
    if (!nyala) return;
    let jalan = true;
    let stream: MediaStream | null = null;
    const kanvas = document.createElement("canvas");
    async function mulai() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setKamera("gagal");
        setPesanKamera("Kamera tidak tersedia di peramban ini. Ketik kode presensinya, atau pakai kamera bawaan HP lalu buka tautannya.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        setKamera("aktif");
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
        setKamera("gagal");
        setPesanKamera("Izin kamera ditolak. Ketik kode presensinya, atau izinkan kamera di pengaturan peramban lalu coba lagi.");
      }
    }
    mulai();
    return () => {
      jalan = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [router, nyala]);

  function buka(e: React.FormEvent) {
    e.preventDefault();
    const t = tokenDari(manual);
    if (!t) return setErrKode("Kode tidak dikenali. Tempel tautan presensi atau kode 12 karakter di layar rapat.");
    router.push(`/h/${t}`);
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.35fr_1fr]">
      <Sorotan className="grid min-h-[340px] place-items-center text-center lg:min-h-[430px]">
        {nyala ? (
          <div className="w-full max-w-md">
            <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-900">
              <video ref={video} playsInline muted className="h-full w-full object-cover" />
              <svg className="pointer-events-none absolute inset-[14%] h-[72%] w-[72%]" viewBox="0 0 100 100" fill="none" stroke="#f37121" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 22V3h19M78 3h19v19M97 78v19H78M22 97H3V78" /></svg>
            </div>
            <p className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-white" role="status"><Ikon nama="scan" size={18} />{kamera === "memuat" ? "Menyalakan kamera" : "Mencari QR presensi"}</p>
            <div><Button variant="terang" className="mt-3" onClick={() => setKamera("diam")}>Tutup kamera</Button></div>
          </div>
        ) : (
          <div className="max-w-sm">
            <span className="relative mx-auto mb-4 grid h-24 w-24 place-items-center rounded-3xl bg-white text-brand">{kamera !== "gagal" && <i aria-hidden className="g-pindai absolute inset-x-3 top-1/2 h-[3px] rounded-full bg-aksen motion-reduce:hidden" />}<Ikon nama={kamera === "gagal" ? "peringatan" : "qr"} size={56} strokeWidth={1.4} /></span>
            <h2 className="text-xl font-bold text-white">{kamera === "gagal" ? "Kamera tidak bisa dipakai" : "Arahkan kamera ke QR rapat"}</h2>
            <p className="mb-5 mt-1.5 text-sm" role={kamera === "gagal" ? "alert" : undefined}>{kamera === "gagal" ? pesanKamera : "Kamera hanya dipakai untuk membaca QR. Tidak ada foto yang disimpan."}</p>
            <Button onClick={() => setKamera("memuat")}><Ikon nama="foto" size={20} />{kamera === "gagal" ? "Coba lagi" : "Buka kamera"}</Button>
          </div>
        )}
      </Sorotan>
      <div className="space-y-4">
        <Card title="Tidak bisa memindai?" sub="Ketik kode di bawah QR, atau tempel tautan presensinya.">
          <form onSubmit={buka} noValidate>
            <label htmlFor="kode-presensi" className="mb-1.5 block text-[13px] font-semibold text-slate-900">Kode atau tautan presensi</label>
            <input id="kode-presensi" value={manual} onChange={(e) => { setManual(e.target.value); setErrKode(""); }} className="field-input" placeholder="Kode 12 karakter" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!errKode} aria-describedby={errKode ? "kode-salah" : undefined} />
            {errKode && <p id="kode-salah" role="alert" className="mt-1.5 flex items-start gap-1 text-[13px] font-medium text-red-700"><Ikon nama="peringatan" size={16} className="mt-0.5 shrink-0" />{errKode}</p>}
            <Button type="submit" variant="secondary" className="mt-3 w-full">Buka halaman presensi</Button>
          </form>
        </Card>
        {children}
      </div>
    </div>
  );
}
