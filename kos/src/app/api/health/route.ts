export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({ ok: true, service: "kaufmaennisches-os", contract: "1.0" });
}
