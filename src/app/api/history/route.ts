import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getHistory } from "@/lib/history";

export const revalidate = 300;

const Query = z.object({ range: z.enum(["24h", "7d", "30d"]).default("7d") });

export async function GET(req: NextRequest) {
  const parsed = Query.safeParse({ range: req.nextUrl.searchParams.get("range") ?? undefined });
  if (!parsed.success) return NextResponse.json({ error: "invalid range" }, { status: 400 });
  const points = await getHistory(parsed.data.range);
  return NextResponse.json(
    { range: parsed.data.range, points },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}
