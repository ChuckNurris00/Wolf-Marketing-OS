import { Client } from "pg";
import { randomUUID, createHash } from "node:crypto";

export const DB_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export async function connect() {
  const c = new Client({ connectionString: DB_URL });
  await c.connect();
  return c;
}

/** Legt einen echten auth.users-Eintrag an (Trigger erzeugt public.users). */
export async function createAuthUser(db: Client, email: string): Promise<string> {
  const id = randomUUID();
  await db.query(
    `insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
       raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
     values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2::text, '', now(),
       '{}', jsonb_build_object('display_name', $2::text), now(), now())`,
    [id, email],
  );
  return id;
}

/** Fuehrt fn als authentifizierter Nutzer (JWT-sub) in einer Transaktion aus, die zurueckgerollt wird. */
export async function asUser<T>(db: Client, authId: string | null, fn: () => Promise<T>, commit = false): Promise<T> {
  await db.query("begin");
  try {
    if (authId) {
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [
        JSON.stringify({ sub: authId, role: "authenticated" }),
      ]);
      await db.query("set local role authenticated");
    } else {
      await db.query(`select set_config('request.jwt.claims', '{"role":"anon"}', true)`);
      await db.query("set local role anon");
    }
    const r = await fn();
    await db.query(commit ? "commit" : "rollback");
    return r;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}

export async function asService<T>(db: Client, fn: () => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    await db.query("set local role service_role");
    const r = await fn();
    await db.query("commit");
    return r;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}

export function sha256(s: string) {
  return createHash("sha256").update(s).digest("hex");
}
