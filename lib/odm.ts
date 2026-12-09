/**
 * Lapisan dokumen tipis di atas Postgres/Neon dengan API ala Mongoose (find/findOne/create/updateOne/
 * findOneAndUpdate/aggregate sederhana, operator $in/$ne/$gte/$elemMatch/$set/$inc/$push, dst.).
 * Tiap koleksi = satu tabel (seq, id, data jsonb). Filter diterjemahkan ke SQL sebagai prafilter, lalu
 * SELALU diperiksa ulang di JS, jadi hasilnya benar walau sebagian filter tidak bisa jadi SQL.
 * Update atomik: baris dikunci (SELECT ... FOR UPDATE) di dalam transaksi.
 */
import { randomBytes } from "crypto";
import { driver, type Q } from "@/lib/pg";

/* ------------------------------------------------------------------ ObjectId */
let hitung = Math.floor(Math.random() * 0xffffff);
export class ObjectIdImpl {
  private readonly h: string;
  constructor(v?: unknown) {
    if (v == null) {
      hitung = (hitung + 1) & 0xffffff;
      this.h = Math.floor(Date.now() / 1000).toString(16).padStart(8, "0") + randomBytes(5).toString("hex") + hitung.toString(16).padStart(6, "0");
    } else {
      const s = String(v);
      if (!/^[0-9a-fA-F]{24}$/.test(s)) throw new Error("ObjectId tidak valid");
      this.h = s.toLowerCase();
    }
  }
  static isValid(v: unknown) {
    return v instanceof ObjectIdImpl || (typeof v === "string" && /^[0-9a-fA-F]{24}$/.test(v));
  }
  toString() {
    return this.h;
  }
  toHexString() {
    return this.h;
  }
  toJSON() {
    return this.h;
  }
  equals(o: unknown) {
    return String(o) === this.h;
  }
}
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace Types {
  export const ObjectId = ObjectIdImpl;
  export type ObjectId = ObjectIdImpl;
}
type Oid = ObjectIdImpl;

/* ------------------------------------------------------------------ tipe publik */
export type Filter = Record<string, unknown>;
export type Update = Record<string, unknown>;
export type Lean<T> = T & { _id: Oid };
export type Doc<T> = Lean<T> & {
  id: string;
  save(): Promise<Doc<T>>;
  deleteOne(): Promise<void>;
  toObject(): Lean<T>;
  markModified(path: string): void;
};

export interface Def {
  tabel: string;
  idString?: boolean; // _id berupa string (UUID / kunci), bukan ObjectId
  timestamps?: "penuh" | "at"; // createdAt+updatedAt | hanya "at" saat dibuat
  defaults?: () => Record<string, unknown>;
  elemDefaults?: Record<string, () => Record<string, unknown>>; // default tiap elemen array
  subIds?: string[]; // array yang elemennya diberi _id otomatis
  dates: string[]; // path bertipe tanggal (boleh menembus array)
  ids: string[]; // path bertipe ObjectId
  arrays: string[]; // field akar bertipe array (tidak diterjemahkan ke SQL)
  numbers?: string[]; // path bertipe angka (untuk ORDER BY SQL)
  lower?: string[]; // field yang dipaksa huruf kecil (nilai & filter)
  trim?: string[];
  ddl?: string[]; // indeks tambahan; {T} diganti nama tabel
}

/* ------------------------------------------------------------------ util nilai */
const adaObjek = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof ObjectIdImpl) && !(v instanceof RegExp);

/** Bentuk yang disimpan di JSON: ObjectId -> hex, Date -> ISO. */
function plain<T>(v: T): T {
  return v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T);
}
const sama = (a: unknown, b: unknown) => {
  const x = a instanceof RegExp ? a : plain(a);
  const y = plain(b);
  if (x === y) return true;
  if (x && y && typeof x === "object" && typeof y === "object") return JSON.stringify(x) === JSON.stringify(y);
  return false;
};

function ambilPath(obj: unknown, segs: string[], ctx?: Ctx, prefix = ""): unknown[] {
  if (!segs.length) return [obj];
  if (obj == null) return [];
  const [s, ...sisa] = segs;
  if (Array.isArray(obj)) {
    if (/^\d+$/.test(s)) return ambilPath(obj[Number(s)], sisa, ctx, prefix + s + ".");
    return obj.flatMap((e) => ambilPath(e, segs, ctx, prefix));
  }
  if (typeof obj !== "object") return [];
  return ambilPath((obj as Record<string, unknown>)[s], sisa, ctx, prefix + s + ".");
}
function nilai(obj: unknown, path: string): unknown[] {
  const vs = ambilPath(obj, path.split("."));
  // field array: cocokkan juga terhadap array itu sendiri (untuk equality array penuh)
  return vs.flatMap((v) => (Array.isArray(v) ? [v, ...v] : [v]));
}

