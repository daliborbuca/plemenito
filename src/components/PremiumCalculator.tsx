"use client";

import { useState } from "react";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";
import {
  PRODUCTS,
  judgePremium,
  metalValue,
  premium,
  typicalPremium,
  type Metal,
} from "@/lib/metals";
import { Card, CardTitle, inputClass, labelClass } from "./ui";

const VERDICT_STYLE = {
  ugodno: "text-up",
  običajno: "text-gold",
  drago: "text-down",
} as const;

export default function PremiumCalculator({ eurPerOz }: { eurPerOz: Record<Metal, number> }) {
  const [productId, setProductId] = useState(PRODUCTS[0].id);
  const [raw, setRaw] = useState("");
  const product = PRODUCTS.find((p) => p.id === productId)!;
  const intrinsic = metalValue(product.grams, eurPerOz[product.metal]);
  const price = Number(raw.replace(/\./g, "").replace(",", "."));
  const hasPrice = raw.trim() !== "" && Number.isFinite(price) && price > 0;
  const invalid = raw.trim() !== "" && !hasPrice;
  const p = premium(price, intrinsic);
  const range = typicalPremium(product);
  const verdict = judgePremium(p.pct, range);

  // Gauge scale: 0 % to twice the typical upper bound
  const scaleMax = Math.max(range.high * 2, 5);
  const pos = hasPrice ? Math.min(100, Math.max(0, (p.pct / scaleMax) * 100)) : 0;
  const lowPos = (range.low / scaleMax) * 100;
  const highPos = (range.high / scaleMax) * 100;

  return (
    <Card className="fade-up">
      <CardTitle hint="Ali je ponudba poštena?">Kalkulator premije</CardTitle>

      <label htmlFor="pc-product" className={labelClass}>
        Izdelek
      </label>
      <select id="pc-product" value={productId} onChange={(e) => setProductId(e.target.value)} className={inputClass}>
        <optgroup label="Zlato">
          {PRODUCTS.filter((x) => x.metal === "XAU").map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </optgroup>
        <optgroup label="Srebro">
          {PRODUCTS.filter((x) => x.metal === "XAG").map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </optgroup>
      </select>

      <label htmlFor="pc-price" className={`${labelClass} mt-4`}>
        Cena v trgovini (EUR)
      </label>
      <input
        id="pc-price"
        inputMode="decimal"
        autoComplete="off"
        placeholder={`npr. ${formatNumber(intrinsic * (1 + range.high / 100))}`}
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        aria-invalid={invalid}
        aria-describedby="pc-help"
        className={`${inputClass} num ${invalid ? "border-down" : ""}`}
      />
      <p id="pc-help" className={`mt-1.5 text-xs ${invalid ? "text-down" : "text-muted"}`}>
        {invalid ? "Vnesite znesek, na primer 1.880 ali 1880,50." : "Vpišite ceno, ki jo ponuja trgovec."}
      </p>

      <dl className="mt-5 space-y-2.5 rounded-xl bg-surface-2 p-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Vrednost kovine ({formatNumber(product.grams, 2)} g)</dt>
          <dd className="num font-medium text-ink">{formatMoney(intrinsic)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Cena čiste kovine na gram</dt>
          <dd className="num font-medium text-ink">
            {hasPrice ? formatMoney(price / product.grams, "EUR", { decimals: 2 }) : "–"}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Premija</dt>
          <dd className="num font-medium text-ink">
            {hasPrice ? `${formatMoney(p.abs)} · ${formatPercent(p.pct)}` : "–"}
          </dd>
        </div>
      </dl>

      {/* Gauge */}
      <div className="mt-5" aria-live="polite">
        <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-2">
          <div className="absolute inset-y-0 left-0 bg-up/35" style={{ width: `${lowPos}%` }} />
          <div className="absolute inset-y-0 bg-gold/40" style={{ left: `${lowPos}%`, width: `${highPos - lowPos}%` }} />
          <div className="absolute inset-y-0 right-0 bg-down/30" style={{ left: `${highPos}%` }} />
        </div>
        <div className="relative h-4">
          {hasPrice && (
            <div
              className="absolute -top-[14px] h-[18px] w-[3px] -translate-x-1/2 rounded-full bg-ink shadow transition-[left] duration-300"
              style={{ left: `${pos}%` }}
              aria-hidden
            />
          )}
        </div>
        <div className="flex justify-between text-[11px] text-muted">
          <span>ugodno</span>
          <span>običajno {range.low}–{range.high} %</span>
          <span>drago</span>
        </div>
        {hasPrice && (
          <p className="mt-3 text-sm">
            Ocena: <strong className={VERDICT_STYLE[verdict]}>{verdict}</strong>
            <span className="text-muted">
              {" "}
              {verdict === "ugodno"
                ? "Cena je pod običajnim razponom za ta izdelek."
                : verdict === "običajno"
                  ? "Cena je v običajnem razponu za ta izdelek."
                  : product.metal === "XAG"
                    ? "Nad običajnim razponom. Pri srebru je v ceni tudi 22 % DDV, primerjajte več trgovcev."
                    : "Nad običajnim razponom. Preverite ponudbo drugih trgovcev."}
            </span>
          </p>
        )}
      </div>
    </Card>
  );
}
