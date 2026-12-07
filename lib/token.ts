import { randomBytes, createHash } from "crypto";

const B62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** Token base62 acak tanpa bias (rejection sampling). 12 karakter ≈ 71 bit. */
export function tokenBase62(len = 12) {
  let out = "";
  while (out.length < len) {
    for (const b of randomBytes(len * 2)) {
      if (b < 248) out += B62[b % 62]; // 248 = 62*4, buang sisanya agar merata
      if (out.length === len) break;
    }
  }
  return out;
}
export const tokenHex = (bytes = 32) => randomBytes(bytes).toString("hex");
export const sha256 = (data: string | Buffer | Uint8Array) => createHash("sha256").update(data).digest("hex");
export const kodeVerifikasi = () => randomBytes(8).toString("hex").toUpperCase();
