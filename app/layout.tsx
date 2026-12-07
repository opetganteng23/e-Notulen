import type { Metadata, Viewport } from "next";
import { Noto_Sans } from "next/font/google";
import "./globals.css";

const noto = Noto_Sans({ variable: "--font-noto", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "e-Notulensi RTM AILO", template: "%s · e-Notulensi RTM" },
  description: "Satu rapat = satu paket bukti: notulensi, daftar hadir, foto, survey, dan PDF bertanda tangan.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#b91c1c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${noto.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
