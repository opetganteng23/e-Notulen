// Screenshot halaman utama di 4 lebar layar: npx tsx scripts/uji-tampilan.ts <rapatId> <tokenQr> <rapatClosedId>
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE || "http://localhost:3000";
const [rapatId, token, closedId] = process.argv.slice(2);
const LEBAR = [360, 768, 1024, 1440];

async function main() {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const page = await browser.newPage();
  const res = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "indra@ailo.test", password: process.env.SEED_PASSWORD || "Password123!" }) });
  const [kv] = res.headers.getSetCookie()[0].split(";");
  const u = new URL(BASE);
  await page.setCookie({ name: kv.split("=")[0], value: kv.slice(kv.indexOf("=") + 1), domain: u.hostname, path: "/" });
  const halaman: [string, string][] = [
    ["dashboard", "/dashboard"],
    ["rapat", `/rapat/${rapatId}`],
    ["hadir", `/rapat/${rapatId}?tab=hadir`],
    ["final", `/rapat/${closedId}/finalisasi`],
  ];
  for (const w of LEBAR) {
    await page.setViewport({ width: w, height: w < 800 ? 780 : 900 });
    for (const [n, p] of halaman) {
      await page.goto(BASE + p, { waitUntil: "load" });
      await new Promise((r) => setTimeout(r, 800));
      const overflow = await page.evaluate("document.documentElement.scrollWidth - window.innerWidth");
      console.log(`${w}px ${n}: overflow horizontal ${overflow}px`);
      await page.screenshot({ path: `/tmp/shot-${n}-${w}.png`, fullPage: false });
    }
  }
  const hp = await browser.newPage();
  await hp.setViewport({ width: 360, height: 780, isMobile: true, hasTouch: true });
  await hp.goto(`${BASE}/h/${token}`, { waitUntil: "load" });
  await new Promise((r) => setTimeout(r, 1200));
  console.log("presensi 360px overflow", await hp.evaluate("document.documentElement.scrollWidth - window.innerWidth"));
  await hp.screenshot({ path: "/tmp/shot-presensi-360.png", fullPage: true });
  await browser.close();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
