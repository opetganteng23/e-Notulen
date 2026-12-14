import type { Browser } from "puppeteer-core";

/** Luncurkan Chromium: lokal pakai CHROME_PATH, di Vercel pakai @sparticuz/chromium. */
async function launch(): Promise<Browser> {
  const puppeteer = (await import("puppeteer-core")).default;
  const local = process.env.CHROME_PATH;
  if (local) {
    return puppeteer.launch({ executablePath: local, headless: true, args: ["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"] });
  }
  const chromium = (await import("@sparticuz/chromium")).default;
  return puppeteer.launch({
    args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
    executablePath: await chromium.executablePath(),
    headless: "shell",
  });
}

export async function htmlKePdf(html: string): Promise<Buffer> {
  let browser: Browser;
  try {
    browser = await launch();
  } catch (e) {
    console.error("[pdf] Chromium gagal dijalankan:", e);
    throw new Error(`Mesin PDF (Chromium) tidak bisa dijalankan: ${(e as Error).message}`);
  }
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load", timeout: 60_000 });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "15mm", right: "15mm", bottom: "22mm", left: "15mm" },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
