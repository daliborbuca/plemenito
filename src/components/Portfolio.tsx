"use client";

import { useState } from "react";
import { formatMoney, formatNumber, formatPercent, formatSignedMoney, parseAmount } from "@/lib/format";
import { PRODUCTS, metalValue, portfolioSummary, type Metal } from "@/lib/metals";
import type { Holding, NewHolding } from "./useHoldings";
import { Button, Card, CardTitle, Skeleton, inputClass, labelClass } from "./ui";

type Props = {
  eurPerOz: Record<Metal, number>;
  holdings: Holding[];
  loading: boolean;
  signedIn: boolean;
  error: string | null;
  onClearError: () => void;
  onAdd: (h: NewHolding) => void;
  onUpdate: (id: string, patch: Partial<Pick<Holding, "quantity" | "purchaseTotalEur" | "purchasedOn">>) => void;
  onRemove: (id: string) => void;
  migrateCount: number;
  onMigrate: () => void;
  onDismissMigrate: () => void;
};

function Donut({ gold, silver }: { gold: number; silver: number }) {
  const total = gold + silver;
  const r = 34;
  const c = 2 * Math.PI * r;
  const g = total > 0 ? gold / total : 0;
  return (
    <div className="flex items-center gap-4">
      <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label={`Zlato ${Math.round(g * 100)} %, srebro ${Math.round((1 - g) * 100)} %`}>
        <circle cx="44" cy="44" r={r} fill="none" stroke="var(--silver)" strokeOpacity={total ? 0.9 : 0.15} strokeWidth="12" />
        {total > 0 && (
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke="var(--gold)"
            strokeWidth="12"
            strokeDasharray={`${g * c} ${c}`}
            transform="rotate(-90 44 44)"
            strokeLinecap={g > 0 && g < 1 ? "round" : "butt"}
          />
        )}
      </svg>
      <ul className="space-y-1.5 text-sm">
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-gold" aria-hidden /> Zlato
          <span className="num ml-auto pl-3 font-medium">{total ? formatPercent(g * 100, 0, false) : "–"}</span>
        </li>
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-silver" aria-hidden /> Srebro
          <span className="num ml-auto pl-3 font-medium">{total ? formatPercent((1 - g) * 100, 0, false) : "–"}</span>
        </li>
      </ul>
    </div>
  );
}

function Row({ h, eurPerOz, onUpdate, onRemove }: {
  h: Holding;
  eurPerOz: Record<Metal, number>;
  onUpdate: Props["onUpdate"];
  onRemove: Props["onRemove"];
}) {
  const [editing, setEditing] = useState(false);
  const [qty, setQty] = useState(String(h.quantity));
  const [cost, setCost] = useState(formatNumber(h.purchaseTotalEur, 2));
  const value = metalValue(h.grams * h.quantity, eurPerOz[h.metal]);
  const diff = value - h.purchaseTotalEur;
  const pending = h.id.startsWith("tmp-");

  function save() {
    const q = Math.floor(Number(qty));
    const c = parseAmount(cost);
    if (q >= 1 && c >= 0) onUpdate(h.id, { quantity: q, purchaseTotalEur: c });
    setEditing(false);
  }

  return (
    <li className={`fade-up py-3.5 ${pending ? "opacity-60" : ""}`}>
      <div className="flex items-center gap-3">
        <span className={`h-9 w-1 shrink-0 rounded-full ${h.metal === "XAU" ? "bg-gold" : "bg-silver"}`} aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-ink">
            <span className="num">{h.quantity}</span> × {h.label}
          </div>
          <div className="num text-xs text-muted">
            Plačano {formatMoney(h.purchaseTotalEur)}
            {h.purchasedOn && ` · ${new Date(h.purchasedOn).toLocaleDateString("sl-SI")}`}
          </div>
        </div>
        <div className="text-right">
          <div className="num text-sm font-semibold text-ink">{formatMoney(value)}</div>
          <div className={`num text-xs ${diff >= 0 ? "text-up" : "text-down"}`}>{formatSignedMoney(diff)}</div>
        </div>
        <div className="flex gap-0.5">
          <button
            onClick={() => setEditing((v) => !v)}
            className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink"
            aria-label={`Uredi ${h.label}`}
            aria-expanded={editing}
            disabled={pending}
          >
            ✎
          </button>
          <button
            onClick={() => onRemove(h.id)}
            className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-down"
            aria-label={`Odstrani ${h.label}`}
            disabled={pending}
          >
            ✕
          </button>
        </div>
      </div>
      {editing && (
        <div className="mt-3 grid grid-cols-[90px_1fr_auto] gap-2 pl-4">
          <input aria-label="Količina" type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} className={`${inputClass} num`} />
          <input aria-label="Skupaj plačano (EUR)" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} className={`${inputClass} num`} />
          <Button onClick={save}>Shrani</Button>
        </div>
      )}
    </li>
  );
}

