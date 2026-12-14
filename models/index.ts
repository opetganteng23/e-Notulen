import { randomUUID } from "crypto";
import { Model, Types } from "@/lib/odm";
import type { Role, StatusPoin, StatusRapat } from "@/lib/klasifikasi";

type Oid = Types.ObjectId;
const idx = (ekspr: string, nama: string) => `CREATE INDEX IF NOT EXISTS {T}_${nama} ON {T} (${ekspr})`;
const uniq = (ekspr: string, nama: string, where = "") => `CREATE UNIQUE INDEX IF NOT EXISTS {T}_${nama} ON {T} (${ekspr})${where ? ` WHERE ${where}` : ""}`;
const f = (p: string) => `(data #>> '{${p.split(".").join(",")}}')`;
const tanpa = (p: string) => `(data #> '{${p}}' IS NULL OR data #> '{${p}}' = 'null'::jsonb)`;

/* ---------- Unit / SOTK ---------- */
export type UnitT = {
  kode: string;
  nama: string;
  induk: string;
  alamat: string;
  counterNomor: Record<string, number>; // tahun -> nomor terakhir
  surveyPertanyaan: string[]; // FR-I8: 5 label pertanyaan survey unit (kosong = bawaan)
  createdAt: Date;
  updatedAt: Date;
};
export const Unit = new Model<UnitT>({
  tabel: "c_unit",
  timestamps: "penuh",
  defaults: () => ({ induk: "Telkom University", alamat: "Jl. Telekomunikasi No. 1, Terusan Buahbatu, Bandung 40257", counterNomor: {}, surveyPertanyaan: [] }),
  dates: ["createdAt", "updatedAt"],
  ids: [],
  arrays: ["surveyPertanyaan"],
  ddl: [uniq(f("kode"), "kode")],
});

/* ---------- Pengguna ---------- */
export type UserT = {
  nama: string;
  email: string;
  nip: string | null;
  jabatan: string;
  unitId: Oid;
  roles: Role[];
  passwordHash: string;
  aktif: boolean;
  menunggu?: boolean; // mendaftar sendiri, belum disetujui admin
  createdAt: Date;
  updatedAt: Date;
};
export type UserDoc = UserT & { _id: Oid };
export const User = new Model<UserT>({
  tabel: "c_user",
  timestamps: "penuh",
  defaults: () => ({ nip: null, jabatan: "", roles: [], aktif: true }),
  lower: ["email"],
  trim: ["nama", "email", "nip"],
  dates: ["createdAt", "updatedAt"],
  ids: ["unitId"],
  arrays: ["roles"],
  ddl: [uniq(f("email"), "email"), idx(f("unitId"), "unit")],
});

