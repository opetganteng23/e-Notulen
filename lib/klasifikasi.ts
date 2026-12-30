/** 13 klasifikasi / Materi RTM standar (sama dengan form AMES). */
export const KLASIFIKASI: { no: number; label: string; pendek: string }[] = [
  { no: 1, label: "Tindak lanjut RTM sebelumnya", pendek: "Tindak lanjut RTM" },
  { no: 2, label: "Perubahan isu internal & eksternal", pendek: "Isu internal & eksternal" },
  { no: 3, label: "Kinerja proses & kesesuaian layanan", pendek: "Kinerja proses & layanan" },
  { no: 4, label: "Kinerja external provider", pendek: "External provider" },
  { no: 5, label: "Pencapaian sasaran (Sarmut, KM)", pendek: "Pencapaian sasaran" },
  { no: 6, label: "Umpan balik pihak berkepentingan", pendek: "Umpan balik" },
  { no: 7, label: "Hasil audit", pendek: "Hasil audit" },
  { no: 8, label: "Status PTPP", pendek: "Status PTPP" },
  { no: 9, label: "Kecukupan sumber daya", pendek: "Sumber daya" },
  { no: 10, label: "Penilaian risiko & peluang", pendek: "Risiko & peluang" },
  { no: 11, label: "Rekomendasi peningkatan", pendek: "Rekomendasi" },
  { no: 12, label: "Kepatuhan ITSMS (Dit. PuTI)", pendek: "ITSMS" },
  { no: 13, label: "Tren penilaian EOMS (Fakultas/Prodi)", pendek: "EOMS" },
];
export const labelKlasifikasi = (no: number) => KLASIFIKASI.find((k) => k.no === no)?.label ?? `#${no}`;

export const SURVEY_PERTANYAAN = [
  { key: "q1", label: "Kesesuaian agenda dengan pembahasan" },
  { key: "q2", label: "Efektivitas penggunaan waktu" },
  { key: "q3", label: "Kejelasan keputusan & tindak lanjut" },
  { key: "q4", label: "Fasilitas / media (ruang atau Zoom)" },
  { key: "q5", label: "Kepuasan keseluruhan" },
] as const;
export type SurveyKey = (typeof SURVEY_PERTANYAAN)[number]["key"];

export const STATUS_POIN = ["Open", "On Progress", "Selesai"] as const;
export type StatusPoin = (typeof STATUS_POIN)[number];
/** Label tampilan status tindak lanjut. Nilai di database dan di PDF tetap Open / On Progress / Selesai. */
export const LABEL_POIN: Record<string, string> = { Open: "Belum mulai", "On Progress": "Berjalan", Selesai: "Selesai" };
export const labelPoin = (s: string) => LABEL_POIN[s] ?? s;

export const STATUS_RAPAT = ["draft", "berlangsung", "review", "menunggu_ttd", "closed"] as const;
export type StatusRapat = (typeof STATUS_RAPAT)[number];
export const LABEL_STATUS: Record<StatusRapat, string> = {
  draft: "Draf",
  berlangsung: "Berlangsung",
  review: "Ditinjau",
  menunggu_ttd: "Menunggu TTD",
  closed: "Selesai",
};
export const ROLES = ["admin", "notulis", "penyetuju", "pic", "auditor"] as const;
export type Role = (typeof ROLES)[number];
export const LABEL_PERAN: Record<string, string> = { admin: "Admin", notulis: "Notulis", penyetuju: "Penyetuju", pic: "PIC", auditor: "Auditor", peserta: "Peserta" };
export const labelPeran = (r: string) => LABEL_PERAN[r] ?? r.charAt(0).toUpperCase() + r.slice(1);