export default function Portfolio(p: Props) {
  const [productId, setProductId] = useState(PRODUCTS[0].id);
  const [qty, setQty] = useState("1");
  const [cost, setCost] = useState("");
  const [date, setDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const s = portfolioSummary(p.holdings, p.eurPerOz);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = Math.floor(Number(qty));
    const c = parseAmount(cost);
    if (!(q >= 1)) return setFormError("Količina mora biti vsaj 1.");
    if (!(c >= 0)) return setFormError("Vnesite plačani znesek v evrih.");
    setFormError(null);
    p.onAdd({ productId, quantity: q, purchaseTotalEur: c, purchasedOn: date || null });
    setCost("");
    setQty("1");
    setDate("");
  }

  const showMobileBar = !p.loading && p.holdings.length > 0;

  return (
    <Card id="portfelj" className="fade-up">
      <CardTitle hint={p.signedIn ? "☁ Shranjeno v oblaku" : "Shranjeno v tem brskalniku"}>Moj portfelj</CardTitle>

      {p.migrateCount > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-gold/40 bg-gold-soft px-4 py-3 text-sm">
          <span className="flex-1 text-ink">
            V tem brskalniku imate še {p.migrateCount} {p.migrateCount === 1 ? "pozicijo" : "pozicij"}. Jih prenesem v oblak?
          </span>
          <Button onClick={p.onMigrate} className="py-1.5">Prenesi</Button>
          <Button variant="ghost" onClick={p.onDismissMigrate} className="py-1.5">Ne zdaj</Button>
        </div>
      )}

      {p.error && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-down/40 bg-down/10 px-4 py-2.5 text-sm text-down">
          {p.error}
          <button onClick={p.onClearError} className="text-xs underline">Zapri</button>
        </div>
      )}

      {/* Sticky on mobile so totals stay in view while scrolling the holdings list. */}
      <div className="sticky top-0 z-10 -mx-5 mb-4 border-b border-line bg-surface/95 px-5 py-3 backdrop-blur-md sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <dl className="grid grid-cols-3 gap-2">
            {[
              { k: "Vrednost danes", v: formatMoney(s.value) },
              { k: "Nakupna cena", v: formatMoney(s.cost) },
              {
                k: "Dobiček / izguba",
                v: formatSignedMoney(s.diff),
                sub: s.cost > 0 ? formatPercent(s.diffPct) : undefined,
                tone: s.diff >= 0 ? "text-up" : "text-down",
              },
            ].map((x) => (
              <div key={x.k} className="rounded-xl bg-surface-2 px-3 py-3">
                <dt className="text-[11px] uppercase tracking-wide text-muted">{x.k}</dt>
                <dd className={`num mt-1 text-base font-semibold ${x.tone ?? "text-ink"}`}>
                  {p.loading ? <Skeleton className="h-5 w-20" /> : x.v}
                </dd>
                {x.sub && !p.loading && <dd className={`num text-xs ${x.tone}`}>{x.sub}</dd>}
              </div>
            ))}
          </dl>
          <Donut gold={s.byMetal.XAU} silver={s.byMetal.XAG} />
        </div>
      </div>

      {showMobileBar && (
        <aside
          aria-label="Povzetek portfelja"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur-md lg:hidden"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <div className="mx-auto flex max-w-6xl items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted">Vrednost</p>
              <p className="num text-lg font-semibold text-ink">{formatMoney(s.value)}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wide text-muted">Dobiček / izguba</p>
              <p className={`num text-lg font-semibold ${s.diff >= 0 ? "text-up" : "text-down"}`}>
                {formatSignedMoney(s.diff)}
                {s.cost > 0 && (
                  <span className="ml-1.5 text-sm font-medium">{formatPercent(s.diffPct)}</span>
                )}
              </p>
            </div>
          </div>
        </aside>
      )}

      <form onSubmit={submit} className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-[1.6fr_70px_1fr_1fr_auto]" noValidate>
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="pf-product" className={labelClass}>Izdelek</label>
          <select id="pf-product" value={productId} onChange={(e) => setProductId(e.target.value)} className={inputClass}>
            {PRODUCTS.map((x) => (
              <option key={x.id} value={x.id}>{x.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="pf-qty" className={labelClass}>Kosov</label>
          <input id="pf-qty" type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} className={`${inputClass} num`} />
        </div>
        <div>
          <label htmlFor="pf-cost" className={labelClass}>Plačano €</label>
          <input id="pf-cost" inputMode="decimal" placeholder="skupaj" value={cost} onChange={(e) => setCost(e.target.value)} className={`${inputClass} num`} aria-invalid={!!formError} />
        </div>
        <div>
          <label htmlFor="pf-date" className={labelClass}>Datum</label>
          <input id="pf-date" type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </div>
        <div className="flex items-end">
          <Button type="submit" className="w-full">Dodaj</Button>
        </div>
      </form>
      {formError && <p role="alert" className="mt-2 text-xs text-down">{formError}</p>}

      {p.loading ? (
        <div className="mt-5 space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : p.holdings.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-line px-6 py-8 text-center">
          <p className="text-sm font-medium text-ink">Portfelj je še prazen</p>
          <p className="mt-1 text-xs text-muted">Dodajte prvi kovanec ali palico in sproti spremljajte njeno vrednost.</p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {p.holdings.map((h) => (
            <Row key={h.id} h={h} eurPerOz={p.eurPerOz} onUpdate={p.onUpdate} onRemove={p.onRemove} />
          ))}
        </ul>
      )}
    </Card>
  );
}
