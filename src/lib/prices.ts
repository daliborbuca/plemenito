export const GRAMS_PER_OUNCE = 31.1034768;

export type Metal = "XAU" | "XAG";

export type Prices = {
  /** Spot price per troy ounce in USD */
  usdPerOz: Record<Metal, number>;
  /** How many EUR one USD buys */
  usdToEur: number;
  updatedAt: string;
  source: "live" | "fallback";
};

// Used only if the external APIs are unreachable, so the page never breaks.
const FALLBACK: Prices = {
  usdPerOz: { XAU: 3700, XAG: 45 },
  usdToEur: 0.86,
  updatedAt: new Date(0).toISOString(),
  source: "fallback",
};

async function fetchMetal(symbol: Metal): Promise<{ price: number; updatedAt?: string }> {
  const res = await fetch(`https://api.gold-api.com/price/${symbol}`, {
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error(`gold-api ${symbol}: ${res.status}`);
  const data = await res.json();
  const price = Number(data?.price);
  if (!Number.isFinite(price) || price <= 0) throw new Error(`gold-api ${symbol}: bad price`);
  return { price, updatedAt: data?.updatedAt };
}

async function fetchUsdToEur(): Promise<number> {
  const res = await fetch("https://api.frankfurter.dev/v1/latest?from=USD&to=EUR", {
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error(`frankfurter: ${res.status}`);
  const data = await res.json();
  const rate = Number(data?.rates?.EUR);
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("frankfurter: bad rate");
  return rate;
}

export async function getPrices(): Promise<Prices> {
  try {
    const [gold, silver, usdToEur] = await Promise.all([
      fetchMetal("XAU"),
      fetchMetal("XAG"),
      fetchUsdToEur(),
    ]);
    return {
      usdPerOz: { XAU: gold.price, XAG: silver.price },
      usdToEur,
      updatedAt: gold.updatedAt ?? new Date().toISOString(),
      source: "live",
    };
  } catch (err) {
    console.error("Price fetch failed, using fallback:", err);
    return FALLBACK;
  }
}
