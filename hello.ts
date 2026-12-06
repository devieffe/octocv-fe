import { timingSafeEqual } from "node:crypto";
import { createRealtime, rawSql } from "@neon/realtime/server";

// Only Django can request a capability; the query itself rechecks staff status
// so a revoked administrator cannot continue receiving account updates.
export default async function liveAccounts(request: Request): Promise<Response> {
  const expected = process.env.OCTOCV_FUNCTION_KEY || "";
  const supplied = request.headers.get("x-octocv-key") || "";
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  if (request.method !== "POST" || !expected || a.length !== b.length || !timingSafeEqual(a, b)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!Number.isSafeInteger(body?.user_id) || body.user_id < 1) {
    return new Response("Invalid request", { status: 400 });
  }
  const database = new URL(process.env.DATABASE_URL!).pathname.slice(1);
  const realtime = createRealtime({ secret: process.env.OCTOCV_REALTIME_SECRET!, db: database });
  const query = rawSql(
    `SELECT u.id, u.email, u.first_name, u.last_name, u.date_joined
       FROM api_customuser u JOIN api_customuser viewer ON viewer.id = $1
      WHERE viewer.is_staff = true AND viewer.is_active = true
        AND (viewer.is_superuser = true OR (u.is_staff = false AND u.is_superuser = false) OR u.id = viewer.id)`,
    [body.user_id],
  );
  return Response.json(await realtime.seal({ query }));
}
