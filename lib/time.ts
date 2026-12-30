// Semua waktu disimpan UTC, ditampilkan dalam WIB (Asia/Jakarta).
export const TZ = "Asia/Jakarta";

export function fmtTanggal(d: Date | string, opts: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "numeric", month: "long", year: "numeric", ...opts }).format(new Date(d));
}
export function fmtHariTanggal(d: Date | string) {
  return new Intl.DateTimeFormat("id-ID", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
}
export function fmtJam(d: Date | string) {
  return new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(d)).replace(":", ".");
}
export function fmtTanggalPendek(d: Date | string) {
  return new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(new Date(d));
}
export function fmtWaktu(d: Date | string) {
  return `${fmtTanggalPendek(d)} ${fmtJam(d)}`;
}
/** "2026-12-07" + "16:00" (WIB) -> Date UTC */
export function wibToDate(tanggal: string, jam: string) {
  return new Date(`${tanggal}T${jam}:00+07:00`);
}
/** Date -> "2026-12-07" menurut WIB */
export function dateToWibYmd(d: Date | string) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));
  return p;
}
export function dateToWibHm(d: Date | string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(d));
}
export function tahunWib(d: Date | string) {
  return Number(dateToWibYmd(d).slice(0, 4));
}

export const sekarang = () => new Date();
export const hariKeDepan = (n: number) => new Date(Date.now() + n * 864e5);

/**
 * Filter "Periode" di dashboard (wireframe): bulan ini, semester ini, tahun ini, atau satu tahun tertentu.
 * Mengembalikan rentang tanggal WIB (YYYY-MM-DD, inklusif) atau null untuk "semua".
 */
export function rentangPeriode(kode: string | undefined, now = new Date()): { dari: string; sampai: string; label: string } | null {
  const ymd = dateToWibYmd(now);
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const akhirBulan = (th: number, bl: number) => String(new Date(Date.UTC(th, bl, 0)).getUTCDate()).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  if (kode === "bulan") return { dari: `${y}-${mm}-01`, sampai: `${y}-${mm}-${akhirBulan(y, m)}`, label: fmtTanggal(now, { day: undefined }) };
  if (kode === "semester") return m <= 6 ? { dari: `${y}-01-01`, sampai: `${y}-06-30`, label: `Semester I ${y}` } : { dari: `${y}-07-01`, sampai: `${y}-12-31`, label: `Semester II ${y}` };
  if (kode === "tahun") return { dari: `${y}-01-01`, sampai: `${y}-12-31`, label: `Tahun ${y}` };
  if (kode && /^\d{4}$/.test(kode)) {
    const t = Number(kode);
    if (t >= 2000 && t <= y + 1) return { dari: `${t}-01-01`, sampai: `${t}-12-31`, label: `Tahun ${t}` };
  }
  return null;
}

export function opsiPeriode(now = new Date()) {
  const y = Number(dateToWibYmd(now).slice(0, 4));
  return [
    { k: "", l: "Semua periode" },
    { k: "bulan", l: "Bulan ini" },
    { k: "semester", l: "Semester ini" },
    { k: "tahun", l: `Tahun ini (${y})` },
    { k: String(y - 1), l: `Tahun ${y - 1}` },
    { k: String(y - 2), l: `Tahun ${y - 2}` },
  ];
}

/** Selisih hari kalender WIB dari `now` ke `target`: 0 = hari ini, negatif = sudah lewat. */
export function sisaHari(target: Date | string, now = new Date()) {
  const t = (d: Date | string) => Date.parse(`${dateToWibYmd(d)}T00:00:00Z`);
  return Math.round((t(target) - t(now)) / 864e5);
}

/** Rentang semester kalender (WIB). geser -1 = semester sebelumnya. */
export function semester(geser = 0, now = new Date()) {
  const ymd = dateToWibYmd(now);
  const n = Number(ymd.slice(0, 4)) * 2 + (Number(ymd.slice(5, 7)) <= 6 ? 0 : 1) + geser;
  const y = Math.floor(n / 2);
  return n % 2 === 0 ? { dari: `${y}-01-01`, sampai: `${y}-06-30` } : { dari: `${y}-07-01`, sampai: `${y}-12-31` };
}
