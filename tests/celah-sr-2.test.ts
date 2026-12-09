import { describe, expect, it } from "vitest";
import { ringkasPerubahanNotulensi } from "@/lib/perubahan";
import { alasanTutup, cekJendela, jendelaDefault } from "@/lib/presensi";
import { pesanAnonimitas } from "@/lib/survey";
import { opsiPeriode, rentangPeriode } from "@/lib/time";

describe("log perubahan notulensi (NFR-5)", () => {
  const a = { _id: "a", topik: "Sasaran mutu", pembahasan: "x", pic: { nama: "Budi" }, target: "2026-12-10T00:00:00+07:00", status: "Open" };
  const b = { _id: "b", topik: "Audit", pembahasan: "y", status: "Open" };
  it("tidak ada perubahan menghasilkan daftar kosong", () => {
    expect(ringkasPerubahanNotulensi({ ringkasan: "r", poin: [a, b] }, { ringkasan: "r ", poin: [{ ...a }, { ...b }] })).toEqual([]);
  });
  it("kolom yang berubah, poin baru, poin dihapus, ringkasan", () => {
    const out = ringkasPerubahanNotulensi(
      { ringkasan: "r", poin: [a, b] },
      { ringkasan: "r2", poin: [{ ...a, pembahasan: "x2", pic: { nama: "Sari" } }, { _id: "c", topik: "Baru" }] },
    );
    expect(out).toEqual(["Ringkasan diubah", "Poin 1 (Sasaran mutu): pembahasan, PIC", "Poin 2 (Baru) ditambah", "Poin 2 (Audit) dihapus"]);
  });
  it("urutan poin dicatat", () => {
    const out = ringkasPerubahanNotulensi({ poin: [a, b] }, { poin: [b, a] });
    expect(out).toEqual(["Poin 1 (Audit): urutan 2 ke 1", "Poin 2 (Sasaran mutu): urutan 1 ke 2"]);
  });
  it("target dibandingkan per tanggal", () => {
    expect(ringkasPerubahanNotulensi({ poin: [a] }, { poin: [{ ...a, target: new Date("2026-12-10T00:00:00+07:00") }] })).toEqual([]);
  });
});

describe("jam QR presensi diatur admin (FR-B2)", () => {
  const mulai = new Date("2026-12-09T02:00:00Z");
  const selesai = new Date("2026-12-09T04:00:00Z");
  const jam = (h: number) => new Date(mulai.getTime() + h * 3600e3);
  it("jendela bawaan lolos", () => {
    const j = jendelaDefault(mulai, selesai);
    expect(cekJendela(j.bukaAt, j.tutupAt, mulai, selesai)).toBeNull();
  });
  it("menolak jendela yang tidak masuk akal", () => {
    expect(cekJendela(jam(1), jam(0.5), mulai, selesai)).toMatch(/setelah jam buka/);
    expect(cekJendela(jam(3), jam(4), mulai, selesai)).toMatch(/sebelum rapat selesai/);
    expect(cekJendela(jam(-3), jam(-1), mulai, selesai)).toMatch(/setelah rapat dimulai/);
    expect(cekJendela(jam(-25), jam(1), mulai, selesai)).toMatch(/24 jam sebelum/);
    expect(cekJendela(jam(0), jam(27), mulai, selesai)).toMatch(/24 jam setelah/);
    expect(cekJendela(new Date("x"), jam(1), mulai, selesai)).toMatch(/tidak valid/);
  });
  it("pesan belum dibuka menyebut jam buka", () => {
    expect(alasanTutup({ bukaAt: jam(-0.5), tutupAt: jam(3), override: "auto" }, "draft", jam(-1))).toMatch(/QR aktif mulai .*08\.30 WIB/);
  });
});

describe("pesan anonimitas survey (FR-I5)", () => {
  it("menyebut jumlah, kekurangan, dan alasannya", () => {
    expect(pesanAnonimitas(0)).toMatch(/^Belum ada responden\. .*kurang 3 lagi/);
    expect(pesanAnonimitas(2)).toMatch(/^Baru 2 responden\. .*kurang 1 lagi.*bisa ditebak/);
  });
});

describe("filter Periode dashboard", () => {
  const now = new Date("2026-12-09T03:00:00Z");
  it("bulan, semester, tahun, tahun tertentu, semua", () => {
    expect(rentangPeriode("bulan", now)).toMatchObject({ dari: "2026-12-01", sampai: "2026-12-31", label: "Desember 2026" });
    expect(rentangPeriode("bulan", new Date("2028-02-10T00:00:00Z"))).toMatchObject({ dari: "2028-02-01", sampai: "2028-02-29" });
    expect(rentangPeriode("semester", now)).toMatchObject({ dari: "2026-07-01", sampai: "2026-12-31", label: "Semester II 2026" });
    expect(rentangPeriode("semester", new Date("2026-03-01T00:00:00Z"))).toMatchObject({ dari: "2026-01-01", sampai: "2026-06-30" });
    expect(rentangPeriode("tahun", now)).toMatchObject({ dari: "2026-01-01", sampai: "2026-12-31" });
    expect(rentangPeriode("2025", now)).toMatchObject({ dari: "2025-01-01", sampai: "2025-12-31" });
    expect(rentangPeriode("1999", now)).toBeNull();
    expect(rentangPeriode(undefined, now)).toBeNull();
    expect(rentangPeriode("ngawur", now)).toBeNull();
  });
  it("memakai tanggal WIB (31 Des 20.00 UTC sudah 1 Jan di WIB)", () => {
    expect(rentangPeriode("tahun", new Date("2026-12-31T20:00:00Z"))).toMatchObject({ dari: "2027-01-01" });
    expect(opsiPeriode(now).map((o) => o.k)).toEqual(["", "bulan", "semester", "tahun", "2025", "2024"]);
  });
});
