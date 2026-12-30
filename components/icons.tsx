import {
  House, FileText, Plus, ClipboardCheck, Star, Archive, UserPlus, SlidersHorizontal, ScanLine, CircleUser, LogOut, ChevronLeft, Check, X, Menu, Clock,
  MapPin, Camera, Download, TriangleAlert, Lock, PenLine, Users, QrCode, History, FolderOpen, ChevronRight, Save, Trash2, ChevronUp, ChevronDown as ChevronBawah,
  Search, Filter, Pencil, Eye, EyeOff, Info, Printer, Share2, ListChecks, CalendarDays, Video, Link2, FileDown, Bell, MessageSquare, ShieldCheck, Paperclip, Copy, DoorOpen, Building2, Handshake,
  type LucideProps,
} from "lucide-react";
import type { ComponentType } from "react";

/** Satu set ikon garis (lucide) agar seluruh aplikasi selaras. Nama dalam bahasa Indonesia. */
const IKON = {
  beranda: House,
  rapat: FileText,
  tambah: Plus,
  tugas: ClipboardCheck,
  survey: Star,
  arsip: Archive,
  pengguna: UserPlus,
  atur: SlidersHorizontal,
  scan: ScanLine,
  akun: CircleUser,
  keluar: LogOut,
  kembali: ChevronLeft,
  centang: Check,
  tutup: X,
  menu: Menu,
  jam: Clock,
  lokasi: MapPin,
  foto: Camera,
  unduh: Download,
  peringatan: TriangleAlert,
  kunci: Lock,
  tanda: PenLine,
  hadir: Users,
  qr: QrCode,
  riwayat: History,
  dokumen: FolderOpen,
  buka: ChevronBawah,
  lanjut: ChevronRight,
  simpan: Save,
  hapus: Trash2,
  naik: ChevronUp,
  turun: ChevronBawah,
  cari: Search,
  saring: Filter,
  ubah: Pencil,
  lihat: Eye,
  sembunyi: EyeOff,
  info: Info,
  cetak: Printer,
  bagikan: Share2,
  daftar: ListChecks,
  tanggal: CalendarDays,
  video: Video,
  tautan: Link2,
  berkas: FileDown,
  lonceng: Bell,
  pesan: MessageSquare,
  aman: ShieldCheck,
  lampiran: Paperclip,
  salin: Copy,
  ruang: DoorOpen,
  gedung: Building2,
  mitra: Handshake,
} as const satisfies Record<string, ComponentType<LucideProps>>;

export type NamaIkon = keyof typeof IKON;

export function Ikon({ nama, size = 20, className, ...p }: { nama: NamaIkon; size?: number } & Omit<LucideProps, "size">) {
  const C = IKON[nama];
  return <C size={size} strokeWidth={1.75} aria-hidden className={className} {...p} />;
}