/* ------------------------------------------------------------------ pencocokan JS */
type Ctx = { pos: Record<string, number> };

function banding(a: unknown, b: unknown): number | null {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "string" && typeof b === "string") return a < b ? -1 : a > b ? 1 : 0;
  return null;
}

function cocokKondisi(vals: unknown[], cond: unknown, ctx: Ctx, path: string): boolean {
  if (cond instanceof RegExp) return vals.some((v) => typeof v === "string" && cond.test(v));
  if (adaObjek(cond) && Object.keys(cond).some((k) => k.startsWith("$"))) {
    for (const [op, arg0] of Object.entries(cond)) {
      const arg = plain(arg0);
      switch (op) {
        case "$options":
          break;
        case "$regex": {
          const re = new RegExp(String(arg), String((cond as { $options?: string }).$options ?? ""));
          if (!vals.some((v) => typeof v === "string" && re.test(v))) return false;
          break;
        }
        case "$eq":
          if (!cocokKondisi(vals, arg, ctx, path)) return false;
          break;
        case "$ne":
          if (arg === null ? !vals.some((v) => v != null) : vals.some((v) => sama(v, arg))) return false;
          break;
        case "$in": {
          const list = arg as unknown[];
          const ok = list.some((x) => (x === null ? !vals.length || vals.some((v) => v == null) : vals.some((v) => sama(v, x))));
          if (!ok) return false;
          break;
        }
        case "$nin": {
          const list = arg as unknown[];
          const ada = list.some((x) => (x === null ? !vals.length || vals.some((v) => v == null) : vals.some((v) => sama(v, x))));
          if (ada) return false;
          break;
        }
        case "$gt":
        case "$gte":
        case "$lt":
        case "$lte": {
          const ok = vals.some((v) => {
            const c = banding(v, arg);
            return c !== null && (op === "$gt" ? c > 0 : op === "$gte" ? c >= 0 : op === "$lt" ? c < 0 : c <= 0);
          });
          if (!ok) return false;
          break;
        }
        case "$exists":
          if ((vals.length > 0) !== !!arg) return false;
          break;
        case "$elemMatch": {
          let hit = -1;
          for (const v of vals) {
            if (!Array.isArray(v)) continue;
            const i = v.findIndex((e) => (adaObjek(e) ? cocokDok(e, arg as Filter, { pos: {} }) : cocokKondisi([e], arg, ctx, path)));
            if (i >= 0) {
              hit = i;
              break;
            }
          }
          if (hit < 0) return false;
          ctx.pos[path] = hit;
          break;
        }
        default:
          throw new Error(`Operator ${op} belum didukung`);
      }
    }
    return true;
  }
  if (cond === null || cond === undefined) return !vals.length || vals.some((v) => v == null);
  return vals.some((v) => sama(v, cond));
}

