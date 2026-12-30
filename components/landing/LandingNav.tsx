"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ikon } from "@/components/icons";

const LINKS = [
  { href: "#alur", label: "Alur Kerja" },
  { href: "#fitur", label: "Fitur" },
  { href: "#tindak-lanjut", label: "Tindak Lanjut" },
  { href: "#verifikasi", label: "Cek Risalah" },
];

export function Merek() {
  return (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-white"><Image src="/img/ailo-logo.png" alt="AILO" width={30} height={30} className="h-[30px] w-[30px]" /></span>
      <span>e-Notulen</span>
    </>
  );
}

/** Navigasi landing: lengket di atas, menu lipat di layar kecil. */
export function LandingNav({ masuk, daftar }: { masuk: { href: string; label: string }; daftar: boolean }) {
  const [open, setOpen] = useState(false);
  const tombol = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const tekan = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      tombol.current?.focus();
    };
    addEventListener("keydown", tekan);
    return () => removeEventListener("keydown", tekan);
  }, [open]);
  return (
    <header className={open ? "open" : undefined}>
      <div className="wrap bar">
        <a className="brand" href="#top" aria-label="e-Notulen AILO, ke atas"><Merek /></a>
        <button ref={tombol} className="burger" type="button" aria-label={open ? "Tutup menu" : "Buka menu"} aria-expanded={open} aria-controls="menu" onClick={() => setOpen((v) => !v)}>
          <Ikon nama={open ? "tutup" : "menu"} size={26} />
        </button>
        <nav className="main" id="menu" aria-label="Utama">
          {LINKS.map((l) => <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}</a>)}
        </nav>
        <div className="acts">
          {daftar && <Link className="btn btn-o" href="/register">Daftar</Link>}
          <Link className="btn btn-p" href={masuk.href}>{masuk.label}</Link>
        </div>
      </div>
    </header>
  );
}
