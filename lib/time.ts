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
