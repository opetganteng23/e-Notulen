// Uji beban presensi (NFR-2): 200 peserta check-in serentak terhadap server yang sedang berjalan.
// Pakai: npx tsx scripts/uji-beban.ts [baseUrl] [jumlah=200] [konkurensi=200]
// Prasyarat: npm run seed, lalu server berjalan (sebaiknya `npm run build && npm start`, bukan `next dev`).
// Skrip membuat rapat baru, menembakkan check-in dari perangkat (cookie) berbeda, lalu memeriksa:
// semua tercatat tepat sekali, duplikat ditolak idempoten, pembatas laju per perangkat aktif, dan latensi.
import QRCode from "qrcode";

const BASE = process.argv[2] || "http://localhost:3000";
const JUMLAH = Number(process.argv[3] || 200);
const KONKURENSI = Number(process.argv[4] || JUMLAH);
const PW = process.env.SEED_PASSWORD || "Password123!";
const TTD = process.env.UJI_TTD === "1";

class Klien {
  jar = new Map<string, string>();
  async req(path: string, init: RequestInit & { json?: unknown } = {}) {
    const { json, ...rest } = init;
    const headers: Record<string, string> = { ...(rest.headers as Record<string, string>), cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ") };
    if (json !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(BASE + path, { ...rest, headers, body: json !== undefined ? JSON.stringify(json) : rest.body, redirect: "manual" });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const i = kv.indexOf("=");
      this.jar.set(kv.slice(0, i), kv.slice(i + 1));
    }
    return res;
  }
  async j<T = Record<string, unknown>>(path: string, init: RequestInit & { json?: unknown } = {}, harap = 200): Promise<T> {
    const r = await this.req(path, init);
    const body = await r.json().catch(() => ({}));
    if (r.status !== harap) throw new Error(`${init.method ?? "GET"} ${path} → ${r.status} ${JSON.stringify(body)}`);
    return body as T;
  }
}

const ok = (c: boolean, m: string) => {
  if (!c) throw new Error("GAGAL: " + m);
  console.log("✓", m);
};
const persentil = (arr: number[], p: number) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
};

async function main() {
  const admin = new Klien();
  await admin.j("/api/auth/login", { method: "POST", json: { email: "admin@ailo.test", password: PW } });
  const html = await (await admin.req("/rapat/new")).text();
  const opt = [...html.matchAll(/<option value="([0-9a-f]{24})"[^>]*>([^<]+)/g)];
  const idOf = (nama: string) => opt.find((o) => o[2].startsWith(nama))![1];
  const tanggal = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const hh = (d: number) => new Date(Date.now() + 7 * 3600e3 + d * 60e3).toISOString().slice(11, 16);
  const { id } = await admin.j<{ id: string }>("/api/rapat", {
    method: "POST",
    json: { namaRtm: `Uji beban ${JUMLAH} peserta ${Date.now()}`, tanggal, jamMulai: hh(-5), jamSelesai: hh(60), tempat: { jenis: "ruang", ruang: "Aula", linkZoom: "" }, agenda: "Uji beban presensi", materi: [1], notulisId: idOf("Indra"), penyetujuId: idOf("Agus"), undangan: [], opsi: { ttdPeserta: TTD, survey: true }, bukaRuang: true },
  });
  const page = await (await admin.req(`/rapat/${id}`)).text();
  const token = /https?:\/\/[^"\s<]+?\/h\/([0-9A-Za-z]{12})/.exec(page)![1]; // bukan potongan base64 gambar QR
  ok(!!token, `rapat uji dibuat, token ${token}`);
  const ttd = TTD ? "data:image/png;base64," + (await QRCode.toBuffer("ttd", { width: 120 })).toString("base64") : undefined;

  // Tiap peserta: perangkat sendiri (cookie baru), buka halaman status lalu check-in.
  const peserta = Array.from({ length: JUMLAH }, (_, i) => ({ hp: new Klien(), data: { kategori: "internal", idNomor: `9${String(i).padStart(8, "0")}`, nama: `Peserta Beban ${i + 1}`, jabatan: "Staf", unit: "Uji", email: "", ...(ttd ? { ttd } : {}) } }));
  await Promise.all(peserta.map((p) => p.hp.req(`/api/h/${token}`))); // pasang cookie perangkat

  const lat: number[] = [];
  const status = new Map<number, number>();
  let berikut = 0;
  const t0 = Date.now();
  async function pekerja() {
    while (berikut < peserta.length) {
      const p = peserta[berikut++];
      const s = performance.now();
      const r = await p.hp.req(`/api/h/${token}/checkin`, { method: "POST", json: p.data });
      await r.arrayBuffer();
      lat.push(performance.now() - s);
      status.set(r.status, (status.get(r.status) ?? 0) + 1);
    }
  }
  await Promise.all(Array.from({ length: Math.min(KONKURENSI, JUMLAH) }, pekerja));
  const total = Date.now() - t0;
  console.log(`  ${JUMLAH} check-in, konkurensi ${KONKURENSI}: ${total} ms total · p50 ${persentil(lat, 50).toFixed(0)} ms · p95 ${persentil(lat, 95).toFixed(0)} ms · maks ${Math.max(...lat).toFixed(0)} ms`);
  console.log(`  status HTTP: ${[...status].map(([k, v]) => `${k}×${v}`).join(", ")}`);
  ok((status.get(200) ?? 0) === JUMLAH, `semua ${JUMLAH} check-in berhasil`);

  const live = await admin.j<{ total: number }>(`/api/rapat/${id}/live`);
  ok(live.total === JUMLAH, `tercatat tepat ${JUMLAH} peserta (live: ${live.total})`);

  // Kirim ulang serentak dari perangkat yang sama: harus idempoten (tidak ada entri ganda).
  const ulang = await Promise.all(peserta.slice(0, 20).map((p) => p.hp.j<{ status: string }>(`/api/h/${token}/checkin`, { method: "POST", json: p.data })));
  ok(ulang.every((x) => x.status === "sudah"), "kirim ulang 20 peserta → 'sudah tercatat', tidak dobel");
  const live2 = await admin.j<{ total: number }>(`/api/rapat/${id}/live`);
  ok(live2.total === JUMLAH, `jumlah tetap ${JUMLAH} setelah kirim ulang`);

  // Pembatas laju per perangkat (5/menit) berlaku lewat penghitung bersama di database (Neon).
  const hp = new Klien();
  await hp.req(`/api/h/${token}`);
  const kode: number[] = [];
  for (let i = 0; i < 6; i++) kode.push((await hp.req(`/api/h/${token}/checkin`, { method: "POST", json: { kategori: "tamu", idNomor: "", nama: `Spam ${i}`, jabatan: "", unit: "Luar", email: "", ...(ttd ? { ttd } : {}) } })).status);
  ok(kode.slice(0, 5).every((k) => k === 200) && kode[5] === 429, `percobaan ke-6 dari satu perangkat ditolak 429 (${kode.join(",")})`);

  console.log(`\nSelesai. Rapat uji: ${BASE}/rapat/${id}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
