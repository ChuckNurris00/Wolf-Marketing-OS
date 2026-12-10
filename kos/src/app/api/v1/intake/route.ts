import { createAnonClient } from "@/lib/supabase/server";
import { apiError, bearer } from "@/lib/contract";

export const dynamic = "force-dynamic";

/** POST /api/v1/intake  {external_ref, customer:{name,...}, request:{title, description}} */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 256 * 1024) return Response.json({ error: "Zu groß" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return Response.json({ error: "Kein gültiges JSON" }, { status: 400 }); }
  const { data, error } = await createAnonClient().rpc("kos_api_intake", { p_key: bearer(req), p_payload: body });
  if (error) return apiError(error.message);
  return Response.json(data, { status: 201 });
}
