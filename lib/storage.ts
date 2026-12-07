import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";

/**
 * Penyimpanan file. Produksi: Vercel Blob (akses private) bila BLOB_READ_WRITE_TOKEN ada.
 * Lokal: folder ./.data/uploads. Key yang disimpan di DB berawalan "blob:" atau "local:".
 */
const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");
const pakaiBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export async function simpanFile(folder: string, namaFile: string, data: Buffer | Uint8Array, contentType: string): Promise<string> {
  const aman = namaFile.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "file";
  if (pakaiBlob()) {
    const { put } = await import("@vercel/blob");
    const r = await put(`${folder}/${aman}`, Buffer.from(data), { access: "private", addRandomSuffix: true, contentType });
    return `blob:${r.pathname}`;
  }
  const rel = path.join(folder, `${randomBytes(8).toString("hex")}-${aman}`);
  const full = path.join(LOCAL_DIR, rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  return `local:${rel.split(path.sep).join("/")}`;
}

export async function bacaFile(key: string): Promise<Buffer> {
  if (key.startsWith("blob:")) {
    const { get } = await import("@vercel/blob");
    const r = await get(key.slice(5), { access: "private" });
    if (!r) throw new Error("File tidak ditemukan di Blob: " + key);
    const chunks: Uint8Array[] = [];
    const reader = (r.stream as ReadableStream<Uint8Array>).getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  }
  if (key.startsWith("local:")) {
    const rel = key.slice(6);
    const full = path.resolve(LOCAL_DIR, rel);
    if (!full.startsWith(LOCAL_DIR)) throw new Error("Path tidak valid");
    return fs.readFile(full);
  }
  throw new Error("Key file tidak dikenal");
}

export async function hapusFile(key: string) {
  try {
    if (key.startsWith("blob:")) {
      const { del } = await import("@vercel/blob");
      await del(key.slice(5));
    } else if (key.startsWith("local:")) {
      await fs.unlink(path.resolve(LOCAL_DIR, key.slice(6)));
    }
  } catch {
    /* abaikan */
  }
}
