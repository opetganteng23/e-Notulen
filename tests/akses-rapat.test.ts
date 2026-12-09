// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

process.env.PGLITE_MEMORY = "1";
delete process.env.DATABASE_URL;

/** Akses PER RAPAT: hanya pihak terlibat yang bisa melihat; satu unit saja tidak cukup. */
describe("akses per rapat", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let M: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let A: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const orang: Record<string, any> = {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rapat: Record<string, any> = {};

  const sesi = (k: string, roles: string[]) => ({ id: String(orang[k]._id), nama: k, email: `${k}@x.test`, jabatan: "", roles, unitId: String(orang[k].unitId) });

  beforeAll(async () => {
    const { db } = await import("@/lib/db");
    await db();
    M = await import("@/models");
    A = await import("@/lib/rapat");
    const unit = await M.Unit.create({ kode: "U1", nama: "Unit 1" });
    const unit2 = await M.Unit.create({ kode: "U2", nama: "Unit 2" });
    const mk = async (k: string, roles: string[], u = unit) => (orang[k] = await M.User.create({ nama: k, email: `${k}@x.test`, unitId: u._id, roles, passwordHash: "h" }));
    await mk("admin", ["admin"]);
    await mk("notulis", ["notulis"]);
    await mk("penyetuju", ["penyetuju"]);
    await mk("pic", ["pic"]);
    await mk("peserta", []);
    await mk("orangLain", ["pic"]); // satu unit, tidak terlibat
    await mk("auditor", ["auditor"], unit2);
    const base = { unitId: unit._id, namaRtm: "RTM Uji", mulai: new Date(), selesai: new Date(Date.now() + 3600_000), notulisId: orang.notulis._id, penyetujuId: orang.penyetuju._id, dibuatOleh: orang.admin._id };
    rapat.draft = await M.Rapat.create({ ...base, presensi: { token: "tokendraft01", override: "auto" }, poin: [{ topik: "t", pic: { userId: orang.pic._id, nama: "pic", email: "", kehadiranId: null } }] });
    rapat.final = await M.Rapat.create({ ...base, status: "closed", presensi: { token: "tokenfinal01", override: "auto" } });
    await M.Kehadiran.create({ rapatId: rapat.draft._id, userId: orang.peserta._id, nama: "peserta", idKey: `akun:${orang.peserta._id}` });
  });

  const lihat = async (k: string, roles: string[], r: string) => A.bolehLihat(sesi(k, roles), await M.Rapat.findById(rapat[r]._id).lean());

  it("pihak terlibat boleh, orang satu unit yang tidak terlibat tidak boleh", async () => {
    expect(await lihat("admin", ["admin"], "draft")).toBe(true);
    expect(await lihat("notulis", ["notulis"], "draft")).toBe(true);
    expect(await lihat("penyetuju", ["penyetuju"], "draft")).toBe(true);
    expect(await lihat("pic", ["pic"], "draft")).toBe(true);
    expect(await lihat("peserta", [], "draft")).toBe(true);
    expect(await lihat("orangLain", ["pic"], "draft")).toBe(false);
    expect(await lihat("peserta", [], "final")).toBe(false); // hanya hadir di rapat draft
  });

  it("auditor lintas unit hanya untuk rapat final", async () => {
    expect(await lihat("auditor", ["auditor"], "final")).toBe(true);
    expect(await lihat("auditor", ["auditor"], "draft")).toBe(false);
  });

  it("scopeRapat memberi daftar yang sama dengan bolehLihat", async () => {
    const ids = async (k: string, roles: string[]) => (await M.Rapat.find(await A.scopeRapat(sesi(k, roles)), { _id: 1 }).lean()).map((x: { _id: unknown }) => String(x._id)).sort();
    const d = String(rapat.draft._id);
    const f = String(rapat.final._id);
    expect(await ids("peserta", [])).toEqual([d]);
    expect(await ids("pic", ["pic"])).toEqual([d]);
    expect(await ids("orangLain", ["pic"])).toEqual([]);
    expect(await ids("admin", ["admin"])).toEqual([d, f].sort());
    expect(await ids("auditor", ["auditor"])).toEqual([f]);
  });
});
