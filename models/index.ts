import mongoose, { Schema, Types, type InferSchemaType, type Model } from "mongoose";
import { randomUUID } from "crypto";
import { ROLES, STATUS_POIN, STATUS_RAPAT } from "@/lib/klasifikasi";

function model<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T>) ?? mongoose.model<T>(name, schema);
}

/* ---------- Unit / SOTK ---------- */
const UnitSchema = new Schema(
  {
    kode: { type: String, required: true, unique: true },
    nama: { type: String, required: true },
    induk: { type: String, default: "Telkom University" },
    alamat: { type: String, default: "Jl. Telekomunikasi No. 1, Terusan Buahbatu, Bandung 40257" },
    counterNomor: { type: Map, of: Number, default: {} }, // tahun -> nomor terakhir
    surveyPertanyaan: { type: [String], default: [] }, // FR-I8: 5 label pertanyaan survey unit (kosong = bawaan)
  },
  { timestamps: true },
);
export const Unit = model("Unit", UnitSchema);

/* ---------- Pengguna ---------- */
const UserSchema = new Schema(
  {
    nama: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    nip: { type: String, default: null, trim: true },
    jabatan: { type: String, default: "" },
    unitId: { type: Schema.Types.ObjectId, ref: "Unit", required: true },
    roles: { type: [String], enum: ROLES, default: [] },
    passwordHash: { type: String, required: true },
    aktif: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export type UserDoc = InferSchemaType<typeof UserSchema> & { _id: Types.ObjectId };
export const User = model("User", UserSchema);

/* ---------- Rapat ---------- */
const PicSchema = new Schema(
  { userId: { type: Schema.Types.ObjectId, ref: "User", default: null }, nama: { type: String, default: "" }, email: { type: String, default: "" }, kehadiranId: { type: Schema.Types.ObjectId, default: null } },
  { _id: false },
);
const PoinSchema = new Schema({
  no: Number,
  topik: { type: String, default: "" },
  pembahasan: { type: String, default: "" },
  klasifikasiNo: { type: Number, default: null },
  rencanaTindakan: { type: String, default: "" },
  luaran: { type: String, default: "" },
  pic: { type: PicSchema, default: () => ({}) },
  target: { type: Date, default: null },
  status: { type: String, enum: STATUS_POIN, default: "Open" },
  asalPoinId: { type: Schema.Types.ObjectId, default: null },
});
const RevisiCatatanSchema = new Schema({ oleh: String, catatan: String, at: Date, jenis: String }, { _id: false });

const RapatSchema = new Schema(
  {
    nomorDokumen: { type: String, default: null },
    unitId: { type: Schema.Types.ObjectId, ref: "Unit", required: true },
    namaRtm: { type: String, required: true, trim: true },
    mulai: { type: Date, required: true },
    selesai: { type: Date, required: true },
    tempat: {
      jenis: { type: String, enum: ["ruang", "zoom", "hybrid"], default: "ruang" },
      ruang: { type: String, default: "" },
      linkZoom: { type: String, default: "" },
    },
    agenda: { type: String, default: "" },
    materi: { type: [Number], default: [] },
    notulisId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    penyetujuId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    undangan: { type: [String], default: [] },
    status: { type: String, enum: STATUS_RAPAT, default: "draft" },
    versiAktif: { type: Number, default: 1 },
    presensi: {
      token: { type: String, required: true, unique: true },
      bukaAt: Date,
      tutupAt: Date,
      override: { type: String, enum: ["auto", "buka", "tutup"], default: "auto" },
      jendelaKustom: { type: Boolean, default: false }, // FR-B2: jam buka/tutup diatur admin, bukan bawaan ±30 menit
    },
    opsi: { ttdPeserta: { type: Boolean, default: false }, survey: { type: Boolean, default: true } },
    surveyLabel: { type: [String], default: [] }, // salinan template survey unit saat rapat dibuat (FR-I8)
    ringkasan: { type: String, default: "" },
    poin: { type: [PoinSchema], default: [] },
    revisiCatatan: { type: [RevisiCatatanSchema], default: [] },
    lockedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
    dibuatOleh: { type: Schema.Types.ObjectId, ref: "User" },
    notulensiUpdatedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
RapatSchema.index({ unitId: 1, mulai: -1 });
RapatSchema.index({ status: 1 });
RapatSchema.index({ nomorDokumen: 1 }, { unique: true, partialFilterExpression: { nomorDokumen: { $type: "string" } } });
export type RapatDoc = InferSchemaType<typeof RapatSchema> & { _id: Types.ObjectId };
export const Rapat = model("Rapat", RapatSchema);

/* ---------- Kehadiran ---------- */
const KehadiranSchema = new Schema(
  {
    rapatId: { type: Schema.Types.ObjectId, ref: "Rapat", required: true },
    kategori: { type: String, enum: ["internal", "mitra", "tamu"], default: "internal" },
    nama: { type: String, required: true, trim: true },
    idNomor: { type: String, default: "" },
    idKey: { type: String, required: true },
    jabatan: { type: String, default: "" },
    unit: { type: String, default: "" },
    email: { type: String, default: "" },
    ttdKey: { type: String, default: null }, // path file TTD (PNG)
    checkInAt: { type: Date, default: () => new Date() },
    sumber: { type: String, enum: ["qr", "manual"], default: "qr" },
    deviceId: { type: String, default: null },
    perangkatSama: { type: Boolean, default: false },
    dihapus: { type: new Schema({ oleh: String, alasan: String, at: Date }, { _id: false }), default: null },
  },
  { timestamps: true },
);
KehadiranSchema.index({ rapatId: 1, idKey: 1 }, { unique: true, partialFilterExpression: { dihapus: null } });
KehadiranSchema.index({ rapatId: 1, deviceId: 1 });
export const Kehadiran = model("Kehadiran", KehadiranSchema);

/* ---------- Survey (tidak tertaut ke peserta) ---------- */
const SurveyTokenSchema = new Schema({
  rapatId: { type: Schema.Types.ObjectId, required: true },
  kehadiranId: { type: Schema.Types.ObjectId, required: true, unique: true },
  dipakaiAt: { type: Date, default: null },
  dilewati: { type: Boolean, default: false },
});
export const SurveyToken = model("SurveyToken", SurveyTokenSchema);

const SurveyResponSchema = new Schema(
  {
    _id: { type: String, default: () => randomUUID() }, // UUID, bukan ObjectId (ObjectId memuat waktu)
    rapatId: { type: Schema.Types.ObjectId, required: true, index: true },
    q1: { type: Number, min: 1, max: 5, required: true },
    q2: { type: Number, min: 1, max: 5, required: true },
    q3: { type: Number, min: 1, max: 5, required: true },
    q4: { type: Number, min: 1, max: 5, required: true },
    q5: { type: Number, min: 1, max: 5, required: true },
    masukan: { type: String, default: "", maxlength: 500 },
    submittedJam: { type: Date }, // dibulatkan ke jam
  },
  { versionKey: false },
);
export const SurveyRespon = model("SurveyRespon", SurveyResponSchema);

/* ---------- Lampiran ---------- */
const LampiranSchema = new Schema(
  {
    rapatId: { type: Schema.Types.ObjectId, ref: "Rapat", required: true },
    jenis: { type: String, enum: ["foto", "materi"], required: true },
    key: { type: String, required: true },
    namaFile: String,
    mime: String,
    ukuran: Number,
    caption: { type: String, default: "" },
    urutan: { type: Number, default: 0 },
    diunggahOleh: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);
LampiranSchema.index({ rapatId: 1, jenis: 1, urutan: 1 });
export const Lampiran = model("Lampiran", LampiranSchema);

/* ---------- Dokumen final (per versi) ---------- */
const SignerSchema = new Schema({
  peran: { type: String, enum: ["penyetuju", "notulis"], required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  nama: String,
  jabatan: String,
  email: String,
  tokenHash: String,
  status: { type: String, enum: ["pending", "signed", "rejected"], default: "pending" },
  signedAt: Date,
  ip: String,
  ua: String,
  verCode: String,
  alasanTolak: String,
  // Alur AILO E-Sign: posisi kotak diseret di pratinjau, dikunci, baru distempel saat menandatangani.
  posisi: { type: new Schema({ page: Number, posX: Number, posY: Number, size: Number }, { _id: false }), default: null },
  posisiTerkunci: { type: Boolean, default: false },
  posisiOleh: { type: String, default: null },
  distempel: { type: Boolean, default: false },
});
const DokumenFinalSchema = new Schema(
  {
    rapatId: { type: Schema.Types.ObjectId, ref: "Rapat", required: true },
    versi: { type: Number, required: true },
    nomorDokumen: { type: String, required: true },
    kodeVerifikasi: { type: String, required: true, unique: true },
    snapshot: { type: Schema.Types.Mixed, required: true },
    pdfDraftKey: String,
    hashDraft: String,
    halaman: Number,
    pdfKerjaKey: { type: String, default: null }, // draft + stempel TTD yang sudah masuk (sebelum PAdES)
    pdfFinalKey: { type: String, default: null },
    hashFinal: { type: String, default: null },
    sumberFinal: { type: String, enum: ["esign", "upload", null], default: null },
    uploadTtd: { type: new Schema({ key: String, hash: String, namaFile: String, oleh: String, at: Date, status: String, catatan: String, cek: { type: Schema.Types.Mixed, default: null } }, { _id: false }), default: null },
    signers: { type: [SignerSchema], default: [] },
    kotak: { type: Schema.Types.Mixed, default: null }, // posisi kotak TTD per peran
    status: { type: String, enum: ["menunggu_ttd", "berlaku", "digantikan", "dibatalkan"], default: "menunggu_ttd" },
    closedAt: Date,
    diverifikasiOleh: String,
  },
  { timestamps: true },
);
DokumenFinalSchema.index({ rapatId: 1, versi: 1 }, { unique: true });
export const DokumenFinal = model("DokumenFinal", DokumenFinalSchema);

/* ---------- Tindak lanjut (riwayat update PIC) ---------- */
const TindakLanjutSchema = new Schema(
  {
    rapatId: { type: Schema.Types.ObjectId, ref: "Rapat", required: true },
    poinId: { type: Schema.Types.ObjectId, required: true, index: true },
    status: { type: String, enum: STATUS_POIN, required: true },
    catatan: { type: String, default: "" },
    buktiKey: { type: String, default: null },
    buktiNama: { type: String, default: null },
    oleh: String,
  },
  { timestamps: true },
);
export const TindakLanjut = model("TindakLanjut", TindakLanjutSchema);

/* ---------- Pengingat email tindak lanjut (FR-G3), mencegah email ganda ---------- */
const PengingatSchema = new Schema(
  {
    poinId: { type: Schema.Types.ObjectId, required: true },
    kunci: { type: String, required: true }, // "menjelang" | "lewat:<minggu>"
    ke: { type: String, default: "" },
  },
  { timestamps: { createdAt: "at", updatedAt: false } },
);
PengingatSchema.index({ poinId: 1, kunci: 1 }, { unique: true });
export const Pengingat = model("PengingatTL", PengingatSchema);

/* ---------- Pembatas laju bersama antar-instance (NFR-2) ---------- */
const BatasLajuSchema = new Schema(
  {
    _id: { type: String }, // "<kunci>:<nomor jendela>"
    n: { type: Number, default: 0 },
    exp: { type: Date, required: true },
  },
  { versionKey: false },
);
BatasLajuSchema.index({ exp: 1 }, { expireAfterSeconds: 0 }); // MongoDB menghapus jendela lama otomatis
export const BatasLaju = model("BatasLaju", BatasLajuSchema);

/* ---------- Log aktivitas (append-only) ---------- */
const LogSchema = new Schema(
  {
    rapatId: { type: Schema.Types.ObjectId, ref: "Rapat", default: null, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    aktor: { type: String, default: "sistem" },
    aksi: { type: String, required: true },
    detail: { type: String, default: "" },
  },
  { timestamps: { createdAt: "at", updatedAt: false } },
);
export const Log = model("LogAktivitas", LogSchema);

export type PoinLean = {
  _id: Types.ObjectId;
  no?: number | null;
  topik?: string | null;
  pembahasan?: string | null;
  klasifikasiNo?: number | null;
  rencanaTindakan?: string | null;
  luaran?: string | null;
  pic?: { userId?: Types.ObjectId | null; nama?: string | null; email?: string | null; kehadiranId?: Types.ObjectId | null } | null;
  target?: Date | null;
  status?: string | null;
  asalPoinId?: Types.ObjectId | null;
};
export const poinOf = (r: { poin?: unknown }) => (r.poin ?? []) as PoinLean[];