/* ---------- Rapat ---------- */
export type Pic = { userId: Oid | null; nama: string; email: string; kehadiranId: Oid | null };
export type Poin = {
  _id: Oid;
  no?: number;
  topik: string;
  pembahasan: string;
  klasifikasiNo: number | null;
  rencanaTindakan: string;
  luaran: string;
  pic: Pic;
  target: Date | null;
  status: StatusPoin;
  asalPoinId: Oid | null;
};
export type RevisiCatatan = { oleh?: string; catatan?: string; at?: Date; jenis?: string };
export type RapatT = {
  nomorDokumen: string | null;
  /** Nomor yang sudah diambil dari counter saat Setujui tetapi PDF belum jadi; dipakai ulang agar nomor tidak terbuang. */
  nomorCadangan?: string | null;
  /** Naik setiap autosave notulensi; dipakai untuk deteksi edit bersamaan. */
  notulensiVersi?: number;
  unitId: Oid;
  namaRtm: string;
  mulai: Date;
  selesai: Date;
  tempat: { jenis: "ruang" | "zoom" | "hybrid"; ruang: string; linkZoom: string };
  agenda: string;
  materi: number[];
  notulisId: Oid;
  penyetujuId: Oid;
  undangan: string[];
  status: StatusRapat;
  versiAktif: number;
  presensi: { token: string; bukaAt?: Date; tutupAt?: Date; override: "auto" | "buka" | "tutup"; jendelaKustom: boolean };
  opsi: { ttdPeserta: boolean; survey: boolean };
  surveyLabel: string[]; // salinan template survey unit saat rapat dibuat (FR-I8)
  ringkasan: string;
  poin: Poin[];
  revisiCatatan: RevisiCatatan[];
  lockedAt: Date | null;
  closedAt: Date | null;
  dibuatOleh?: Oid;
  notulensiUpdatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
export type RapatDoc = RapatT & { _id: Oid };
export const Rapat = new Model<RapatT>({
  tabel: "c_rapat",
  timestamps: "penuh",
  defaults: () => ({
    nomorDokumen: null,
    tempat: { jenis: "ruang", ruang: "", linkZoom: "" },
    agenda: "",
    materi: [],
    undangan: [],
    status: "draft",
    versiAktif: 1,
    presensi: { override: "auto", jendelaKustom: false },
    opsi: { ttdPeserta: false, survey: true },
    surveyLabel: [],
    ringkasan: "",
    poin: [],
    revisiCatatan: [],
    lockedAt: null,
    closedAt: null,
    notulensiUpdatedAt: null,
  }),
  elemDefaults: {
    poin: () => ({ topik: "", pembahasan: "", klasifikasiNo: null, rencanaTindakan: "", luaran: "", pic: { userId: null, nama: "", email: "", kehadiranId: null }, target: null, status: "Open", asalPoinId: null }),
  },
  subIds: ["poin"],
  trim: ["namaRtm"],
  dates: ["mulai", "selesai", "presensi.bukaAt", "presensi.tutupAt", "poin.target", "revisiCatatan.at", "lockedAt", "closedAt", "notulensiUpdatedAt", "createdAt", "updatedAt"],
  ids: ["unitId", "notulisId", "penyetujuId", "dibuatOleh", "poin._id", "poin.pic.userId", "poin.pic.kehadiranId", "poin.asalPoinId"],
  arrays: ["materi", "undangan", "surveyLabel", "poin", "revisiCatatan"],
  numbers: ["versiAktif", "notulensiVersi"],
  ddl: [
    uniq(f("presensi.token"), "token"),
    uniq(f("nomorDokumen"), "nomor", `${f("nomorDokumen")} IS NOT NULL`),
    idx(`${f("unitId")}, ${f("mulai")} DESC`, "unit_mulai"),
    idx(f("status"), "status"),
  ],
});

/* ---------- Kehadiran ---------- */
export type KehadiranT = {
  rapatId: Oid;
  userId?: Oid | null; // akun yang login saat check-in (presensi wajib login)
  kategori: "internal" | "mitra" | "tamu";
  nama: string;
  idNomor: string;
  idKey: string;
  jabatan: string;
  unit: string;
  email: string;
  ttdKey: string | null; // path file TTD (PNG)
  checkInAt: Date;
  sumber: "qr" | "manual";
  deviceId: string | null;
  perangkatSama: boolean;
  dihapus: { oleh?: string; alasan?: string; at?: Date } | null;
  createdAt: Date;
  updatedAt: Date;
};
export const Kehadiran = new Model<KehadiranT>({
  tabel: "c_kehadiran",
  timestamps: "penuh",
  defaults: () => ({ userId: null, kategori: "internal", idNomor: "", jabatan: "", unit: "", email: "", ttdKey: null, checkInAt: new Date(), sumber: "qr", deviceId: null, perangkatSama: false, dihapus: null }),
  trim: ["nama"],
  dates: ["checkInAt", "dihapus.at", "createdAt", "updatedAt"],
  ids: ["rapatId", "userId"],
  arrays: [],
  ddl: [uniq(`${f("rapatId")}, ${f("idKey")}`, "rapat_idkey", tanpa("dihapus")), idx(`${f("rapatId")}, ${f("deviceId")}`, "rapat_dev"), idx(f("userId"), "user")],
});

/* ---------- Masukan peserta atas notulen (diperiksa notulis sebelum tampil) ---------- */
export type MasukanT = {
  rapatId: Oid;
  kehadiranId: Oid;
  nama: string; // nama peserta saat check-in (hanya terlihat pengelola rapat)
  poinNo: number | null; // nomor poin yang dimaksud, null = umum
  teks: string;
  status: "baru" | "diterima" | "ditolak";
  catatanNotulis: string;
  createdAt: Date;
  updatedAt: Date;
};
export const Masukan = new Model<MasukanT>({
  tabel: "c_masukan",
  timestamps: "penuh",
  defaults: () => ({ poinNo: null, status: "baru", catatanNotulis: "" }),
  dates: ["createdAt", "updatedAt"],
  ids: ["rapatId", "kehadiranId"],
  arrays: [],
  numbers: ["poinNo"],
  ddl: [idx(f("rapatId"), "rapat"), idx(f("kehadiranId"), "kehadiran")],
});

/* ---------- Survey (tidak tertaut ke peserta) ---------- */
export type SurveyTokenT = { rapatId: Oid; kehadiranId: Oid; dipakaiAt: Date | null; dilewati: boolean };
export const SurveyToken = new Model<SurveyTokenT>({
  tabel: "c_surveytoken",
  defaults: () => ({ dipakaiAt: null, dilewati: false }),
  dates: ["dipakaiAt"],
  ids: ["rapatId", "kehadiranId"],
  arrays: [],
  ddl: [uniq(f("kehadiranId"), "kehadiran"), idx(f("rapatId"), "rapat")],
});

export type SurveyResponT = { _id: string; rapatId: Oid; q1: number; q2: number; q3: number; q4: number; q5: number; masukan: string; submittedJam?: Date };
export const SurveyRespon = new Model<Omit<SurveyResponT, "_id">>({
  tabel: "c_surveyrespon",
  idString: true, // UUID, bukan ObjectId (ObjectId memuat waktu)
  defaults: () => ({ _id: randomUUID(), masukan: "" }),
  dates: ["submittedJam"],
  ids: ["rapatId"],
  arrays: [],
  ddl: [idx(f("rapatId"), "rapat")],
});

/* ---------- Lampiran ---------- */
export type LampiranT = {
  rapatId: Oid;
  jenis: "foto" | "materi";
  key: string;
  namaFile?: string;
  mime?: string;
  ukuran?: number;
  caption: string;
  urutan: number;
  diunggahOleh?: Oid;
  createdAt: Date;
  updatedAt: Date;
};
export const Lampiran = new Model<LampiranT>({
  tabel: "c_lampiran",
  timestamps: "penuh",
  defaults: () => ({ caption: "", urutan: 0 }),
  dates: ["createdAt", "updatedAt"],
  ids: ["rapatId", "diunggahOleh"],
  arrays: [],
  numbers: ["urutan"],
  ddl: [idx(`${f("rapatId")}, ${f("jenis")}`, "rapat_jenis")],
});

/* ---------- Dokumen final (per versi) ---------- */
export type Signer = {
  _id: Oid;
  peran: "penyetuju" | "notulis";
  userId: Oid;
  nama?: string;
  jabatan?: string;
  email?: string;
  tokenHash?: string;
  status: "pending" | "signed" | "rejected";
  signedAt?: Date;
  ip?: string;
  ua?: string;
  verCode?: string;
  alasanTolak?: string;
  // Alur AILO E-Sign: posisi kotak diseret di pratinjau, dikunci, baru distempel saat menandatangani.
  posisi: { page?: number; posX?: number; posY?: number; size?: number } | null;
  posisiTerkunci: boolean;
  posisiOleh: string | null;
  distempel: boolean;
};
export type UploadTtd = { key?: string; hash?: string; namaFile?: string; oleh?: string; at?: Date; status?: string; catatan?: string; cek?: unknown };
export type DokumenFinalT = {
  rapatId: Oid;
  versi: number;
  nomorDokumen: string;
  kodeVerifikasi: string;
  snapshot: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  pdfDraftKey?: string;
  hashDraft?: string;
  halaman?: number;
  pdfKerjaKey: string | null; // draft + stempel TTD yang sudah masuk (sebelum PAdES)
  pdfFinalKey: string | null;
  hashFinal: string | null;
  sumberFinal: "esign" | "upload" | null;
  uploadTtd: UploadTtd | null;
  signers: Signer[];
  kotak: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  status: "menunggu_ttd" | "berlaku" | "digantikan" | "dibatalkan";
  closedAt?: Date;
  diverifikasiOleh?: string;
  createdAt: Date;
  updatedAt: Date;
};
export const DokumenFinal = new Model<DokumenFinalT>({
  tabel: "c_dokumenfinal",
  timestamps: "penuh",
  defaults: () => ({ pdfKerjaKey: null, pdfFinalKey: null, hashFinal: null, sumberFinal: null, uploadTtd: null, signers: [], kotak: null, status: "menunggu_ttd" }),
  elemDefaults: { signers: () => ({ status: "pending", posisi: null, posisiTerkunci: false, posisiOleh: null, distempel: false }) },
  subIds: ["signers"],
  dates: ["signers.signedAt", "uploadTtd.at", "closedAt", "createdAt", "updatedAt"],
  ids: ["rapatId", "signers._id", "signers.userId"],
  arrays: ["signers"],
  numbers: ["versi"],
  ddl: [uniq(f("kodeVerifikasi"), "kode"), uniq(`${f("rapatId")}, ${f("versi")}`, "rapat_versi")],
});

/* ---------- Tindak lanjut (riwayat update PIC) ---------- */
export type TindakLanjutT = {
  rapatId: Oid;
  poinId: Oid;
  status: StatusPoin;
  catatan: string;
  buktiKey: string | null;
  buktiNama: string | null;
  oleh?: string;
  createdAt: Date;
  updatedAt: Date;
};
export const TindakLanjut = new Model<TindakLanjutT>({
  tabel: "c_tindaklanjut",
  timestamps: "penuh",
  defaults: () => ({ catatan: "", buktiKey: null, buktiNama: null }),
  dates: ["createdAt", "updatedAt"],
  ids: ["rapatId", "poinId"],
  arrays: [],
  ddl: [idx(f("poinId"), "poin"), idx(f("rapatId"), "rapat")],
});

/* ---------- Pengingat email tindak lanjut (FR-G3), mencegah email ganda ---------- */
export type PengingatT = { poinId: Oid; kunci: string; ke: string; at: Date };
export const Pengingat = new Model<PengingatT>({
  tabel: "c_pengingat",
  timestamps: "at",
  defaults: () => ({ ke: "" }),
  dates: ["at"],
  ids: ["poinId"],
  arrays: [],
  ddl: [uniq(`${f("poinId")}, ${f("kunci")}`, "poin_kunci")],
});

/* ---------- Pembatas laju bersama antar-instance (NFR-2) ---------- */
export type BatasLajuT = { n: number; exp: Date };
export const BatasLaju = new Model<BatasLajuT>({
  tabel: "c_bataslaju",
  idString: true, // "<kunci>:<nomor jendela>"
  defaults: () => ({ n: 0 }),
  dates: ["exp"],
  ids: [],
  arrays: [],
  ddl: [idx(f("exp"), "exp")], // dibersihkan lewat hapusBatasLajuKedaluwarsa()
});

/* ---------- Log aktivitas (append-only) ---------- */
export type LogT = { rapatId: Oid | null; userId: Oid | null; aktor: string; aksi: string; detail: string; at: Date };
export const Log = new Model<LogT>({
  tabel: "c_log",
  timestamps: "at",
  defaults: () => ({ rapatId: null, userId: null, aktor: "sistem", detail: "" }),
  dates: ["at"],
  ids: ["rapatId", "userId"],
  arrays: [],
  ddl: [idx(f("rapatId"), "rapat"), idx(f("at"), "at")],
});

export type PoinLean = {
  _id: Oid;
  no?: number | null;
  topik?: string | null;
  pembahasan?: string | null;
  klasifikasiNo?: number | null;
  rencanaTindakan?: string | null;
  luaran?: string | null;
  pic?: { userId?: Oid | null; nama?: string | null; email?: string | null; kehadiranId?: Oid | null } | null;
  target?: Date | null;
  status?: string | null;
  asalPoinId?: Oid | null;
};
export const poinOf = (r: { poin?: unknown }) => (r.poin ?? []) as PoinLean[];
