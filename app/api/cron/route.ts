import { hasDb, refreshEveryone } from "@/lib/db";

export const maxDuration = 30;

// Vercel Cron ส่ง Authorization: Bearer $CRON_SECRET มาให้เอง
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (!hasDb()) return Response.json({ error: "no database" }, { status: 503 });
  try {
    return Response.json({ failed: await refreshEveryone() });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "refresh failed" }, { status: 502 });
  }
}
