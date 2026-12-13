export const GRAMS_PER_OUNCE = 31.1034768;

export type Metal = "XAU" | "XAG";

export const METAL_NAME: Record<Metal, string> = { XAU: "Zlato", XAG: "Srebro" };

export type Product = {
  id: string;
  label: string;
  metal: Metal;
  grams: number; // fine metal content
  kind: "coin" | "bar";
};

const oz = (f: number) => GRAMS_PER_OUNCE * f;

export const PRODUCTS: Product[] = [
  { id: "au-coin-1oz", label: "Zlati kovanec 1 oz", metal: "XAU", grams: oz(1), kind: "coin" },
  { id: "au-coin-12oz", label: "Zlati kovanec 1/2 oz", metal: "XAU", grams: oz(0.5), kind: "coin" },
  { id: "au-coin-14oz", label: "Zlati kovanec 1/4 oz", metal: "XAU", grams: oz(0.25), kind: "coin" },
  { id: "au-coin-110oz", label: "Zlati kovanec 1/10 oz", metal: "XAU", grams: oz(0.1), kind: "coin" },
  { id: "au-bar-1g", label: "Zlata ploščica 1 g", metal: "XAU", grams: 1, kind: "bar" },
  { id: "au-bar-5g", label: "Zlata ploščica 5 g", metal: "XAU", grams: 5, kind: "bar" },
  { id: "au-bar-10g", label: "Zlata ploščica 10 g", metal: "XAU", grams: 10, kind: "bar" },
  { id: "au-bar-20g", label: "Zlata ploščica 20 g", metal: "XAU", grams: 20, kind: "bar" },
  { id: "au-bar-50g", label: "Zlata palica 50 g", metal: "XAU", grams: 50, kind: "bar" },
  { id: "au-bar-100g", label: "Zlata palica 100 g", metal: "XAU", grams: 100, kind: "bar" },
  { id: "au-bar-1kg", label: "Zlata palica 1 kg", metal: "XAU", grams: 1000, kind: "bar" },
  { id: "ag-coin-1oz", label: "Srebrni kovanec 1 oz", metal: "XAG", grams: oz(1), kind: "coin" },
  { id: "ag-bar-1kg", label: "Srebrna palica 1 kg", metal: "XAG", grams: 1000, kind: "bar" },
];

export function findProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

/** Value of `grams` of metal given a price per troy ounce. */
export function metalValue(grams: number, pricePerOz: number): number {
  return (grams / GRAMS_PER_OUNCE) * pricePerOz;
}

export function premium(productPrice: number, intrinsic: number) {
  const abs = productPrice - intrinsic;
  const pct = intrinsic > 0 ? (abs / intrinsic) * 100 : 0;
  return { abs, pct };
}

/**
 * Typical dealer premium range (in %) for a product, used to judge an offer.
 * Smaller pieces and silver (22 % VAT in Slovenia) carry higher premiums.
 */
export function typicalPremium(p: Pick<Product, "metal" | "grams">): { low: number; high: number } {
  if (p.metal === "XAG") return p.grams >= 500 ? { low: 25, high: 40 } : { low: 30, high: 50 };
  if (p.grams >= 500) return { low: 1, high: 3 };
  if (p.grams >= 50) return { low: 2, high: 4 };
  if (p.grams >= 20) return { low: 3, high: 6 };
  if (p.grams >= 5) return { low: 5, high: 10 };
  return { low: 10, high: 25 };
}

export type Verdict = "ugodno" | "običajno" | "drago";

export function judgePremium(pct: number, range: { low: number; high: number }): Verdict {
  if (pct <= range.low) return "ugodno";
  if (pct <= range.high) return "običajno";
  return "drago";
}

export type HoldingLike = { metal: Metal; grams: number; quantity: number; purchaseTotalEur: number };

export function portfolioSummary(holdings: HoldingLike[], eurPerOz: Record<Metal, number>) {
  let value = 0;
  let cost = 0;
  const byMetal: Record<Metal, number> = { XAU: 0, XAG: 0 };
  for (const h of holdings) {
    const v = metalValue(h.grams * h.quantity, eurPerOz[h.metal]);
    value += v;
    cost += h.purchaseTotalEur;
    byMetal[h.metal] += v;
  }
  const diff = value - cost;
  const diffPct = cost > 0 ? (diff / cost) * 100 : 0;
  return { value, cost, diff, diffPct, byMetal };
}

export function change(current: number, previous: number | null | undefined) {
  if (previous == null || !Number.isFinite(previous) || previous <= 0) return null;
  const abs = current - previous;
  return { abs, pct: (abs / previous) * 100 };
}
