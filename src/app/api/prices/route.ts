import { NextResponse } from "next/server";
import { getPrices } from "@/lib/prices";

export const revalidate = 300;

export async function GET() {
  const prices = await getPrices();
  return NextResponse.json(prices);
}
