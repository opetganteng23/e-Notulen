import { SURVEY_PERTANYAAN } from "@/lib/klasifikasi";

export const MIN_RESPONDEN = 3;
type Resp = { q1: number; q2: number; q3: number; q4: number; q5: number; masukan?: string };

export function rekapSurvey(respon: Resp[], totalHadir: number) {
  const n = respon.length;
  const tampil = n >= MIN_RESPONDEN;
  const rata = SURVEY_PERTANYAAN.map((q) => ({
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
