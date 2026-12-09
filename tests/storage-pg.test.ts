// @vitest-environment node
import { expect, it } from "vitest";

it("simpan/baca/hapus file lewat Postgres (key pg:)", async () => {
  process.env.PGLITE_MEMORY = "1";
  process.env.DATABASE_URL = "dummy"; // memicu jalur pg; driver dipaksa ke PGlite di bawah
  delete process.env.BLOB_READ_WRITE_TOKEN;
  const g = globalThis as unknown as { __pgDriver?: Promise<unknown> };
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  g.__pgDriver = Promise.resolve({
    q: async (t: string, p?: unknown[]) => {
      const r = await pg.query(t, p as unknown[]);
      return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length };
    },
    tx: async () => {
      throw new Error("tidak dipakai");
    },
  });
  const { simpanFile, bacaFile, hapusFile } = await import("@/lib/storage");
  const isi = Buffer.from([0, 1, 2, 250, 255, 128]);
  const key = await simpanFile("rapat/x", "Foto Kegiatan (1).png", isi, "image/png");
  expect(key.startsWith("pg:rapat/x/")).toBe(true);
  expect((await bacaFile(key)).equals(isi)).toBe(true);
  await hapusFile(key);
  await expect(bacaFile(key)).rejects.toThrow();
});
