import "server-only";
import type { Prices } from "./prices";
import { adminClient, publicClient } from "./supabase-server";

export type Range = "24h" | "7d" | "30d";

export type Snapshot = {
  t: string; // ISO time
  xau: number; // USD per oz
  xag: number;
  usdEur: number;
};

const RANGE_MS: Record<Range, number> = {
  "24h": 24 * 3600e3,
  "7d": 7 * 24 * 3600e3,
  "30d": 30 * 24 * 3600e3,
};

/** Snapshots are bucketed to 15 minutes, so repeated calls never create duplicates. */
export function bucketOf(date: Date, minutes = 15): string {
  const ms = minutes * 60e3;
  return new Date(Math.floor(date.getTime() / ms) * ms).toISOString();
}

export async function saveSnapshot(prices: Prices): Promise<"saved" | "skipped" | "disabled"> {
  if (prices.source !== "live") return "skipped";
  const db = adminClient();
  if (!db) return "disabled";
  const { error } = await db.from("price_snapshots").upsert(
    {
      bucket: bucketOf(new Date()),
      xau_usd: prices.usdPerOz.XAU,
      xag_usd: prices.usdPerOz.XAG,
      usd_eur: prices.usdToEur,
    },
    { onConflict: "bucket", ignoreDuplicates: true },
  );
  if (error) throw new Error(error.message);
  return "saved";
}

/** Downsample so the chart never gets more than ~maxPoints points. */
function downsample<T>(rows: T[], maxPoints: number): T[] {
  if (rows.length <= maxPoints) return rows;
  const step = rows.length / maxPoints;
  const out: T[] = [];
  for (let i = 0; i < maxPoints; i++) out.push(rows[Math.floor(i * step)]);
  out.push(rows[rows.length - 1]);
  return out;
}

export async function getHistory(range: Range): Promise<Snapshot[]> {
  const db = publicClient();
  if (!db) return [];
  const since = new Date(Date.now() - RANGE_MS[range]).toISOString();
  const { data, error } = await db
    .from("price_snapshots")
    .select("bucket, xau_usd, xag_usd, usd_eur")
    .gte("bucket", since)
    .order("bucket", { ascending: true })
    .limit(3000);
  if (error || !data) return [];
  return downsample(
    data.map((r) => ({
      t: r.bucket as string,
      xau: Number(r.xau_usd),
      xag: Number(r.xag_usd),
      usdEur: Number(r.usd_eur),
    })),
    240,
  );
}

/** The snapshot closest to 24 hours ago (within a 3 hour window), for daily change. */
export async function getDayAgo(): Promise<Snapshot | null> {
  const db = publicClient();
  if (!db) return null;
  const target = Date.now() - 24 * 3600e3;
  const from = new Date(target - 3 * 3600e3).toISOString();
  const to = new Date(target + 3 * 3600e3).toISOString();
  const { data } = await db
    .from("price_snapshots")
    .select("bucket, xau_usd, xag_usd, usd_eur")
    .gte("bucket", from)
    .lte("bucket", to)
    .order("bucket", { ascending: true });
  if (!data?.length) return null;
  const best = data.reduce((a, b) =>
    Math.abs(new Date(a.bucket).getTime() - target) <= Math.abs(new Date(b.bucket).getTime() - target) ? a : b,
  );
  return { t: best.bucket, xau: Number(best.xau_usd), xag: Number(best.xag_usd), usdEur: Number(best.usd_eur) };
}
