"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, LinkButton } from "@/components/ui";
import { api } from "@/lib/api-client";

export function QrPanel({ rapatId, qr, link, aktif, jendela, override, bolehAtur, kecil }: { rapatId: string; qr: string; link: string; aktif: boolean; jendela: string; override: string; bolehAtur: boolean; kecil?: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  async function aksi(a: string) {
    setErr("");
    try {
      await api(`/api/rapat/${rapatId}/presensi`, { method: "POST", json: { aksi: a } });
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  async function salin() {
    try {
      await navigator.clipboard.writeText(link);
      setMsg("Link disalin");
      setTimeout(() => setMsg(""), 2000);
    } catch {
      setMsg(link);
    }
  }
  return (
    <div className="space-y-3">
      {err && <Alert tone="error">{err}</Alert>}
      <div className="flex flex-col items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="QR presensi" className={kecil ? "w-40" : "w-56 sm:w-64"} />
        <div className="break-all text-center text-xs text-slate-600">{link}</div>
        <div className={aktif ? "text-sm font-medium text-emerald-700" : "text-sm font-medium text-slate-500"}>{aktif ? "● QR aktif" : "○ QR tidak aktif"} · {jendela}</div>
        {override !== "auto" && <div className="text-xs text-amber-700">Diatur manual: {override === "buka" ? "dibuka" : "ditutup"}</div>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <LinkButton href={`/qr/${rapatId}`} target="_blank" variant="secondary">Layar penuh</LinkButton>
        <Button variant="secondary" onClick={salin}>{msg || "Salin link"}</Button>
      </div>
      {bolehAtur && (
        <div className="grid grid-cols-2 gap-2">
          {aktif ? <Button variant="danger" onClick={() => aksi("tutup")}>Tutup presensi</Button> : <Button onClick={() => aksi("buka")}>Buka presensi</Button>}
          {override !== "auto" ? <Button variant="ghost" onClick={() => aksi("auto")}>Ikuti jadwal</Button> : <Button variant="ghost" onClick={() => aksi("ganti")}>Ganti QR</Button>}
        </div>
      )}
    </div>
  );
}