export function cocokDok(raw: unknown, filter: Filter, ctx: Ctx = { pos: {} }): boolean {
  for (const [k, cond] of Object.entries(filter)) {
    if (k === "$and") {
      if (!(cond as Filter[]).every((f) => cocokDok(raw, f, ctx))) return false;
    } else if (k === "$or") {
      if (!(cond as Filter[]).some((f) => cocokDok(raw, f, { pos: {} }))) return false;
    } else if (k === "$nor") {
      if ((cond as Filter[]).some((f) => cocokDok(raw, f, { pos: {} }))) return false;
    } else if (!cocokKondisi(nilai(raw, k), cond, ctx, k)) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ terjemah filter -> SQL */
type Sql = { pred: string | null; lengkap: boolean };
class Param {
  list: unknown[] = [];
  add(v: unknown) {
    this.list.push(v);
    return `$${this.list.length}`;
  }
}
const lit = (p: string) => "'{" + p.split(".").map((s) => s.replace(/[^\w$-]/g, "")).join(",") + "}'";
const teks = (p: string) => (p === "_id" ? "id" : `(data #>> ${lit(p)})`);
const jsonb = (p: string) => `(data #> ${lit(p)})`;
const skalar = (v: unknown): v is string | number | boolean => ["string", "number", "boolean"].includes(typeof v);

function sqlField(def: Def, path: string, cond: unknown, P: Param): Sql {
  const NO: Sql = { pred: null, lengkap: false };
  if (def.arrays.includes(path.split(".")[0])) return NO;
  const c = plain(cond);
  const nullPred = path === "_id" ? "FALSE" : `(${jsonb(path)} IS NULL OR ${jsonb(path)} = 'null'::jsonb)`;
  const bukanNull = path === "_id" ? "TRUE" : `(${jsonb(path)} IS NOT NULL AND ${jsonb(path)} <> 'null'::jsonb)`;
  const eq = (v: unknown): string | null => {
    if (v === null || v === undefined) return nullPred;
    if (typeof v === "number") return path === "_id" ? null : `${jsonb(path)} = ${P.add(JSON.stringify(v))}::jsonb`;
    if (skalar(v)) return `${teks(path)} = ${P.add(String(v))}`;
    return null;
  };
  if (!adaObjek(c) || !Object.keys(c).some((k) => k.startsWith("$"))) {
    if (c !== null && c !== undefined && !skalar(c)) return NO;
    const p = eq(c);
    return p ? { pred: p, lengkap: true } : NO;
  }
  const parts: string[] = [];
  let lengkap = true;
  for (const [op, a] of Object.entries(c)) {
    if (op === "$options") continue;
    if (op === "$eq") {
      const p = eq(a);
      if (p) parts.push(p);
      else lengkap = false;
    } else if (op === "$ne") {
      if (a === null) parts.push(bukanNull);
      else if (typeof a === "number" && path !== "_id") parts.push(`${jsonb(path)} IS DISTINCT FROM ${P.add(JSON.stringify(a))}::jsonb`);
      else if (skalar(a)) parts.push(`${teks(path)} IS DISTINCT FROM ${P.add(String(a))}`);
      else lengkap = false;
    } else if (op === "$in" || op === "$nin") {
      const list = a as unknown[];
      const adaNull = list.some((x) => x === null || x === undefined);
      const rest = list.filter((x) => x !== null && x !== undefined);
      if (!rest.every((x) => typeof x === "string") || (op === "$nin" && !rest.length)) {
        lengkap = false;
        continue;
      }
      const inP = rest.length ? `${teks(path)} = ANY(${P.add(rest)}::text[])` : "FALSE";
      const full = adaNull ? `(${inP} OR ${nullPred})` : inP;
      parts.push(op === "$in" ? full : `NOT (${full})`);
    } else if (["$gt", "$gte", "$lt", "$lte"].includes(op)) {
      const sym = { $gt: ">", $gte: ">=", $lt: "<", $lte: "<=" }[op as "$gt"];
      if (typeof a === "string") parts.push(`${jsonb(path)} IS NOT NULL AND jsonb_typeof(${jsonb(path)}) = 'string' AND ${teks(path)} COLLATE "C" ${sym} ${P.add(a)} COLLATE "C"`);
      else if (typeof a === "number") parts.push(`jsonb_typeof(${jsonb(path)}) = 'number' AND ${jsonb(path)} ${sym} ${P.add(JSON.stringify(a))}::jsonb`);
      else lengkap = false;
    } else if (op === "$exists") {
      lengkap = false; // $exists diperiksa di JS saja
    } else lengkap = false;
  }
  return { pred: parts.length ? parts.map((x) => `(${x})`).join(" AND ") : null, lengkap };
}

function sqlFilter(def: Def, f: Filter, P: Param): Sql {
  const parts: string[] = [];
  let lengkap = true;
  for (const [k, cond] of Object.entries(f)) {
    let r: Sql;
    if (k === "$and") {
      const rs = (cond as Filter[]).map((x) => sqlFilter(def, x, P));
      r = { pred: rs.map((x) => x.pred).filter(Boolean).map((x) => `(${x})`).join(" AND ") || null, lengkap: rs.every((x) => x.lengkap) };
    } else if (k === "$or") {
      const rs = (cond as Filter[]).map((x) => sqlFilter(def, x, P));
      r = rs.some((x) => x.pred === null) ? { pred: null, lengkap: false } : { pred: rs.map((x) => `(${x.pred})`).join(" OR "), lengkap: rs.every((x) => x.lengkap) };
    } else if (k.startsWith("$")) r = { pred: null, lengkap: false };
    else {
      const kond = def.lower?.includes(k) && typeof cond === "string" ? cond.toLowerCase() : cond;
      r = sqlField(def, k, kond, P);
    }
    if (r.pred) parts.push(`(${r.pred})`);
    lengkap = lengkap && r.lengkap;
  }
  return { pred: parts.length ? parts.join(" AND ") : null, lengkap };
}

/* ------------------------------------------------------------------ revive / serialisasi */
function reviveDi(obj: unknown, segs: string[], fn: (v: unknown) => unknown) {
  if (obj == null || typeof obj !== "object") return;
  if (Array.isArray(obj)) {
    obj.forEach((e) => reviveDi(e, segs, fn));
    return;
  }
  const o = obj as Record<string, unknown>;
  const [s, ...sisa] = segs;
  if (!(s in o)) return;
  if (!sisa.length) {
    const v = o[s];
    if (Array.isArray(v)) o[s] = v.map((x) => (x == null ? x : fn(x)));
    else if (v != null) o[s] = fn(v);
  } else reviveDi(o[s], sisa, fn);
}
function revive(def: Def, raw: Record<string, unknown>) {
  const o = raw;
  for (const p of def.dates) reviveDi(o, p.split("."), (v) => (typeof v === "string" ? new Date(v) : v));
  for (const p of def.ids) reviveDi(o, p.split("."), (v) => (typeof v === "string" && ObjectIdImpl.isValid(v) ? new ObjectIdImpl(v) : v));
  if (!def.idString && typeof o._id === "string") o._id = new ObjectIdImpl(o._id);
  return o;
}
function klon<T>(v: T): T {
  if (v instanceof Date) return new Date(v.getTime()) as T;
  if (v instanceof ObjectIdImpl) return v;
  if (Array.isArray(v)) return v.map(klon) as T;
  if (adaObjek(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, klon(x)])) as T;
  return v;
}
function gabungDefault(def: Record<string, unknown>, input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...input };
  for (const [k, d] of Object.entries(def)) {
    if (out[k] === undefined) out[k] = klon(d);
    else if (adaObjek(d) && adaObjek(out[k])) out[k] = gabungDefault(d, out[k] as Record<string, unknown>);
  }
  return out;
}

