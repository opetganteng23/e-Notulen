import type { Kotak } from "@/lib/sign/stamp";

/** Cari koordinat kotak TTD dari penanda teks tak terlihat (…A di kiri-atas, …B di kanan-bawah). */
export async function cariKotak(pdf: Uint8Array, markers: string[]): Promise<Record<string, Kotak>> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: false, isEvalSupported: false });
  const doc = await task.promise;
  const found: Record<string, { page: number; ax?: number; ay?: number; bx?: number; by?: number; bw?: number }> = {};
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    for (const it of tc.items as { str?: string; transform?: number[]; width?: number }[]) {
      const str = (it.str ?? "").trim();
      for (const m of markers) {
        if (str === `${m}A`) {
          found[m] = { ...(found[m] ?? {}), page: i - 1, ax: it.transform![4], ay: it.transform![5] };
        } else if (str === `${m}B`) {
          found[m] = { ...(found[m] ?? { page: i - 1 }), bx: it.transform![4], by: it.transform![5], bw: it.width ?? 0 };
        }
      }
    }
  }
  await task.destroy();
  const out: Record<string, Kotak> = {};
  for (const m of markers) {
    const f = found[m];
    if (!f || f.ax === undefined || f.bx === undefined) throw new Error(`Penanda kotak TTD ${m} tidak ditemukan di PDF`);
    const x = f.ax;
    const top = f.ay! + 2;
    const right = f.bx + (f.bw ?? 0);
    const bottom = f.by!;
    out[m] = { page: f.page, x, y: bottom, w: right - x, h: top - bottom };
  }
  return out;
}
