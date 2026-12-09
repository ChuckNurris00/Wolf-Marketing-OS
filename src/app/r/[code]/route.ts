import { NextResponse, type NextRequest } from "next/server";
import { createAnonClient } from "@/lib/supabase/server";

/** QR-Weiterleitung: nur auf eigene, veroeffentlichte Landingpages (kein Open Redirect). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[A-Za-z0-9]{6,16}$/.test(code)) return new NextResponse("Ungültiger Code", { status: 404 });
  const isTest = req.nextUrl.searchParams.get("test") === "1";
  const { data } = await createAnonClient().rpc("resolve_tracking_code", { p_code: code, p_is_test: isTest });
  const r = data as { ok: boolean; slug?: string } | null;
  if (!r?.ok || !r.slug) {
    return new NextResponse("Diese Aktion ist nicht mehr aktiv.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return NextResponse.redirect(new URL(`/l/${r.slug}?c=${code}`, req.url), 302);
}
