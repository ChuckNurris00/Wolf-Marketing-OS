import { createAnonClient } from "@/lib/supabase/server";
import { apiError, bearer, toEnvelope, type KosEvent } from "@/lib/contract";

export const dynamic = "force-dynamic";

/** GET /api/v1/events?after=<cursor>&limit=<n>&format=contract|raw */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const after = Number(url.searchParams.get("after") ?? 0) || 0;
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100) || 100, 1), 500);
  const { data, error } = await createAnonClient().rpc("kos_api_events", { p_key: bearer(req), p_after: after, p_limit: limit });
  if (error) return apiError(error.message);
  const rows = (data ?? []) as KosEvent[];
  const nextCursor = rows.length ? rows[rows.length - 1].seq : after;
  if (url.searchParams.get("format") === "raw") return Response.json({ events: rows, nextCursor });
  return Response.json({ events: rows.map(toEnvelope).filter(Boolean), nextCursor });
}
