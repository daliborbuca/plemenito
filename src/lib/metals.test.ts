import { describe, expect, it } from "vitest";
import {
  GRAMS_PER_OUNCE,
  change,
  judgePremium,
  metalValue,
  portfolioSummary,
  premium,
  typicalPremium,
} from "./metals";
import { formatMoney, formatNumber, formatPercent, formatSignedMoney, parseAmount } from "./format";

describe("metal math", () => {
  it("values one ounce at the ounce price", () => {
    expect(metalValue(GRAMS_PER_OUNCE, 3000)).toBeCloseTo(3000, 6);
  });

  it("values 100 g correctly", () => {
    expect(metalValue(100, 3110.34768)).toBeCloseTo(10000, 4);
  });

  it("computes premium in absolute and percent", () => {
    const p = premium(1050, 1000);
    expect(p.abs).toBe(50);
    expect(p.pct).toBeCloseTo(5);
  });

  it("judges a premium against the typical range", () => {
    const range = typicalPremium({ metal: "XAU", grams: GRAMS_PER_OUNCE });
    expect(judgePremium(range.low - 0.5, range)).toBe("ugodno");
    expect(judgePremium(range.high + 1, range)).toBe("drago");
  });

  it("summarises a portfolio", () => {
    const s = portfolioSummary(
      [
        { metal: "XAU", grams: GRAMS_PER_OUNCE, quantity: 2, purchaseTotalEur: 5000 },
        { metal: "XAG", grams: 1000, quantity: 1, purchaseTotalEur: 1000 },
      ],
      { XAU: 3000, XAG: 31.1034768 },
    );
    expect(s.value).toBeCloseTo(6000 + 1000, 4);
    expect(s.cost).toBe(6000);
    expect(s.diff).toBeCloseTo(1000, 4);
    expect(s.byMetal.XAU).toBeCloseTo(6000, 4);
  });

  it("returns null change without a previous value", () => {
    expect(change(100, null)).toBeNull();
    expect(change(110, 100)?.pct).toBeCloseTo(10);
  });
});

describe("formatting", () => {
  it("always groups thousands", () => {
    expect(formatNumber(1244)).toBe("1.244");
    expect(formatNumber(102304)).toBe("102.304");
    expect(formatNumber(1.3, 2)).toBe("1,30");
  });

  it("formats money and signs", () => {
    expect(formatMoney(3449)).toBe("3.449 €");
    expect(formatMoney(41.2)).toBe("41,20 €");
    expect(formatSignedMoney(-1449)).toBe("−1.449 €");
    expect(formatPercent(72.44)).toBe("+72,4 %");
  });
});

describe("parseAmount", () => {
  it.each([
    ["1880.50", 1880.5],
    ["1880,50", 1880.5],
    ["1.880,50", 1880.5],
    ["1,880.50", 1880.5],
    ["1.880", 1880],
    ["12.345.678", 12345678],
    ["3449", 3449],
    ["0.5", 0.5],
    ["1 880 €", 1880],
  ])("parses %s", (input, expected) => {
    expect(parseAmount(input)).toBeCloseTo(expected, 6);
  });

  it("rejects garbage", () => {
    expect(parseAmount("abc")).toBeNaN();
    expect(parseAmount("")).toBeNaN();
  });
});