/* ------------------------------------------------------------------ skema (DDL) */
const siap = new Map<string, Promise<void>>();
export function pastikanSkema(defs: Def[], kunci = "default"): Promise<void> {
  const g = globalThis as unknown as { __odmSiap?: Map<string, Promise<void>> };
  const m = (g.__odmSiap ??= siap);
  let p = m.get(kunci);
  if (!p) {
    p = (async () => {
      const d = await driver();
      await d.tx(async (q) => {
        await q("SELECT pg_advisory_xact_lock(727301)");
        for (const def of defs) {
          await q(`CREATE TABLE IF NOT EXISTS ${def.tabel} (seq bigserial, id text PRIMARY KEY, data jsonb NOT NULL)`);
          await q(`CREATE INDEX IF NOT EXISTS ${def.tabel}_seq ON ${def.tabel} (seq)`);
          for (const s of def.ddl ?? []) await q(s.replaceAll("{T}", def.tabel));
        }
      });
    })().catch((e) => {
      m.delete(kunci);
      throw e;
    });
    m.set(kunci, p);
  }
  return p;
}

/* ------------------------------------------------------------------ Query */
type Opsi = { sort?: Record<string, 1 | -1>; limit?: number; skip?: number };
function parseSort(s: unknown): Record<string, 1 | -1> {
  if (typeof s === "string") return Object.fromEntries(s.split(/\s+/).filter(Boolean).map((k) => (k.startsWith("-") ? [k.slice(1), -1] : [k.replace(/^\+/, ""), 1]))) as Record<string, 1 | -1>;
  return Object.fromEntries(Object.entries((s ?? {}) as Record<string, number | string>).map(([k, v]) => [k, v === -1 || v === "desc" || v === "descending" ? -1 : 1])) as Record<string, 1 | -1>;
}
function urut<T extends { data: Record<string, unknown> }>(rows: T[], sort: Record<string, 1 | -1>): T[] {
  const ks = Object.entries(sort);
  if (!ks.length) return rows;
  const nilaiPertama = (d: unknown, p: string) => {
    const v = ambilPath(d, p.split("."))[0];
    return v === undefined ? null : v;
  };
  return [...rows].sort((a, b) => {
    for (const [k, dir] of ks) {
      const x = nilaiPertama(a.data, k);
      const y = nilaiPertama(b.data, k);
      if (x === y) continue;
      if (x === null) return -dir;
      if (y === null) return dir;
      const c = banding(x, y) ?? 0;
      if (c !== 0) return c * dir;
    }
    return 0;
  });
}

