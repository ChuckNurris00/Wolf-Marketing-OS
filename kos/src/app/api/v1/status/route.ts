import { createAnonClient } from "@/lib/supabase/server";
import { apiError, bearer } from "@/lib/contract";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ref = new URL(req.url).searchParams.get("external_ref") ?? "";
  if (!ref) return Response.json({ error: "external_ref fehlt" }, { status: 400 });
  const { data, error } = await createAnonClient().rpc("kos_api_status", { p_key: bearer(req), p_external_ref: ref });
  if (error) return apiError(error.message);
  return Response.json(data);
}
