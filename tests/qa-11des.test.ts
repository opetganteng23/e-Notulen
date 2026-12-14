// @vitest-environment node
import { describe, expect, it } from "vitest";
import { gabungNotulensi, type PoinGabung } from "@/lib/gabung-notulensi";
import { notulensiInput } from "@/lib/validasi";

const poin = (id: string | undefined, isi: Partial<PoinGabung> = {}): PoinGabung => ({
  _id: id,
  key: id ?? Math.random().toString(36).slice(2),
  topik: "",
  pembahasan: "",
  klasifikasiNo: null,
  rencanaTindakan: "",
  luaran: "",
  pic: { userId: null, nama: "", email: "", kehadiranId: null },
  target: null,
  status: "Open",
  asalPoinId: null,
  ...isi,
});

/** BUG-P1-010: dua akun mengedit poin berbeda hampir bersamaan. */
describe("gabung notulensi tiga arah", () => {
  const basis = { poin: [poin("a", { topik: "A" }), poin("b", { topik: "B" })], ringkasan: "" };

  it("perubahan di poin berbeda keduanya dipertahankan tanpa bentrok", () => {
    const lokal = { poin: [poin("a", { topik: "A", pembahasan: "dari akun 1" }), poin("b", { topik: "B" })], ringkasan: "" };
    const server = { poin: [poin("a", { topik: "A" }), poin("b", { topik: "B", pembahasan: "dari akun 2" })], ringkasan: "" };
    const g = gabungNotulensi(basis, lokal, server);
    expect(g.poin.map((p) => p.pembahasan)).toEqual(["dari akun 1", "dari akun 2"]);
    expect(g.bentrok).toEqual([]);
  });

  it("kolom sama diubah dua akun: versi lokal dipakai dan dilaporkan", () => {
    const lokal = { poin: [poin("a", { topik: "A", luaran: "x" }), poin("b", { topik: "B" })], ringkasan: "" };
    const server = { poin: [poin("a", { topik: "A", luaran: "y", status: "Selesai" }), poin("b", { topik: "B" })], ringkasan: "" };
    const g = gabungNotulensi(basis, lokal, server);
    expect(g.poin[0].luaran).toBe("x");
    expect(g.poin[0].status).toBe("Selesai");
    expect(g.bentrok).toHaveLength(1);
    expect(g.bentrok[0]).toContain("luaran");
  });

  it("poin baru dari kedua akun ikut, poin yang dihapus akun lain tanpa diubah di sini ikut terhapus", () => {
    const lokal = { poin: [poin("a", { topik: "A" }), poin("b", { topik: "B" }), poin(undefined, { key: "baru1", topik: "Baru lokal" })], ringkasan: "" };
    const server = { poin: [poin("a", { topik: "A" }), poin("c", { topik: "Baru server" })], ringkasan: "ringkasan server" };
    const g = gabungNotulensi(basis, lokal, server);
    expect(g.poin.map((p) => p.topik)).toEqual(["A", "Baru lokal", "Baru server"]);
    expect(g.ringkasan).toBe("ringkasan server");
    expect(g.bentrok).toEqual([]);
  });

  it("poin yang dihapus di sini tetapi diubah akun lain dipertahankan dan dilaporkan", () => {
    const lokal = { poin: [poin("a", { topik: "A" })], ringkasan: "" };
    const server = { poin: [poin("a", { topik: "A" }), poin("b", { topik: "B", luaran: "baru" })], ringkasan: "" };
    const g = gabungNotulensi(basis, lokal, server);
    expect(g.poin.map((p) => p._id)).toEqual(["a", "b"]);
    expect(g.bentrok).toHaveLength(1);
  });
});

/** BUG-P1-001: target harus tanggal; teks sampah ditolak sebagai 400, bukan 500. */
describe("validasi target notulensi", () => {
  it("menerima tanggal ISO WIB dan menolak teks literal", () => {
    expect(notulensiInput.safeParse({ poin: [{ target: "2026-12-25T00:00:00+07:00" }] }).success).toBe(true);
    expect(notulensiInput.safeParse({ poin: [{ target: null }] }).success).toBe(true);
    expect(notulensiInput.safeParse({ poin: [{ target: '$<Kontrol bagian="target" {...k} />T00:00:00+07:00' }] }).success).toBe(false);
  });
});
