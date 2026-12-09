import { NextResponse } from "next/server";
import { qrPng } from "@/lib/qr";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[A-Za-z0-9]{6,16}$/.test(code)) return new NextResponse("Ungültig", { status: 404 });
  const png = await qrPng(code);
  return new NextResponse(new Uint8Array(png), {
    headers: { "content-type": "image/png", "content-disposition": `inline; filename="qr-${code}.png"`, "cache-control": "public, max-age=86400" },
  });
}