export class Query<R, L> implements PromiseLike<R> {
  private o: Opsi = {};
  private _lean = false;
  constructor(private jalan: (o: Opsi, lean: boolean) => Promise<unknown>) {}
  sort(s: unknown) {
    this.o.sort = parseSort(s);
    return this;
  }
  limit(n: number) {
    this.o.limit = n;
    return this;
  }
  skip(n: number) {
    this.o.skip = n;
    return this;
  }
  select(...args: unknown[]) {
    void args;
    return this; // proyeksi tidak diperlukan; seluruh dokumen dikembalikan
  }
  lean(): Query<L, L> {
    this._lean = true;
    return this as unknown as Query<L, L>;
  }
  then<A = R, B = never>(ok?: ((v: R) => A | PromiseLike<A>) | null, err?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return this.jalan(this.o, this._lean).then(ok as never, err as never) as PromiseLike<A | B>;
  }
}

/* ------------------------------------------------------------------ Model */
const DocProto = {
  get id() {
    return String((this as unknown as { _id: unknown })._id);
  },
  async save(this: Record<string, unknown>) {
    const m = (this as unknown as { __m: Model<unknown> }).__m;
    await m._simpan(this);
    return this;
  },
  async deleteOne(this: Record<string, unknown>) {
    const m = (this as unknown as { __m: Model<unknown> }).__m;
    await m.deleteOne({ _id: this._id });
  },
  toObject(this: Record<string, unknown>) {
    return klon(Object.fromEntries(Object.entries(this)));
  },
  markModified() {},
};

const SEMUA_DEF: Def[] = [];
export const pastikanSemua = () => pastikanSkema(SEMUA_DEF);
export class Model<T> {
  constructor(private def: Def) {
    SEMUA_DEF.push(def);
  }

  private async siapkan() {
    await pastikanSkema(SEMUA_DEF);
    return driver();
  }
  private dok(raw: Record<string, unknown>, lean: boolean) {
    const o = revive(this.def, raw);
    if (lean) return o;
    const d = Object.create(DocProto) as Record<string, unknown>;
    Object.defineProperty(d, "__m", { value: this, enumerable: false });
    return Object.assign(d, o);
  }
  private normFilter(f: Filter): Filter {
    const out: Filter = {};
    for (const [k, v] of Object.entries(f)) {
      if (k.startsWith("$")) out[k] = Array.isArray(v) ? v.map((x) => this.normFilter(x as Filter)) : v;
      else out[k] = this.def.lower?.includes(k) && typeof v === "string" ? v.toLowerCase().trim() : v;
    }
    return out;
  }

  /** Ambil kandidat (opsional dikunci) lalu periksa ulang di JS. */
  private async ambil(q: Q, filter: Filter, o: Opsi, kunci: boolean) {
    const f = this.normFilter(filter);
    const P = new Param();
    const { pred, lengkap } = sqlFilter(this.def, f, P);
    const sort = o.sort ?? {};
    const bisaSqlSort = Object.keys(sort).every((k) => !this.def.arrays.includes(k.split(".")[0]) && k !== "_id");
    const dorong = lengkap && bisaSqlSort && !kunci;
    let sql = `SELECT id, data FROM ${this.def.tabel}${pred ? ` WHERE ${pred}` : ""}`;
    if (dorong) {
      const ob = Object.entries(sort).map(([k, d]) => {
        const num = this.def.numbers?.includes(k);
        const ekspr = num ? jsonb(k) : `${teks(k)} COLLATE "C"`;
        return `${ekspr} ${d === 1 ? "ASC NULLS FIRST" : "DESC NULLS LAST"}`;
      });
      sql += ` ORDER BY ${[...ob, "seq"].join(", ")}`;
      if (o.limit !== undefined) sql += ` LIMIT ${Math.max(0, Math.floor(o.limit))}`;
      if (o.skip) sql += ` OFFSET ${Math.max(0, Math.floor(o.skip))}`;
    } else sql += " ORDER BY seq";
    if (kunci) sql += " FOR UPDATE";
    const { rows } = await q(sql, P.list);
    let hasil = rows.map((r) => ({ id: r.id as string, data: r.data as Record<string, unknown>, ctx: { pos: {} } as Ctx }));
    hasil = hasil.filter((r) => cocokDok(r.data, f, r.ctx));
    if (!dorong) {
      hasil = urut(hasil, sort);
      if (o.skip) hasil = hasil.slice(o.skip);
      if (o.limit !== undefined) hasil = hasil.slice(0, o.limit);
    }
    return hasil;
  }

