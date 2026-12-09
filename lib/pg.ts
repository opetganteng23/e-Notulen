/**
 * Driver Postgres. Produksi: Neon lewat DATABASE_URL (paket `pg`, pakai connection string "pooled").
 * Pengembangan tanpa DATABASE_URL: PGlite (Postgres WASM) di folder .data/pglite, atau di memori bila PGLITE_MEMORY=1.
 */
export type Hasil = { rows: any[]; rowCount: number }; // eslint-disable-line @typescript-eslint/no-explicit-any
export type Q = (text: string, params?: unknown[]) => Promise<Hasil>;
export interface Driver {
  q: Q;
  tx<T>(fn: (q: Q) => Promise<T>): Promise<T>;
}

const g = globalThis as unknown as { __pgDriver?: Promise<Driver> };

/** Kesalahan unik Postgres (23505) dipetakan ke kode 11000 agar penanganan lama tetap berlaku. */
function petakan(e: unknown): never {
  const err = e as { code?: string; message?: string };
  if (err?.code === "23505") {
    const x = new Error(`E11000 duplicate key: ${err.message}`) as Error & { code: number };
    x.code = 11000;
    throw x;
  }
  throw e;
}

async function bukaPg(url: string): Promise<Driver> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: url, max: Number(process.env.PG_POOL_MAX || 5), idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  pool.on("error", (e) => console.error("[pg] koneksi idle error:", e.message));
  const q: Q = async (text, params) => {
    try {
      const r = await pool.query(text, params as unknown[]);
      return { rows: r.rows, rowCount: r.rowCount ?? r.rows.length };
    } catch (e) {
      return petakan(e);
    }
  };
  return {
    q,
    async tx(fn) {
      const c = await pool.connect();
      const qc: Q = async (text, params) => {
        try {
          const r = await c.query(text, params as unknown[]);
          return { rows: r.rows, rowCount: r.rowCount ?? r.rows.length };
        } catch (e) {
          return petakan(e);
        }
      };
      try {
        await c.query("BEGIN");
        const out = await fn(qc);
        await c.query("COMMIT");
        return out;
      } catch (e) {
        await c.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
  };
}

type PGliteT = InstanceType<typeof import("@electric-sql/pglite").PGlite>;
async function bukaPglite(): Promise<Driver> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_MEMORY === "1" ? undefined : ".data/pglite";
  if (dir) (await import("fs")).mkdirSync(".data", { recursive: true });
  const pg = new PGlite(dir);
  await pg.waitReady;
  const bungkus = (x: { query: PGliteT["query"] }): Q => async (text, params) => {
    try {
      const r = await x.query(text, params as unknown[]);
      return { rows: r.rows as unknown[] as Hasil["rows"], rowCount: r.affectedRows ?? r.rows.length };
    } catch (e) {
      return petakan(e);
    }
  };
  return {
    q: bungkus(pg),
    tx: (fn) => pg.transaction((t) => fn(bungkus(t as unknown as { query: PGliteT["query"] }))),
  };
}

export function driver(): Promise<Driver> {
  if (!g.__pgDriver) {
    const url = process.env.DATABASE_URL;
    if (!url && process.env.NODE_ENV === "production") throw new Error("DATABASE_URL (connection string Neon) belum diatur. Lihat README.");
    g.__pgDriver = (url ? bukaPg(url) : bukaPglite()).catch((e) => {
      g.__pgDriver = undefined;
      throw e;
    });
  }
  return g.__pgDriver;
}
