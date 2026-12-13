import { NextResponse } from "next/server";
import { getDayAgo } from "@/lib/history";
import { getPrices } from "@/lib/prices";

export const revalidate = 300;

export async function GET() {
  const [prices, dayAgo] = await Promise.all([getPrices(), getDayAgo()]);
  return NextResponse.json({ prices, dayAgo });
}