  find(filter: Filter = {}, ...proyeksi: unknown[]) {
    return new Query<Doc<T>[], Lean<T>[]>(async (o, lean) => {
      const d = await this.siapkan();
      const rows = await this.ambil(d.q, filter, o, false);
      return rows.map((r) => this.dok(r.data, lean));
    });
  }
  findOne(filter: Filter = {}, ...proyeksi: unknown[]) {
    return new Query<Doc<T> | null, Lean<T> | null>(async (o, lean) => {
      const d = await this.siapkan();
      const rows = await this.ambil(d.q, filter, { ...o, limit: 1 }, false);
      return rows[0] ? this.dok(rows[0].data, lean) : null;
    });
  }
  findById(id: unknown, ...proyeksi: unknown[]) {
    if (id == null) return new Query<Doc<T> | null, Lean<T> | null>(async () => null);
    return this.findOne({ _id: id });
  }
  async exists(filter: Filter) {
    const d = await this.siapkan();
    const rows = await this.ambil(d.q, filter, { limit: 1 }, false);
    return rows[0] ? { _id: rows[0].data._id } : null;
  }
  async countDocuments(filter: Filter = {}) {
    const d = await this.siapkan();
    const f = this.normFilter(filter);
    const P = new Param();
    const { pred, lengkap } = sqlFilter(this.def, f, P);
    if (lengkap) {
      const r = await d.q(`SELECT count(*)::int AS n FROM ${this.def.tabel}${pred ? ` WHERE ${pred}` : ""}`, P.list);
      return r.rows[0].n as number;
    }
    return (await this.ambil(d.q, filter, {}, false)).length;
  }

  /* ----- tulis ----- */
  private bangun(input: Record<string, unknown>): Record<string, unknown> {
    const def = this.def;
    const now = new Date();
    const o = gabungDefault(def.defaults?.() ?? {}, plainKeepDates(input));
    for (const f of def.lower ?? []) if (typeof o[f] === "string") o[f] = (o[f] as string).toLowerCase();
    for (const f of def.trim ?? []) if (typeof o[f] === "string") o[f] = (o[f] as string).trim();
    for (const arr of def.subIds ?? []) {
      const dflt = def.elemDefaults?.[arr];
      o[arr] = ((o[arr] as Record<string, unknown>[]) ?? []).map((e) => {
        const x = dflt ? gabungDefault(dflt(), e) : { ...e };
        if (x._id == null) x._id = new ObjectIdImpl();
        return x;
      });
    }
    if (def.timestamps === "penuh") {
      o.createdAt ??= now;
      o.updatedAt ??= now;
    } else if (def.timestamps === "at") o.at ??= now;
    if (o._id == null) o._id = def.idString ? new ObjectIdImpl().toString() : new ObjectIdImpl();
    return o;
  }
  private async sisip(q: Q, o: Record<string, unknown>, abaikanBentrok = false) {
    const json = JSON.stringify(o);
    const r = await q(`INSERT INTO ${this.def.tabel} (id, data) VALUES ($1, $2::jsonb)${abaikanBentrok ? " ON CONFLICT DO NOTHING" : ""} RETURNING id`, [String(o._id), json]);
    return r.rowCount > 0;
  }
  create(input: Record<string, unknown>): Promise<Doc<T>>;
  create(input: Record<string, unknown>[]): Promise<Doc<T>[]>;
  async create(input: Record<string, unknown> | Record<string, unknown>[]) {
    const d = await this.siapkan();
    const daftar = Array.isArray(input) ? input : [input];
    const hasil: unknown[] = [];
    for (const i of daftar) {
      const o = this.bangun(i);
      await this.sisip(d.q, o);
      hasil.push(this.dok(JSON.parse(JSON.stringify(o)), false));
    }
    return Array.isArray(input) ? hasil : hasil[0];
  }
  async _simpan(docObj: Record<string, unknown>) {
    const d = await this.siapkan();
    const o = Object.fromEntries(Object.entries(docObj));
    if (this.def.timestamps === "penuh") o.updatedAt = new Date();
    await d.q(`UPDATE ${this.def.tabel} SET data = $2::jsonb WHERE id = $1`, [String(o._id), JSON.stringify(o)]);
  }

