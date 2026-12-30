"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { Ikon } from "@/components/icons";

export function SalinTeks({ teks }: { teks: string }) {
  const [pesan, setPesan] = useState("");
  async function salin() {
    try {
      await navigator.clipboard.writeText(teks);
      setPesan("Tersalin");
    } catch {
      setPesan("Gagal menyalin, blok teksnya lalu salin manual");
    }
    setTimeout(() => setPesan(""), 2500);
  }
  return <Button type="button" className="mt-3 w-full" onClick={salin}><Ikon nama={pesan === "Tersalin" ? "centang" : "salin"} size={18} /><span aria-live="polite">{pesan || "Salin teks"}</span></Button>;
}
