/**
 * NFR-5: ringkasan perubahan isi notulensi untuk log aktivitas.
 * Murni (tanpa DB) agar mudah diuji. Membandingkan per poin berdasarkan _id, lalu per kolom.
 */

type PoinBanding = {
  _id?: unknown;
  topik?: string | null;
  pembahasan?: string | null;
  klasifikasiNo?: number | null;
  rencanaTindakan?: string | null;
  luaran?: string | null;
  pic?: { userId?: unknown; nama?: string | null; email?: string | null; kehadiranId?: unknown } | null;
  target?: Date | string | null;
  status?: string | null;
};

const KOLOM: { k: keyof PoinBanding; l: string }[] = [
  { k: "topik", l: "topik" },
  { k: "pembahasan", l: "pembahasan" },
  { k: "klasifikasiNo", l: "klasifikasi" },
  { k: "rencanaTindakan", l: "rencana tindakan" },
  { k: "luaran", l: "luaran" },
  { k: "pic", l: "PIC" },
  { k: "target", l: "target" },
  { k: "status", l: "status" },
];

function nilai(p: PoinBanding, k: keyof PoinBanding): string {
  const v = p[k];
  if (k === "pic") {
    const x = (v ?? {}) as NonNullable<PoinBanding["pic"]>;
    return [x.userId ? String(x.userId) : "", (x.nama ?? "").trim(), (x.email ?? "").trim().toLowerCase(), x.kehadiranId ? String(x.kehadiranId) : ""].join("|");
  }
  if (k === "target") return v ? new Date(v as string).toISOString().slice(0, 10) : "";
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

const potong = (s: string, n = 40) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Daftar perubahan yang bisa dibaca manusia, mis. ["Poin 2 (Sasaran mutu): pembahasan, PIC", "Poin 3 ditambah"]. Kosong = tidak ada perubahan. */
export function ringkasPerubahanNotulensi(lama: { ringkasan?: string | null; poin: PoinBanding[] }, baru: { ringkasan?: string | null; poin: PoinBanding[] }) {
  const out: string[] = [];
  if ((lama.ringkasan ?? "").trim() !== (baru.ringkasan ?? "").trim()) out.push("Ringkasan diubah");
  const idLama = new Map(lama.poin.map((p, i) => [String(p._id ?? ""), { p, i }]));
  const idBaru = new Set(baru.poin.map((p) => String(p._id ?? "")));
  baru.poin.forEach((p, i) => {
    const label = `Poin ${i + 1}${(p.topik ?? "").trim() ? ` (${potong((p.topik ?? "").trim())})` : ""}`;
    const asal = idLama.get(String(p._id ?? ""));
    if (!asal) {
      out.push(`${label} ditambah`);
      return;
    }
    const kolom = KOLOM.filter(({ k }) => nilai(asal.p, k) !== nilai(p, k)).map(({ l }) => l);
    if (asal.i !== i) kolom.push(`urutan ${asal.i + 1} ke ${i + 1}`);
    if (kolom.length) out.push(`${label}: ${kolom.join(", ")}`);
  });
  lama.poin.forEach((p, i) => {
    if (!idBaru.has(String(p._id ?? ""))) out.push(`Poin ${i + 1}${(p.topik ?? "").trim() ? ` (${potong((p.topik ?? "").trim())})` : ""} dihapus`);
  });
  return out;
}
