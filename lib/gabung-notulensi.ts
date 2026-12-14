/**
 * Gabung tiga arah (basis, lokal, server) untuk notulensi yang diedit bersamaan oleh dua akun (BUG-P1-010).
 * Murni (tanpa DB/React) agar bisa dipakai di browser dan diuji.
 *
 * Aturan per poin (dicocokkan lewat _id) dan per kolom:
 *  - kolom yang hanya diubah satu pihak: ambil perubahan itu;
 *  - kolom yang diubah kedua pihak dengan isi berbeda: versi lokal dipakai, dan dilaporkan sebagai bentrok;
 *  - poin baru dari pihak mana pun dipertahankan;
 *  - poin yang dihapus satu pihak ikut terhapus, kecuali pihak lain mengubahnya (dipertahankan + dilaporkan).
 */

export type PoinGabung = {
  _id?: string;
  key: string;
  topik: string;
  pembahasan: string;
  klasifikasiNo: number | null;
  rencanaTindakan: string;
  luaran: string;
  pic: { userId: string | null; nama: string; email: string; kehadiranId: string | null };
  target: string | null;
  status: string;
  asalPoinId?: string | null;
};
export type IsiNotulensi<P extends PoinGabung = PoinGabung> = { poin: P[]; ringkasan: string };

const KOLOM = ["topik", "pembahasan", "klasifikasiNo", "rencanaTindakan", "luaran", "pic", "target", "status", "asalPoinId"] as const;
const LABEL: Record<(typeof KOLOM)[number], string> = {
  topik: "topik",
  pembahasan: "pembahasan",
  klasifikasiNo: "klasifikasi",
  rencanaTindakan: "rencana tindakan",
  luaran: "luaran",
  pic: "PIC",
  target: "target",
  status: "status",
  asalPoinId: "asal poin",
};

function norm(v: unknown): string {
  if (v === undefined || v === null || v === "") return "";
  if (typeof v === "object") {
    const p = v as PoinGabung["pic"];
    return [p.userId ?? "", (p.nama ?? "").trim(), (p.email ?? "").trim().toLowerCase(), p.kehadiranId ?? ""].join("|");
  }
  return String(v).trim();
}
const sama = (a: unknown, b: unknown) => norm(a) === norm(b);
const samaPoin = (a: PoinGabung, b: PoinGabung) => KOLOM.every((k) => sama(a[k], b[k]));
const nama = (p: PoinGabung) => (p.topik.trim() ? `"${p.topik.trim().slice(0, 40)}"` : "tanpa topik");

export function gabungNotulensi<P extends PoinGabung>(basis: IsiNotulensi<P>, lokal: IsiNotulensi<P>, server: IsiNotulensi<P>) {
  const bentrok: string[] = [];
  const byId = (l: P[]) => new Map(l.filter((p) => p._id).map((p) => [p._id!, p]));
  const B = byId(basis.poin);
  const S = byId(server.poin);
  const L = byId(lokal.poin);
  const hasil: P[] = [];

  for (const p of lokal.poin) {
    const b = p._id ? B.get(p._id) : undefined;
    if (!b) {
      // poin baru di perangkat ini (atau sudah ada di server tetapi belum ada di basis)
      const s = p._id ? S.get(p._id) : undefined;
      hasil.push(s && !samaPoin(s, p) ? gabungPoin(p, s, p, bentrok) : p);
      continue;
    }
    const s = S.get(p._id!);
    if (!s) {
      if (samaPoin(p, b)) continue; // dihapus pengguna lain, di sini tidak diubah: ikut dihapus
      bentrok.push(`Poin ${nama(p)} dihapus pengguna lain, tetapi Anda mengubahnya; poin dipertahankan.`);
      hasil.push(p);
      continue;
    }
    hasil.push(gabungPoin(b, s, p, bentrok));
  }
  // poin yang dihapus di perangkat ini
  for (const b of basis.poin) {
    if (!b._id || L.has(b._id)) continue;
    const s = S.get(b._id);
    if (s && !samaPoin(s, b)) {
      bentrok.push(`Poin ${nama(s)} yang Anda hapus diubah pengguna lain; poin dipertahankan.`);
      hasil.push(s);
    }
  }
  // poin baru dari pengguna lain
  for (const s of server.poin) {
    if (s._id && !B.has(s._id) && !L.has(s._id)) hasil.push(s);
  }

  let ringkasan = server.ringkasan;
  const lokalUbah = !sama(lokal.ringkasan, basis.ringkasan);
  const serverUbah = !sama(server.ringkasan, basis.ringkasan);
  if (lokalUbah) {
    ringkasan = lokal.ringkasan;
    if (serverUbah && !sama(lokal.ringkasan, server.ringkasan)) bentrok.push("Ringkasan juga diubah pengguna lain; versi Anda yang dipakai.");
  }
  return { poin: hasil, ringkasan, bentrok };
}

function gabungPoin<P extends PoinGabung>(b: P, s: P, l: P, bentrok: string[]): P {
  const out = { ...l } as P;
  const kolomBentrok: string[] = [];
  for (const k of KOLOM) {
    const lokalUbah = !sama(l[k], b[k]);
    const serverUbah = !sama(s[k], b[k]);
    if (!lokalUbah && serverUbah) (out as Record<string, unknown>)[k] = s[k];
    else if (lokalUbah && serverUbah && !sama(l[k], s[k])) kolomBentrok.push(LABEL[k]);
  }
  if (kolomBentrok.length) bentrok.push(`Poin ${nama(out)}: ${kolomBentrok.join(", ")} juga diubah pengguna lain; versi Anda yang dipakai.`);
  return out;
}
