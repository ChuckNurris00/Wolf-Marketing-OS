import QRCode from "qrcode";
import { env } from "@/lib/env";

export const trackingUrl = (code: string) => `${env.siteUrl.replace(/\/$/, "")}/r/${code}`;

export async function qrPng(code: string, size = 600) {
  return QRCode.toBuffer(trackingUrl(code), { type: "png", width: size, margin: 4, errorCorrectionLevel: "M" });
}
