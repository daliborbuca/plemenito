export type Currency = "EUR" | "USD";

/**
 * Slovenian locale skips the thousands separator for 4-digit numbers ("1244 €"),
 * which looks inconsistent next to "102.304 €". We always group with a dot.
 */
function group(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "–";
  const sign = value < 0 ? "−" : "";
  const fixed = Math.abs(value).toFixed(decimals);
  const [i, d] = fixed.split(".");
  return `${sign}${group(i)}${d ? "," + d : ""}`;
}

/** Money with sensible precision: cents below 100, whole units above. */
export function formatMoney(value: number, currency: Currency = "EUR", opts?: { decimals?: number }): string {
  const decimals = opts?.decimals ?? (Math.abs(value) < 100 ? 2 : 0);
  const symbol = currency === "EUR" ? "€" : "$";
  const n = formatNumber(value, decimals);
  return currency === "EUR" ? `${n} ${symbol}` : `${symbol}${n.replace("−", "−")}`;
}

export function formatSignedMoney(value: number, currency: Currency = "EUR"): string {
  const s = formatMoney(Math.abs(value), currency);
  if (value > 0) return `+${s}`;
  if (value < 0) return `−${s}`;
  return s;
}

export function formatPercent(value: number, decimals = 1, signed = true): string {
  if (!Number.isFinite(value)) return "–";
  const sign = signed ? (value > 0 ? "+" : value < 0 ? "−" : "") : value < 0 ? "−" : "";
  return `${sign}${formatNumber(Math.abs(value), decimals)} %`;
}
