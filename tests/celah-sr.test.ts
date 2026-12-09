import { describe, expect, it } from "vitest";
import { cocokTenggat, kunciPengingat } from "@/lib/tindak";
import { labelSurvey, rekapLintas, rekapSurvey } from "@/lib/survey";
import { nilaiKodeQr, nilaiTeks } from "@/lib/pdf/cek-upload";
import { samarkanId } from "@/lib/rapat";

const now = new Date("2026-12-09T03:00:00Z");
const hari = (n: number) => new Date(now.getTime() + n * 864e5);

describe("filter tenggat tindak lanjut (FR-G1)", () => {
  it("lewat, ≤7 hari, tanpa target", () => {
    expect(cocokTenggat(hari(-1), "Open", "lewat", now)).toBe(true);
    expect(cocokTenggat(hari(-1), "Selesai", "lewat", now)).toBe(false);
    expect(cocokTenggat(hari(5), "Open", "7", now)).toBe(true);
    expect(cocokTenggat(hari(10), "Open", "7", now)).toBe(false);
    expect(cocokTenggat(hari(10), "Open", "30", now)).toBe(true);
    expect(cocokTenggat(null, "Open", "tanpa", now)).toBe(true);
    expect(cocokTenggat(hari(1), "Open", "tanpa", now)).toBe(false);
    expect(cocokTenggat(hari(1), "Open", undefined, now)).toBe(true);
  });
});

describe("pengingat email (FR-G3)", () => {
  it("menjelang ≤3 hari, lewat diulang per minggu, selesai tidak", () => {
    expect(kunciPengingat(hari(10), "Open", now)).toBeNull();
    expect(kunciPengingat(hari(2), "Open", now)).toBe("menjelang");
    expect(kunciPengingat(hari(2), "Selesai", now)).toBeNull();
    expect(kunciPengingat(hari(-0.5), "Open", now)).toBe("menjelang");
    expect(kunciPengingat(hari(-2), "On Progress", now)).toBe("lewat:0");
    expect(kunciPengingat(hari(-9), "Open", now)).toBe("lewat:1");
    expect(kunciPengingat(null, "Open", now)).toBeNull();
  });
});

describe("template & rekap survey (FR-I7, FR-I8)", () => {
  it("label template menggantikan bawaan, kosong = bawaan", () => {
    const l = labelSurvey(["Agenda jelas", "", null, "Ruang nyaman", ""]);
    expect(l[0].label).toBe("Agenda jelas");
    expect(l[1].label).toBe("Efektivitas penggunaan waktu");
    expect(rekapSurvey([{ q1: 5, q2: 5, q3: 5, q4: 5, q5: 5 }, { q1: 4, q2: 4, q3: 4, q4: 4, q5: 4 }, { q1: 3, q2: 3, q3: 3, q4: 3, q5: 3 }], 3, ["X"]).rata[0].label).toBe("X");
  });
  it("rekap lintas rapat menggabungkan respon, masukan hanya dari rapat ≥3 responden", () => {
    const x = { q1: 5, q2: 4, q3: 4, q4: 4, q5: 5 };
    const r = rekapLintas([
      { id: "a", nama: "A", respon: [x, x, { ...x, masukan: "bagus" }], hadir: 5 },
      { id: "b", nama: "B", respon: [{ ...x, q1: 1, masukan: "rahasia" }], hadir: 4 },
    ]);
    expect(r.responden).toBe(4);
    expect(r.totalHadir).toBe(9);
    expect(r.tampil).toBe(true);
    expect(r.perRapat[0].masukan).toEqual(["bagus"]);
    expect(r.perRapat[1].masukan).toEqual([]);
    expect(r.perRapat[1].indeks).toBeNull();
    expect(r.rata[0].nilai).toBe(4);
  });
});

describe("cek nomor dokumen PDF unggahan (FR-F2)", () => {
  const harap = { nomor: "RTM-AILO/2026/011", versi: 2 };
  it("cocok, versi lain, dokumen lain, tak terbaca", () => {
    expect(nilaiTeks("RTM-AILO/2026/011 · v2 · Halaman 1 dari 5", harap).status).toBe("cocok");
    expect(nilaiTeks("RTM-AILO/2026/011  v1  Halaman 1", harap).status).toBe("versi_lain");
    expect(nilaiTeks("RTM-AILO/2026/012 · v2", harap).status).toBe("dokumen_lain");
    expect(nilaiTeks("", harap).status).toBe("tidak_terbaca");
  });
  it("QR: cocok, versi lama, dokumen lain", () => {
    const h = { ...harap, kode: "K2", kodeLain: { K1: 1 } };
    expect(nilaiKodeQr("K2", h).status).toBe("cocok");
    expect(nilaiKodeQr("K1", h).status).toBe("versi_lain");
    expect(nilaiKodeQr("ZZ", h).status).toBe("dokumen_lain");
  });
});

describe("privasi NIP (NFR-4)", () => {
  it("menyamarkan bagian tengah", () => {
    expect(samarkanId("19850312")).toBe("19••••12");
    expect(samarkanId("123")).toBe("•••");
    expect(samarkanId("")).toBe("");
  });
});
