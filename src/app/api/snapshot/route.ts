import { NextResponse, type NextRequest } from "next/server";
import { saveSnapshot } from "@/lib/history";
import { getPrices } from "@/lib/prices";

export const dynamic = "force-dynamic";

/**
 * Records the current spot prices into price_snapshots.
 * Called every 15 minutes by Supabase pg_cron and once a day by Vercel Cron.
 * Idempotent: one row per 15-minute bucket, so extra calls are harmless.
 * If CRON_SECRET is set, the caller must send it as a Bearer token.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const prices = await getPrices({ fresh: true });
    const status = await saveSnapshot(prices);
    return NextResponse.json({ status, at: new Date().toISOString() });
  } catch (err) {
    console.error("snapshot failed", err);
    return NextResponse.json({ error: "snapshot failed" }, { status: 500 });
  }
}
