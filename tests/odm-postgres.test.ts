// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

process.env.PGLITE_MEMORY = "1";
delete process.env.DATABASE_URL;

const M = async () => {
  const { db } = await import("@/lib/db");
  await db();
  return { ...(await import("@/models")), odm: await import("@/lib/odm") };
};

describe("lapisan dokumen di Postgres", () => {
  let m: Awaited<ReturnType<typeof M>>;
  beforeAll(async () => {
    m = await M();
  });

  it("create + default + findById + revive tipe", async () => {
    const u = await m.Unit.create({ kode: "T1", nama: "Unit Uji" });
    expect(u.induk).toBe("Telkom University");
    const l = await m.Unit.findById(u._id).lean();
    expect(l!.createdAt).toBeInstanceOf(Date);
    expect(String(l!._id)).toBe(String(u._id));
  });

  it("unik: duplikat memberi kode 11000; email dipaksa huruf kecil", async () => {
    const unit = await m.Unit.findOne({ kode: "T1" });
    await m.User.create({ nama: " A ", email: "A@x.test", unitId: unit!._id, passwordHash: "h", roles: ["pic"] });
    await expect(m.User.create({ nama: "B", email: "a@x.test", unitId: unit!._id, passwordHash: "h" })).rejects.toMatchObject({ code: 11000 });
    const u = await m.User.findOne({ email: "A@X.TEST" }).lean();
    expect(u?.nama).toBe("A");
    expect(u?.aktif).toBe(true);
  });

  it("filter: $in, $ne, $gte tanggal, null, regex, sort, limit", async () => {
    const unit = (await m.Unit.findOne({ kode: "T1" }))!;
    const mk = (n: string, d: number, status: string) =>
      m.Rapat.create({ unitId: unit._id, namaRtm: n, mulai: new Date(2026, 0, d), selesai: new Date(2026, 0, d, 2), notulisId: unit._id, penyetujuId: unit._id, status, presensi: { token: "tok-" + n } });
    await mk("Alpha", 1, "draft");
    await mk("Beta", 5, "review");
    await mk("Gamma", 9, "closed");
    expect((await m.Rapat.find({ status: { $in: ["draft", "closed"] } }).lean()).map((r) => r.namaRtm).sort()).toEqual(["Alpha", "Gamma"]);
    expect((await m.Rapat.find({ status: { $ne: "draft" } }).lean()).length).toBe(2);
    expect((await m.Rapat.find({ mulai: { $gte: new Date(2026, 0, 5) } }).sort({ mulai: -1 }).lean()).map((r) => r.namaRtm)).toEqual(["Gamma", "Beta"]);
    expect((await m.Rapat.find({ namaRtm: { $regex: "^al", $options: "i" } }).lean()).length).toBe(1);
    expect((await m.Rapat.find({ nomorDokumen: null }).lean()).length).toBe(3);
    expect((await m.Rapat.find({}).sort({ mulai: 1 }).limit(2).lean()).map((r) => r.namaRtm)).toEqual(["Alpha", "Beta"]);
    expect(await m.Rapat.countDocuments({ unitId: unit._id })).toBe(3);
    const r = await m.Rapat.findOne({ namaRtm: "Alpha" }).lean();
    expect(r!.mulai).toBeInstanceOf(Date);
    expect(r!.tempat.jenis).toBe("ruang");
  });

  it("findOneAndUpdate: transisi status bersyarat, $push, $inc, 'before' vs 'after'", async () => {
    const r = (await m.Rapat.findOne({ namaRtm: "Alpha" }))!;
    const salah = await m.Rapat.findOneAndUpdate({ _id: r._id, status: "review" }, { $set: { status: "berlangsung" } }, { returnDocument: "after" });
    expect(salah).toBeNull();
    const ok = await m.Rapat.findOneAndUpdate(
      { _id: r._id, status: "draft" },
      { $set: { status: "berlangsung", "presensi.override": "tutup" }, $inc: { versiAktif: 1 }, $push: { revisiCatatan: { oleh: "x", catatan: "c", at: new Date(), jenis: "revisi" } } },
      { returnDocument: "after" },
    );
    expect(ok!.status).toBe("berlangsung");
    expect(ok!.presensi.override).toBe("tutup");
    expect(ok!.presensi.token).toBe("tok-Alpha");
    expect(ok!.versiAktif).toBe(2);
    expect(ok!.revisiCatatan[0].at).toBeInstanceOf(Date);
    const before = await m.Rapat.findOneAndUpdate({ _id: r._id }, { $set: { agenda: "baru" } });
    expect(before!.agenda).toBe("");
  });

  it("dua transisi bersamaan: hanya satu yang menang", async () => {
    const r = (await m.Rapat.findOne({ namaRtm: "Beta" }))!;
    const hasil = await Promise.all([1, 2, 3, 4].map(() => m.Rapat.findOneAndUpdate({ _id: r._id, status: "review" }, { $set: { status: "menunggu_ttd" } }, { returnDocument: "after" })));
    expect(hasil.filter(Boolean).length).toBe(1);
  });

  it("counter nomor dokumen: $inc path bertingkat atomik", async () => {
    const unit = (await m.Unit.findOne({ kode: "T1" }))!;
    const out = await Promise.all([1, 2, 3, 4, 5].map(() => m.Unit.findOneAndUpdate({ _id: unit._id }, { $inc: { "counterNomor.2026": 1 } }, { returnDocument: "after" })));
    expect(out.map((u) => u!.counterNomor["2026"]).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("upsert $setOnInsert + batas laju atomik bersamaan", async () => {
    const { batasLajuBersama } = await import("@/lib/laju");
    const hasil = await Promise.all(Array.from({ length: 8 }, () => batasLajuBersama("uji", 5, 60_000)));
    expect(hasil.filter(Boolean).length).toBe(5);
    await m.Pengingat.updateOne({ poinId: new m.odm.Types.ObjectId(), kunci: "k" }, { $setOnInsert: { ke: "a@b" } }, { upsert: true });
    const p = new m.odm.Types.ObjectId();
    await Promise.all([1, 2, 3].map(() => m.Pengingat.updateOne({ poinId: p, kunci: "k" }, { $setOnInsert: { ke: "a@b" } }, { upsert: true })));
    expect(await m.Pengingat.countDocuments({ poinId: p })).toBe(1);
    expect(await m.Pengingat.exists({ poinId: p, kunci: "k" })).toBeTruthy();
  });

  it("dokumen final: signers dapat _id, $elemMatch + posisi $", async () => {
    const rid = new m.odm.Types.ObjectId();
    const uid = new m.odm.Types.ObjectId();
    const dok = await m.DokumenFinal.create({
      rapatId: rid, versi: 1, nomorDokumen: "N", kodeVerifikasi: "K1", snapshot: { a: 1 },
      signers: [{ peran: "penyetuju", userId: uid }, { peran: "notulis", userId: uid }],
    });
    const s2 = dok.signers[1];
    expect(s2._id).toBeTruthy();
    const ok = await m.DokumenFinal.findOneAndUpdate(
      { _id: dok._id, status: "menunggu_ttd", signers: { $elemMatch: { _id: s2._id, status: "pending" } } },
      { $set: { "signers.$.status": "signed", "signers.$.signedAt": new Date() } },
      { returnDocument: "after" },
    );
    expect(ok!.signers[1].status).toBe("signed");
    expect(ok!.signers[1].signedAt).toBeInstanceOf(Date);
    expect(ok!.signers[0].status).toBe("pending");
    const lagi = await m.DokumenFinal.findOneAndUpdate({ _id: dok._id, signers: { $elemMatch: { _id: s2._id, status: "pending" } } }, { $set: { "signers.$.status": "rejected" } });
    expect(lagi).toBeNull();
    await expect(m.DokumenFinal.create({ rapatId: rid, versi: 1, nomorDokumen: "N", kodeVerifikasi: "K2", snapshot: {} })).rejects.toMatchObject({ code: 11000 });
  });

  it("dokumen hidup: save(), toObject(), deleteOne()", async () => {
    const d = (await m.DokumenFinal.findOne({ kodeVerifikasi: "K1" }))!;
    d.uploadTtd = { key: "k", status: "menunggu" };
    d.markModified("uploadTtd");
    await d.save();
    const lagi = (await m.DokumenFinal.findOne({ kodeVerifikasi: "K1" }).lean())!;
    expect(lagi.uploadTtd?.key).toBe("k");
    expect(d.toObject().signers.length).toBe(2);
    await d.deleteOne();
    expect(await m.DokumenFinal.findOne({ kodeVerifikasi: "K1" })).toBeNull();
  });

  it("kehadiran: unik parsial (idKey) hanya untuk yang belum dihapus", async () => {
    const rid = new m.odm.Types.ObjectId();
    const base = { rapatId: rid, nama: "P", idKey: "123" };
    const a = await m.Kehadiran.create(base);
    await expect(m.Kehadiran.create(base)).rejects.toMatchObject({ code: 11000 });
    await m.Kehadiran.updateOne({ _id: a._id }, { $set: { dihapus: { oleh: "x", alasan: "y", at: new Date() } } });
    await m.Kehadiran.create(base); // boleh lagi setelah yang lama dihapus
    expect(await m.Kehadiran.countDocuments({ rapatId: rid, dihapus: null })).toBe(1);
    expect(await m.Kehadiran.exists({ rapatId: rid, deviceId: null, dihapus: null })).toBeTruthy();
  });

  it("aggregate: $match/$group/$sum/$first/$sort", async () => {
    const rid = new m.odm.Types.ObjectId();
    for (const s of ["Open", "Selesai"]) {
      await m.TindakLanjut.create({ rapatId: rid, poinId: rid, status: s, catatan: s });
      await new Promise((r) => setTimeout(r, 5));
    }
    const rows = await m.TindakLanjut.aggregate([
      { $match: { poinId: { $in: [rid] } } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: "$poinId", status: { $first: "$status" }, at: { $first: "$createdAt" } } },
    ]);
    expect(rows.length).toBe(1);
    expect(rows[0].status).toBe("Selesai");
    expect(rows[0].at).toBeInstanceOf(Date);
    expect(String(rows[0]._id)).toBe(String(rid));
    const g = await m.Rapat.aggregate([{ $match: {} }, { $group: { _id: "$status", n: { $sum: 1 } } }]);
    expect(g.reduce((a, x) => a + x.n, 0)).toBe(3);
  });
});
