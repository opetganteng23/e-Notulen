import type { RekapSurvey } from "@/lib/survey";

/** Isi rapat yang dibekukan saat disetujui. PDF selalu dirender dari ini (FR-E5). */
export type Snapshot = {
  versi: number;
  nomorDokumen: string;
  kodeVerifikasi: string;
  unit: { kode: string; nama: string; induk: string; alamat: string };
  namaRtm: string;
  mulai: string;
  selesai: string;
  tempat: { jenis: string; ruang: string; linkZoom: string };
  agenda: string;
  materi: number[];
  notulis: { nama: string; jabatan: string };
  penyetuju: { nama: string; jabatan: string };
  ringkasan: string;
  poin: {
    no: number;
    topik: string;
    pembahasan: string;
    klasifikasiNo: number | null;
    rencanaTindakan: string;
    luaran: string;
    pic: string;
    target: string | null;
    status: string;
  }[];
  hadir: { nama: string; idNomor: string; jabatan: string; unit: string; checkInAt: string; sumber: string; ttdKey: string | null }[];
  survey: RekapSurvey | null;
  foto: { key: string; caption: string }[];
  materiPdf: { key: string; namaFile: string }[];
  disetujuiAt: string;
};
