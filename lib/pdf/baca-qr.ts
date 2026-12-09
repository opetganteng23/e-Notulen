/**
 * FR-F2: baca QR verifikasi dari PDF yang diunggah, termasuk PDF hasil scan (halaman berupa gambar).
 * Gambar diambil langsung dari XObject halaman (JPEG/DCT atau Flate 8-bit Gray/RGB), lalu dicari QR-nya
 * dengan jsQR: potongan bawah (footer) dulu, lalu seluruh gambar, lalu diputar 180° (scan terbalik).
 */
import { PDFDocument, PDFName, PDFRawStream, PDFDict, PDFNumber, PDFArray, decodePDFRawStream } from "pdf-lib";

type Gambar = { input: Buffer; raw?: { width: number; height: number; channels: 1 | 3 } };

function nama(v: unknown) {
  if (v instanceof PDFName) return v.asString();
  if (v instanceof PDFArray && v.size() === 1) return nama(v.get(0));
  return "";
}

/** Ambil gambar dari maksimal `maks` halaman pertama. */
export async function gambarDariPdf(pdf: Uint8Array, maks = 3): Promise<Gambar[]> {
  const doc = await PDFDocument.load(pdf, { ignoreEncryption: true, updateMetadata: false });
  const out: Gambar[] = [];
  for (const page of doc.getPages().slice(0, maks)) {
    const xo = page.node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
    if (!xo) continue;
    for (const [, ref] of xo.entries()) {
      const s = doc.context.lookup(ref);
      if (!(s instanceof PDFRawStream)) continue;
      const d = s.dict;
      if (nama(d.get(PDFName.of("Subtype"))) !== "/Image") continue;
      const w = (d.lookupMaybe(PDFName.of("Width"), PDFNumber))?.asNumber() ?? 0;
      const h = (d.lookupMaybe(PDFName.of("Height"), PDFNumber))?.asNumber() ?? 0;
      if (w < 60 || h < 60 || w * h > 40_000_000) continue;
      const filter = nama(d.get(PDFName.of("Filter")));
      try {
        if (filter === "/DCTDecode") out.push({ input: Buffer.from(s.contents) });
        else if (filter === "/FlateDecode" || filter === "") {
          const bpc = (d.lookupMaybe(PDFName.of("BitsPerComponent"), PDFNumber))?.asNumber() ?? 8;
          const cs = nama(d.get(PDFName.of("ColorSpace")));
          const ch = cs === "/DeviceGray" ? 1 : cs === "/DeviceRGB" ? 3 : 0;
          if (bpc !== 8 || !ch) continue;
          const bytes = Buffer.from(filter ? decodePDFRawStream(s).decode() : s.contents);
          if (bytes.length < w * h * ch) continue;
          out.push({ input: bytes.subarray(0, w * h * ch), raw: { width: w, height: h, channels: ch as 1 | 3 } });
        }
      } catch {
        /* lewati gambar yang tidak bisa didekode (mis. JBIG2/CCITT) */
      }
    }
  }
  return out;
}

/** Cari teks QR pada satu gambar. */
async function qrDariGambar(g: Gambar): Promise<string | null> {
  const sharp = (await import("sharp")).default;
  const jsQR = (await import("jsqr")).default;
  const base = () => sharp(g.input, g.raw ? { raw: g.raw } : undefined);
  const meta = g.raw ? { width: g.raw.width, height: g.raw.height } : await base().metadata();
  const W = meta.width ?? 0;
  const H = meta.height ?? 0;
  if (!W || !H) return null;
  const coba = async (fn: (s: ReturnType<typeof base>) => ReturnType<typeof base>) => {
    const { data, info } = await fn(base()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const r = jsQR(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), info.width, info.height, { inversionAttempts: "dontInvert" });
    return r?.data ?? null;
  };
  const bawah = Math.round(H * 0.25);
  const lebar = (w: number) => Math.min(w, 1800);
  return (
    (await coba((s) => s.extract({ left: 0, top: H - bawah, width: W, height: bawah }).resize({ width: lebar(W) }))) ??
    (await coba((s) => s.resize({ width: lebar(W) }))) ??
    (await coba((s) => s.rotate(180).extract({ left: 0, top: H - bawah, width: W, height: bawah }).resize({ width: lebar(W) })))
  );
}

/** Kembalikan kode verifikasi pertama yang ditemukan dari QR di PDF (bagian /verify/<kode>), atau null. */
export async function bacaKodeQr(pdf: Uint8Array): Promise<string | null> {
  let gambar: Gambar[] = [];
  try {
    gambar = await gambarDariPdf(pdf);
  } catch {
    return null;
  }
  for (const g of gambar) {
    try {
      const t = await qrDariGambar(g);
      const m = t ? /\/verify\/([A-Za-z0-9]+)/.exec(t) : null;
      if (m) return m[1];
    } catch {
      /* lanjut ke gambar berikutnya */
    }
  }
  return null;
}
