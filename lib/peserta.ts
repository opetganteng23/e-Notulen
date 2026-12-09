import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { kunciSesi } from "@/lib/auth";

/**
 * Sesi PESERTA tanpa akun (banyak peserta eksternal). Dibuat setelah peserta mengisi identitas lewat QR,
 * terikat pada SATU rapat dan SATU entri kehadiran, httpOnly, dan hanya memberi akses baca ke rapat itu.
 */
const cookiePeserta = (rapatId: string) => `enot_p_${rapatId}`;
const MASA_HARI = 30; // sesi berlaku sampai 30 hari setelah rapat selesai

export async function bukaSesiPeserta(rapatId: string, kehadiranId: string, selesai: Date) {
  const exp = Math.max(Math.floor((selesai.getTime() + MASA_HARI * 86_400_000) / 1000), Math.floor(Date.now() / 1000) + 3600);
  const token = await new SignJWT({ rid: rapatId, kid: kehadiranId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(exp).sign(kunciSesi());
  const c = await cookies();
  c.set(cookiePeserta(rapatId), token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: exp - Math.floor(Date.now() / 1000) });
}

/** Id kehadiran peserta yang sah untuk rapat ini, atau null bila belum check-in / sesi tidak berlaku. */
export async function sesiPeserta(rapatId: string): Promise<string | null> {
  const t = (await cookies()).get(cookiePeserta(rapatId))?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, kunciSesi());
    return payload.rid === rapatId && typeof payload.kid === "string" ? payload.kid : null;
  } catch {
    return null;
  }
}
