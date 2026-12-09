import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { User } from "@/models";
import type { Role } from "@/lib/klasifikasi";
import { HttpError } from "@/lib/http";

export const SESSION_COOKIE = "enot_sess";
const MAX_AGE = 60 * 60 * 12; // 12 jam

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET minimal 32 karakter wajib diatur.");
    return new TextEncoder().encode("dev-only-secret-ganti-di-produksi-0123456789");
  }
  return new TextEncoder().encode(s);
}

/** Kunci penandatangan token sesi (dipakai juga untuk sesi peserta per rapat). */
export const kunciSesi = () => secret();

export type SessionUser = {
  id: string;
  nama: string;
  email: string;
  jabatan: string;
  roles: Role[];
  unitId: string;
};

export async function hashPassword(p: string) {
  return bcrypt.hash(p, 10);
}
export async function cekPassword(p: string, h: string) {
  return bcrypt.compare(p, h);
}

export async function buatSesi(userId: string) {
  const token = await new SignJWT({ uid: userId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${MAX_AGE}s`).sign(secret());
  const c = await cookies();
  c.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: MAX_AGE });
}

export async function hapusSesi() {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
}

export async function getUser(): Promise<SessionUser | null> {
  const c = await cookies();
  const t = c.get(SESSION_COOKIE)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, secret());
    await db();
    const u = await User.findById(String(payload.uid)).lean();
    if (!u || !u.aktif) return null;
    return { id: String(u._id), nama: u.nama, email: u.email, jabatan: u.jabatan ?? "", roles: (u.roles ?? []) as Role[], unitId: String(u.unitId) };
  } catch {
    return null;
  }
}

export const punya = (u: SessionUser | null, ...roles: Role[]) => !!u && roles.some((r) => u.roles.includes(r));

/** Untuk halaman: redirect ke login bila belum masuk / tak berhak. */
export async function requirePageUser(roles?: Role[], next?: string): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  if (roles && !punya(u, ...roles)) redirect("/dashboard?err=akses");
  return u;
}

/** Untuk API: lempar 401/403. */
export async function requireApiUser(roles?: Role[]): Promise<SessionUser> {
  const u = await getUser();
  if (!u) throw new HttpError(401, "Silakan login dulu.");
  if (roles && !punya(u, ...roles)) throw new HttpError(403, "Anda tidak berhak melakukan aksi ini.");
  return u;
}
