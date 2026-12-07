import QRCode from "qrcode";
import { appUrl } from "@/lib/mail";

export const linkPresensi = (token: string) => appUrl(`/h/${token}`);
export const qrDataUrl = (text: string, width = 512) => QRCode.toDataURL(text, { width, margin: 1, errorCorrectionLevel: "M" });