  private terapkan(raw: Record<string, unknown>, upd: Update, ctx: Ctx, sisip: boolean) {
    const o = raw;
    const set = (path: string, fn: (cur: unknown) => unknown) => {
      const segs = path.split(".");
      let cur: unknown = o;
      let prefix = "";
      for (let i = 0; i < segs.length; i++) {
        let s = segs[i];
        if (s === "$") {
          const idx = ctx.pos[prefix.replace(/\.$/, "")];
          if (idx === undefined) throw new Error("Operator posisi $ tanpa pencocokan array");
          s = String(idx);
        }
        const last = i === segs.length - 1;
        const c = cur as Record<string, unknown>;
        if (last) {
          c[s] = fn(c[s]);
          return;
        }
        if (c[s] == null || typeof c[s] !== "object") c[s] = /^\d+$/.test(segs[i + 1]) ? [] : {};
        cur = c[s];
        prefix += segs[i] + ".";
      }
    };
    let ada = false;
    for (const [op, spec] of Object.entries(upd)) {
      if (!op.startsWith("$")) continue;
      ada = true;
      for (const [p, v0] of Object.entries(spec as Record<string, unknown>)) {
        const v = plain(v0);
        if (op === "$set") set(p, () => v);
        else if (op === "$setOnInsert") {
          if (sisip) set(p, () => v);
        } else if (op === "$inc") set(p, (c) => (typeof c === "number" ? c : 0) + (v as number));
        else if (op === "$push") set(p, (c) => [...(Array.isArray(c) ? c : []), v]);
        else if (op === "$unset") set(p, () => undefined);
        else throw new Error(`Update ${op} belum didukung`);
      }
    }
    if (!ada) Object.assign(o, plain(upd)); // dokumen pengganti polos
    if (this.def.timestamps === "penuh") o.updatedAt = new Date().toISOString();
    return o;
  }

