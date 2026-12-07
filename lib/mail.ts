/** Kirim email via SMTP bila diatur; bila tidak, cetak ke log (link tetap bisa diambil dari halaman finalisasi). */
export async function kirimEmail(to: string, subject: string, text: string) {
  if (!to) return false;
  if (!process.env.SMTP_HOST) {
    console.info(`[email:log] ke=${to} subjek="${subject}"\n${text}`);
    return false;
  }
  try {
    const nodemailer = (await import("nodemailer")).default;
    const t = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "1",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await t.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, text });
    return true;
  } catch (e) {
    console.error("Gagal kirim email:", e);
    return false;
  }
}
export const appUrl = (p = "") => `${(process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "")}${p}`;
