import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], display: "swap", weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "e-Notulen AILO", template: "%s | e-Notulen AILO" },
  description: "Satu rapat = satu paket bukti: notulensi, daftar hadir, foto, survei, dan PDF bertanda tangan.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#00495a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${poppins.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