  /** Inti update atomik: kunci baris, cocokkan, ubah. */
  private async ubah(filter: Filter, upd: Update, opt: { upsert?: boolean; after?: boolean }) {
    const d = await this.siapkan();
    for (let coba = 0; coba < 4; coba++) {
      const hasil = await d.tx(async (q) => {
        const rows = await this.ambil(q, filter, { limit: 1 }, true);
        if (rows[0]) {
          const r = rows[0];
          const sebelum = klon(r.data);
          const baru = this.terapkan(klon(r.data), upd, r.ctx, false);
          await q(`UPDATE ${this.def.tabel} SET data = $2::jsonb WHERE id = $1`, [r.id, JSON.stringify(baru)]);
          return { ketemu: true as const, sebelum, baru };
        }
        if (!opt.upsert) return { ketemu: false as const, baru: null, sebelum: null };
        // Dokumen awal dari field kesetaraan di filter + $set/$inc/$setOnInsert.
        const dasar: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(this.normFilter(filter))) {
          if (!k.startsWith("$") && !(adaObjek(v) && Object.keys(v).some((x) => x.startsWith("$")))) dasar[k] = v;
        }
        const awal = this.bangun(plain(dasar));
        const baru = this.terapkan(awal, upd, { pos: {} }, true);
        const berhasil = await this.sisip(q, JSON.parse(JSON.stringify(baru)), true);
        return berhasil ? { ketemu: false as const, sebelum: null, baru: JSON.parse(JSON.stringify(baru)) as Record<string, unknown>, dibuat: true } : null;
      });
      if (hasil) return hasil;
    }
    const e = new Error("E11000 upsert bentrok berulang") as Error & { code: number };
    e.code = 11000;
    throw e;
  }
  async updateOne(filter: Filter, upd: Update, opt: { upsert?: boolean } = {}) {
    const r = await this.ubah(filter, upd, opt);
    return { matchedCount: r.ketemu ? 1 : 0, modifiedCount: r.ketemu ? 1 : 0, upsertedCount: !r.ketemu && r.baru ? 1 : 0 };
  }
  findOneAndUpdate(filter: Filter, upd: Update, opt: { upsert?: boolean; returnDocument?: "before" | "after"; lean?: boolean } = {}) {
    return new Query<Doc<T> | null, Lean<T> | null>(async (_o, lean) => {
      const r = await this.ubah(filter, upd, opt);
      const sumber = opt.returnDocument === "after" ? r.baru : r.sebelum;
      return sumber ? this.dok(JSON.parse(JSON.stringify(sumber)), lean || !!opt.lean) : null;
    });
  }
  async deleteOne(filter: Filter) {
    const d = await this.siapkan();
    return d.tx(async (q) => {
      const rows = await this.ambil(q, filter, { limit: 1 }, true);
      if (rows[0]) await q(`DELETE FROM ${this.def.tabel} WHERE id = $1`, [rows[0].id]);
      return { deletedCount: rows[0] ? 1 : 0 };
    });
  }
  async deleteMany(filter: Filter) {
    const d = await this.siapkan();
    return d.tx(async (q) => {
      const rows = await this.ambil(q, filter, {}, true);
      if (rows.length) await q(`DELETE FROM ${this.def.tabel} WHERE id = ANY($1::text[])`, [rows.map((r) => r.id)]);
      return { deletedCount: rows.length };
    });
  }
  findOneAndDelete(filter: Filter) {
    return new Query<Doc<T> | null, Lean<T> | null>(async (_o, lean) => {
      const d = await this.siapkan();
      return d.tx(async (q) => {
        const rows = await this.ambil(q, filter, { limit: 1 }, true);
        if (!rows[0]) return null;
        await q(`DELETE FROM ${this.def.tabel} WHERE id = $1`, [rows[0].id]);
        return this.dok(rows[0].data, lean);
      });
    });
  }

  /** Agregasi sederhana: $match, $sort, $group ($sum, $first). Hasil dihitung di JS. */
  async aggregate(pipeline: Record<string, unknown>[]): Promise<any[]> { // eslint-disable-line @typescript-eslint/no-explicit-any
    const d = await this.siapkan();
    let rows: Record<string, unknown>[] | null = null;
    for (const st of pipeline) {
      if ("$match" in st) {
        if (rows === null) rows = (await this.ambil(d.q, st.$match as Filter, {}, false)).map((r) => r.data);
        else rows = rows.filter((r) => cocokDok(r, this.normFilter(st.$match as Filter)));
      } else if ("$sort" in st) {
        rows ??= (await this.ambil(d.q, {}, {}, false)).map((r) => r.data);
        rows = urut(rows.map((data) => ({ data })), parseSort(st.$sort)).map((r) => r.data);
      } else if ("$group" in st) {
        rows ??= (await this.ambil(d.q, {}, {}, false)).map((r) => r.data);
        const spec = st.$group as Record<string, unknown>;
        const ref = (r: Record<string, unknown>, e: unknown) => (typeof e === "string" && e.startsWith("$") ? ambilPath(r, e.slice(1).split("."))[0] : e);
        const grup = new Map<string, Record<string, unknown>>();
        for (const r of rows) {
          const id = ref(r, spec._id) ?? null;
          const key = JSON.stringify(id);
          let g = grup.get(key);
          if (!g) grup.set(key, (g = { _id: id }));
          for (const [k, acc] of Object.entries(spec)) {
            if (k === "_id") continue;
            const [op, arg] = Object.entries(acc as Record<string, unknown>)[0];
            if (op === "$sum") g[k] = ((g[k] as number) ?? 0) + (typeof arg === "number" ? arg : Number(ref(r, arg)) || 0);
            else if (op === "$first") {
              if (!(k in g)) g[k] = ref(r, arg);
            } else throw new Error(`Akumulator ${op} belum didukung`);
          }
        }
        rows = [...grup.values()];
      } else throw new Error(`Tahap aggregate ${Object.keys(st)[0]} belum didukung`);
    }
    // Hasil group: string ISO dikembalikan sebagai Date, hex 24 karakter pada _id sebagai ObjectId (seperti Mongoose).
    const iso = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/;
    return (rows ?? []).map((r) =>
      Object.fromEntries(
        Object.entries(r).map(([k, v]) => [k, typeof v === "string" && iso.test(v) ? new Date(v) : k === "_id" && ObjectIdImpl.isValid(v) && !this.def.idString ? new ObjectIdImpl(v) : v]),
      ),
    );
  }
}

function plainKeepDates(v: Record<string, unknown>): Record<string, unknown> {
  return klon(v);
}
