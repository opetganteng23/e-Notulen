import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { driver } from "@/lib/pg";

/**
 * Penyimpanan file, dipilih otomatis:
 *  1. Vercel Blob (private) bila BLOB_READ_WRITE_TOKEN ada      -> key "blob:..."
 *  2. Neon/Postgres (tabel berkas) bila DATABASE_URL ada         -> key "pg:..."
 *  3. Folder lokal ./.data/uploads (pengembangan)                -> key "local:..."
 * Key yang sudah tersimpan tetap dibaca sesuai awalannya, jadi pindah penyimpanan tidak merusak file lama.
 */
const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");
const pakaiBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const pakaiPg = () => !!process.env.DATABASE_URL;

let tabelBerkas: Promise<void> | null = null;
async function siapBerkas() {
  tabelBerkas ??= driver()
    .then((d) => d.q("CREATE TABLE IF NOT EXISTS berkas (id text PRIMARY KEY, tipe text NOT NULL, isi bytea NOT NULL, dibuat timestamptz NOT NULL DEFAULT now())"))
    .then(() => undefined)
    .catch((e) => {
      tabelBerkas = null;
      throw e;
    });
  await tabelBerkas;
  return driver();
}

export async function simpanFile(folder: string, namaFile: string, data: Buffer | Uint8Array, contentType: string): Promise<string> {
  const aman = namaFile.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "file";
  if (pakaiBlob()) {
    const { put } = await import("@vercel/blob");
    const r = await put(`${folder}/${aman}`, Buffer.from(data), { access: "private", addRandomSuffix: true, contentType });
    return `blob:${r.pathname}`;
  }
  if (pakaiPg()) {
    const id = `${folder}/${randomBytes(8).toString("hex")}-${aman}`;
    const d = await siapBerkas();
    await d.q("INSERT INTO berkas (id, tipe, isi) VALUES ($1, $2, $3)", [id, contentType, Buffer.from(data)]);
    return `pg:${id}`;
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
  if (key.startsWith("pg:")) {
    const d = await siapBerkas();
    const r = await d.q("SELECT isi FROM berkas WHERE id = $1", [key.slice(3)]);
    if (!r.rows[0]) throw new Error("File tidak ditemukan di database: " + key);
    return Buffer.from(r.rows[0].isi as Uint8Array);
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
    } else if (key.startsWith("pg:")) {
      await (await siapBerkas()).q("DELETE FROM berkas WHERE id = $1", [key.slice(3)]);
    } else if (key.startsWith("local:")) {
      await fs.unlink(path.resolve(LOCAL_DIR, key.slice(6)));
    }
  } catch {
    /* abaikan */
  }
}
