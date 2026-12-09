import { z } from "zod";
import { ROLES } from "@/lib/klasifikasi";

export const rapatInput = z.object({
  namaRtm: z.string().trim().min(3).max(200),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  jamMulai: z.string().regex(/^\d{2}:\d{2}$/),
  jamSelesai: z.string().regex(/^\d{2}:\d{2}$/),
  tempat: z.object({ jenis: z.enum(["ruang", "zoom", "hybrid"]), ruang: z.string().max(200).default(""), linkZoom: z.string().max(500).default("") }),
  agenda: z.string().max(2000).default(""),
  materi: z.array(z.number().int().min(1).max(13)).min(1, "Pilih minimal 1 materi"),
  notulisId: z.string().min(1),
  penyetujuId: z.string().min(1),
  undangan: z.array(z.string().max(200)).max(300).default([]),
  opsi: z.object({ ttdPeserta: z.boolean().default(false), survey: z.boolean().default(true) }).default({ ttdPeserta: false, survey: true }),
  bukaRuang: z.boolean().default(false),
});

export const poinInput = z.object({
  _id: z.string().optional(),
  topik: z.string().max(500).default(""),
  pembahasan: z.string().max(5000).default(""),
  klasifikasiNo: z.number().int().min(1).max(13).nullable().default(null),
  rencanaTindakan: z.string().max(3000).default(""),
  luaran: z.string().max(2000).default(""),
  pic: z.object({ userId: z.string().nullable().default(null), nama: z.string().max(200).default(""), email: z.string().max(200).default(""), kehadiranId: z.string().nullable().default(null) }).default({ userId: null, nama: "", email: "", kehadiranId: null }),
  target: z.string().nullable().default(null),
  status: z.enum(["Open", "On Progress", "Selesai"]).default("Open"),
  asalPoinId: z.string().nullable().optional(),
});
export const notulensiInput = z.object({ poin: z.array(poinInput).max(200), ringkasan: z.string().max(10000).default(""), baseUpdatedAt: z.string().nullable().optional() });

export const checkinInput = z.object({
  kategori: z.enum(["internal", "mitra", "tamu"]),
  idNomor: z.string().trim().max(40).default(""),
  nama: z.string().trim().min(2, "Nama wajib diisi").max(120),
  jabatan: z.string().trim().max(120).default(""),
  unit: z.string().trim().max(160).default(""),
  email: z.union([z.string().trim().email("Email tidak valid").max(160), z.literal("")]).default(""),
  ttd: z.string().max(400_000).nullable().default(null), // data URL PNG
  website: z.string().max(0).optional(), // honeypot: harus kosong
});
/** Check-in lewat akun login: identitas diambil dari akun, klien hanya boleh mengirim tanda tangan. */
export const checkinAkunInput = z.object({
  ttd: z.string().max(400_000).nullable().default(null), // data URL PNG
  website: z.string().max(0).optional(), // honeypot: harus kosong
});
export const surveyInput = z.object({
  q1: z.number().int().min(1).max(5),
  q2: z.number().int().min(1).max(5),
  q3: z.number().int().min(1).max(5),
  q4: z.number().int().min(1).max(5),
  q5: z.number().int().min(1).max(5),
  masukan: z.string().max(500).default(""),
});

export const userInput = z.object({
  nama: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  nip: z.string().trim().max(40).default(""),
  jabatan: z.string().trim().max(120).default(""),
  roles: z.array(z.enum(ROLES)).min(1),
  password: z.string().min(8).max(100).optional(),
  aktif: z.boolean().default(true),
});

export const daftarInput = z.object({
  nama: z.string().trim().min(2, "minimal 2 karakter").max(120),
  email: z.string().trim().email("tidak valid"),
  nip: z.string().trim().max(40).default(""),
  jabatan: z.string().trim().max(120).default(""),
  password: z.string().min(8, "minimal 8 karakter").max(100),
});
