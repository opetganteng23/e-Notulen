import { SURVEY_PERTANYAAN } from "@/lib/klasifikasi";

export const MIN_RESPONDEN = 3;
type Resp = { q1: number; q2: number; q3: number; q4: number; q5: number; masukan?: string };

/**
 * FR-I8: label lima pertanyaan survey. Template unit (bila diatur) menggantikan teks bawaan;
 * skala dan jumlah pertanyaan tetap 5 agar rekap lintas rapat bisa dibandingkan.
 */
export function labelSurvey(custom?: (string | null | undefined)[] | null) {
  return SURVEY_PERTANYAAN.map((q, i) => ({ key: q.key, label: (custom?.[i] ?? "").trim() || q.label }));
}

export function rekapSurvey(respon: Resp[], totalHadir: number, labels?: (string | null | undefined)[] | null) {
  const n = respon.length;
  const tampil = n >= MIN_RESPONDEN;
  const rata = labelSurvey(labels).map((q) => ({
    key: q.key,
    label: q.label,
    nilai: n ? Math.round((respon.reduce((s, r) => s + r[q.key], 0) / n) * 10) / 10 : 0,
  }));
  const semua = n ? respon.reduce((s, r) => s + r.q1 + r.q2 + r.q3 + r.q4 + r.q5, 0) / (n * 5) : 0;
  const indeks = Math.round((semua / 5) * 100);
  const masukan = respon.map((r) => (r.masukan ?? "").trim()).filter(Boolean);
  return { responden: n, totalHadir, tampil, rata: tampil ? rata : [], indeks: tampil ? indeks : null, masukan: tampil ? masukan : [] };
}
export type RekapSurvey = ReturnType<typeof rekapSurvey>;

export function bulatkanKeJam(d = new Date()) {
  const x = new Date(d);
  x.setUTCMinutes(0, 0, 0);
  return x;
}

/**
 * FR-I7: rekap lintas rapat per periode. Rata-rata dihitung dari semua respon (bobot sama per responden).
 * Rincian per rapat dan masukan hanya dari rapat dengan ≥ 3 responden, agar jawaban tidak bisa ditebak.
 */
export function rekapLintas(rapat: { id: string; nama: string; respon: Resp[]; hadir: number }[], labels?: (string | null | undefined)[] | null) {
  const semua = rapat.flatMap((r) => r.respon);
  const totalHadir = rapat.reduce((s, r) => s + r.hadir, 0);
  const gabung = rekapSurvey(semua, totalHadir, labels);
  const perRapat = rapat.map((r) => {
    const x = rekapSurvey(r.respon, r.hadir, labels);
    return { id: r.id, nama: r.nama, responden: x.responden, hadir: r.hadir, indeks: x.indeks, masukan: x.masukan };
  });
  return { ...gabung, jumlahRapat: rapat.length, perRapat };
}
export type RekapLintas = ReturnType<typeof rekapLintas>;
