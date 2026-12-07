import { describe, expect, it } from "vitest";
import { buatIdKey, jendelaDefault, presensiAktif, surveyMasihBuka, batasLaju } from "@/lib/presensi";
import { rekapSurvey } from "@/lib/survey";
import { tokenBase62 } from "@/lib/token";
import { wibToDate, fmtJam, dateToWibYmd } from "@/lib/time";

describe("token QR", () => {
  it("12 karakter base62 dan acak", () => {
    const a = tokenBase62(12);
    expect(a).toMatch(/^[0-9A-Za-z]{12}$/);
    expect(new Set(Array.from({ length: 200 }, () => tokenBase62(12))).size).toBe(200);
  });
});

describe("aturan duplikat (idKey)", () => {
  it("NIP internal dinormalisasi", () => {
    expect(buatIdKey({ kategori: "internal", idNomor: " 1990.01-23 ", nama: "A" })).toBe("19900123");
  });
  it("mitra dengan ID / email", () => {
    expect(buatIdKey({ kategori: "mitra", idNomor: "abc 1", nama: "A" })).toBe("ext:ABC1");
    expect(buatIdKey({ kategori: "tamu", email: " Budi@Mail.com ", nama: "Budi" })).toBe("ext:budi@mail.com");
  });
  it("tamu tanpa ID & email memakai nama + instansi, kebal beda huruf/aksen", () => {
    const a = buatIdKey({ kategori: "tamu", nama: "José  Ramírez", unit: "PT. Contoh" });
    const b = buatIdKey({ kategori: "tamu", nama: "jose ramirez", unit: "pt contoh" });
    expect(a).toBe(b);
    expect(a.startsWith("tamu:")).toBe(true);
  });
});

describe("jendela presensi", () => {
  const mulai = wibToDate("2026-12-07", "16:00");
  const selesai = wibToDate("2026-12-07", "16:30");
  const j = jendelaDefault(mulai, selesai);
  it("default 30 menit sebelum s.d. 30 menit setelah", () => {
    expect(fmtJam(j.bukaAt)).toBe("15.30");
    expect(fmtJam(j.tutupAt)).toBe("17.00");
  });
  it("aktif di dalam jendela, override menang, status review menutup", () => {
    expect(presensiAktif({ ...j, override: "auto" }, "berlangsung", wibToDate("2026-12-07", "15:45"))).toBe(true);
    expect(presensiAktif({ ...j, override: "auto" }, "berlangsung", wibToDate("2026-12-07", "17:01"))).toBe(false);
    expect(presensiAktif({ ...j, override: "buka" }, "berlangsung", wibToDate("2026-12-08", "09:00"))).toBe(true);
    expect(presensiAktif({ ...j, override: "tutup" }, "berlangsung", wibToDate("2026-12-07", "16:10"))).toBe(false);
    expect(presensiAktif({ ...j, override: "buka" }, "review", wibToDate("2026-12-07", "16:10"))).toBe(false);
  });
  it("survey bisa diisi sampai 24 jam setelah selesai", () => {
    expect(surveyMasihBuka(selesai, wibToDate("2026-12-08", "16:29"))).toBe(true);
    expect(surveyMasihBuka(selesai, wibToDate("2026-12-08", "16:31"))).toBe(false);
  });
  it("tanggal WIB", () => expect(dateToWibYmd(new Date("2026-12-07T18:00:00Z"))).toBe("2026-12-08"));
});

describe("rekap survey", () => {
  it("disembunyikan bila responden < 3", () => {
    const r = rekapSurvey([{ q1: 5, q2: 5, q3: 5, q4: 5, q5: 5 }], 10);
    expect(r.tampil).toBe(false);
    expect(r.indeks).toBeNull();
    expect(r.masukan).toEqual([]);
  });
  it("indeks = rata-rata semua aspek / 5", () => {
    const x = { q1: 4, q2: 4, q3: 4, q4: 4, q5: 4 };
    const r = rekapSurvey([x, x, { ...x, masukan: " bagus " }], 5);
    expect(r.indeks).toBe(80);
    expect(r.rata[0].nilai).toBe(4);
    expect(r.masukan).toEqual(["bagus"]);
  });
});

describe("batas laju", () => {
  it("menolak setelah melewati batas per kunci", () => {
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) expect(batasLaju("uji", 5, 60_000, t + i)).toBe(true);
    expect(batasLaju("uji", 5, 60_000, t + 10)).toBe(false);
    expect(batasLaju("uji", 5, 60_000, t + 61_000)).toBe(true);
  });
});
