"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { GRAMS_PER_OUNCE, type Metal, type Prices } from "@/lib/prices";
import { supabase } from "@/lib/supabase";

type Currency = "EUR" | "USD";

type Holding = {
  id: string;
  metal: Metal;
  label: string;
  grams: number; // weight of one piece
  quantity: number;
  purchaseTotalEur: number;
};

const METAL_NAME: Record<Metal, string> = { XAU: "Zlato", XAG: "Srebro" };

const PRESETS: { label: string; metal: Metal; grams: number }[] = [
  { label: "Zlati kovanec 1 oz", metal: "XAU", grams: GRAMS_PER_OUNCE },
  { label: "Zlata palica 10 g", metal: "XAU", grams: 10 },
  { label: "Zlata palica 100 g", metal: "XAU", grams: 100 },
  { label: "Srebrni kovanec 1 oz", metal: "XAG", grams: GRAMS_PER_OUNCE },
  { label: "Srebrna palica 1 kg", metal: "XAG", grams: 1000 },
];

const STORAGE_KEY = "plemenito.holdings.v1";

function money(value: number, currency: Currency) {
  return new Intl.NumberFormat("sl-SI", {
    style: "currency",
    currency,
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);
}

function pct(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(1).replace(".", ",")} %`;
}

function loadLocal(): Holding[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Holding[]) : [];
  } catch {
    return [];
  }
}

function saveLocal(items: Holding[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* storage can be unavailable; the app keeps working in memory */
  }
}

export default function Dashboard({ initialPrices }: { initialPrices: Prices }) {
  const [prices, setPrices] = useState<Prices>(initialPrices);
  const [currency, setCurrency] = useState<Currency>("EUR");
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [session, setSession] = useState<Session | null>(null);

  // ---- live prices, refreshed every 5 minutes
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const res = await fetch("/api/prices", { cache: "no-store" });
        if (res.ok) setPrices(await res.json());
      } catch {
        /* keep last known prices */
      }
    }, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  // ---- auth (only when Supabase is configured)
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // ---- load holdings: Supabase for signed-in users, localStorage for guests
  const loadHoldings = useCallback(async () => {
    if (supabase && session) {
      const { data, error } = await supabase
        .from("holdings")
        .select("id, metal, label, grams, quantity, purchase_total_eur")
        .order("created_at", { ascending: true });
      if (!error && data) {
        setHoldings(
          data.map((r) => ({
            id: r.id,
            metal: r.metal as Metal,
            label: r.label,
            grams: Number(r.grams),
            quantity: r.quantity,
            purchaseTotalEur: Number(r.purchase_total_eur),
          })),
        );
      }
    } else {
      setHoldings(loadLocal());
    }
  }, [session]);

  useEffect(() => {
    loadHoldings();
  }, [loadHoldings]);

  // ---- price helpers
  const rate = currency === "EUR" ? prices.usdToEur : 1;
  const perOz = (m: Metal) => prices.usdPerOz[m] * rate;
  const perGram = (m: Metal) => perOz(m) / GRAMS_PER_OUNCE;
  const perGramEur = (m: Metal) => (prices.usdPerOz[m] * prices.usdToEur) / GRAMS_PER_OUNCE;
  const ratio = prices.usdPerOz.XAU / prices.usdPerOz.XAG;

  // ---- portfolio totals (always in EUR, since purchases are entered in EUR)
  const totals = useMemo(() => {
    let value = 0;
    let cost = 0;
    for (const h of holdings) {
      value += h.grams * h.quantity * perGramEur(h.metal);
      cost += h.purchaseTotalEur;
    }
    return { value, cost, diff: value - cost };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdings, prices]);

  async function addHolding(h: Omit<Holding, "id">) {
    if (supabase && session) {
      const { error } = await supabase.from("holdings").insert({
        user_id: session.user.id,
        metal: h.metal,
        label: h.label,
        grams: h.grams,
        quantity: h.quantity,
        purchase_total_eur: h.purchaseTotalEur,
      });
      if (!error) loadHoldings();
    } else {
      const next = [...holdings, { ...h, id: crypto.randomUUID() }];
      setHoldings(next);
      saveLocal(next);
    }
  }

  async function removeHolding(id: string) {
    if (supabase && session) {
      const { error } = await supabase.from("holdings").delete().eq("id", id);
      if (!error) loadHoldings();
    } else {
      const next = holdings.filter((h) => h.id !== id);
      setHoldings(next);
      saveLocal(next);
    }
  }

  const updated = new Date(prices.updatedAt);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      {/* header */}
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
            Plemenito<span className="text-amber-500">.</span>
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Cene zlata in srebra v živo, kalkulator premije in vaš portfelj na enem mestu.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-full border border-stone-200 bg-white p-1 text-sm">
            {(["EUR", "USD"] as Currency[]).map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                className={`rounded-full px-3 py-1 transition ${
                  currency === c ? "bg-stone-900 text-white" : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <AuthBox session={session} />
        </div>
      </header>

      {prices.source === "fallback" && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Vir cen trenutno ni dosegljiv, prikazane so okvirne vrednosti.
        </div>
      )}

      {/* spot prices */}
      <section className="grid gap-4 sm:grid-cols-3">
        {(["XAU", "XAG"] as Metal[]).map((m) => (
          <div
            key={m}
            className={`rounded-2xl border bg-white p-5 shadow-sm ${
              m === "XAU" ? "border-amber-200" : "border-stone-200"
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-medium text-stone-500">
              <span
                className={`inline-block h-2.5 w-2.5 rounded-full ${
                  m === "XAU" ? "bg-amber-400" : "bg-stone-400"
                }`}
              />
              {METAL_NAME[m]} · {m}
            </div>
            <div className="mt-2 text-3xl font-semibold text-stone-900">
              {money(perOz(m), currency)}
            </div>
            <div className="text-xs text-stone-500">za trojsko unčo (31,10 g)</div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-lg bg-stone-50 px-3 py-2">
                <div className="text-xs text-stone-500">1 gram</div>
                <div className="font-medium">{money(perGram(m), currency)}</div>
              </div>
              <div className="rounded-lg bg-stone-50 px-3 py-2">
                <div className="text-xs text-stone-500">1 kilogram</div>
                <div className="font-medium">{money(perGram(m) * 1000, currency)}</div>
              </div>
            </div>
          </div>
        ))}
        <div className="rounded-2xl border border-stone-200 bg-stone-900 p-5 text-white shadow-sm">
          <div className="text-sm font-medium text-stone-400">Razmerje zlato / srebro</div>
          <div className="mt-2 text-3xl font-semibold">{ratio.toFixed(1).replace(".", ",")}</div>
          <p className="mt-2 text-xs leading-relaxed text-stone-400">
            Za eno unčo zlata dobite toliko unč srebra. Višje razmerje pomeni, da je srebro
            relativno poceni.
          </p>
          <p className="mt-4 text-xs text-stone-500">
            Posodobljeno: {updated.getTime() > 0 ? updated.toLocaleString("sl-SI") : "ni podatka"}
          </p>
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <PremiumCalculator perGramEur={perGramEur} className="lg:col-span-2" />
        <Portfolio
          className="lg:col-span-3"
          holdings={holdings}
          totals={totals}
          perGramEur={perGramEur}
          onAdd={addHolding}
          onRemove={removeHolding}
          signedIn={!!session}
        />
      </div>

      <footer className="mt-12 border-t border-stone-200 pt-6 text-xs text-stone-400">
        Cene: gold-api.com (spot, USD) in Evropska centralna banka prek frankfurter.dev (tečaj
        USD/EUR). Informativni prikaz, ne finančni nasvet. Izdelal Dalibor Stanojlović.
      </footer>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function PremiumCalculator({
  perGramEur,
  className = "",
}: {
  perGramEur: (m: Metal) => number;
  className?: string;
}) {
  const [preset, setPreset] = useState(0);
  const [price, setPrice] = useState("");
  const p = PRESETS[preset];
  const metalValue = p.grams * perGramEur(p.metal);
  const productPrice = Number(price.replace(",", "."));
  const hasPrice = Number.isFinite(productPrice) && productPrice > 0;
  const premium = productPrice - metalValue;
  const premiumPct = (premium / metalValue) * 100;

  return (
    <section className={`rounded-2xl border border-stone-200 bg-white p-5 shadow-sm ${className}`}>
      <h2 className="text-lg font-semibold text-stone-900">Kalkulator premije</h2>
      <p className="mt-1 text-sm text-stone-500">
        Koliko plačate nad vrednostjo same kovine?
      </p>

      <label className="mt-4 block text-sm font-medium text-stone-700">Izdelek</label>
      <select
        value={preset}
        onChange={(e) => setPreset(Number(e.target.value))}
        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
      >
        {PRESETS.map((x, i) => (
          <option key={x.label} value={i}>
            {x.label}
          </option>
        ))}
      </select>

      <label className="mt-4 block text-sm font-medium text-stone-700">Ponujena cena (EUR)</label>
      <input
        inputMode="decimal"
        placeholder="npr. 3350"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
      />

      <div className="mt-5 space-y-2 rounded-xl bg-stone-50 p-4 text-sm">
        <Row label="Vrednost kovine (spot)" value={money(metalValue, "EUR")} />
        {hasPrice && (
          <>
            <Row label="Premija" value={money(premium, "EUR")} />
            <Row
              label="Premija v %"
              value={pct(premiumPct)}
              highlight={premiumPct > 8 ? "bad" : premiumPct < 3 ? "good" : undefined}
            />
          </>
        )}
      </div>
      {hasPrice && (
        <p className="mt-3 text-xs text-stone-500">
          {premiumPct > 8
            ? "Premija je visoka. Pri tej velikosti je običajno nižja."
            : premiumPct < 3
              ? "Zelo ugodna premija."
              : "Premija je v običajnem razponu."}
        </p>
      )}
    </section>
  );
}

function Row({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: "good" | "bad";
}) {
  return (
    <div className="flex justify-between">
      <span className="text-stone-500">{label}</span>
      <span
        className={`font-medium ${
          highlight === "good" ? "text-emerald-600" : highlight === "bad" ? "text-rose-600" : "text-stone-900"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Portfolio({
  holdings,
  totals,
  perGramEur,
  onAdd,
  onRemove,
  signedIn,
  className = "",
}: {
  holdings: Holding[];
  totals: { value: number; cost: number; diff: number };
  perGramEur: (m: Metal) => number;
  onAdd: (h: Omit<Holding, "id">) => void;
  onRemove: (id: string) => void;
  signedIn: boolean;
  className?: string;
}) {
  const [preset, setPreset] = useState(0);
  const [quantity, setQuantity] = useState("1");
  const [cost, setCost] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = PRESETS[preset];
    const q = Math.max(1, Math.floor(Number(quantity)));
    const c = Number(cost.replace(",", "."));
    if (!Number.isFinite(c) || c < 0) return;
    onAdd({ metal: p.metal, label: p.label, grams: p.grams, quantity: q, purchaseTotalEur: c });
    setCost("");
    setQuantity("1");
  }

  const diffPct = totals.cost > 0 ? (totals.diff / totals.cost) * 100 : 0;

  return (
    <section className={`rounded-2xl border border-stone-200 bg-white p-5 shadow-sm ${className}`}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold text-stone-900">Moj portfelj</h2>
        <span className="text-xs text-stone-400">
          {signedIn ? "Shranjeno v oblaku" : "Shranjeno v tem brskalniku"}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <Stat label="Vrednost danes" value={money(totals.value, "EUR")} />
        <Stat label="Nakupna cena" value={money(totals.cost, "EUR")} />
        <Stat
          label="Razlika"
          value={`${money(totals.diff, "EUR")}`}
          sub={totals.cost > 0 ? pct(diffPct) : undefined}
          tone={totals.diff >= 0 ? "good" : "bad"}
        />
      </div>

      <form onSubmit={submit} className="mt-5 grid gap-2 sm:grid-cols-[1fr_80px_120px_auto]">
        <select
          value={preset}
          onChange={(e) => setPreset(Number(e.target.value))}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
        >
          {PRESETS.map((x, i) => (
            <option key={x.label} value={i}>
              {x.label}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          aria-label="Količina"
          className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
        />
        <input
          inputMode="decimal"
          placeholder="Plačano €"
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          aria-label="Skupna nakupna cena v EUR"
          className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          required
        />
        <button className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-white hover:bg-amber-600">
          Dodaj
        </button>
      </form>

      {holdings.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-stone-200 p-6 text-center text-sm text-stone-400">
          Portfelj je prazen. Dodajte prvi kovanec ali palico.
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-stone-100">
          {holdings.map((h) => {
            const value = h.grams * h.quantity * perGramEur(h.metal);
            const d = value - h.purchaseTotalEur;
            return (
              <li key={h.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-medium text-stone-900">
                    {h.quantity} × {h.label}
                  </div>
                  <div className="text-xs text-stone-500">
                    Plačano {money(h.purchaseTotalEur, "EUR")}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-medium">{money(value, "EUR")}</div>
                    <div className={`text-xs ${d >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {d >= 0 ? "+" : ""}
                      {money(d, "EUR")}
                    </div>
                  </div>
                  <button
                    onClick={() => onRemove(h.id)}
                    className="rounded-md px-2 py-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                    aria-label="Odstrani"
                  >
                    ✕
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "good" | "bad";
}) {
  const color = tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-rose-600" : "text-stone-900";
  return (
    <div className="rounded-xl bg-stone-50 px-3 py-3">
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`mt-1 font-semibold ${color}`}>{value}</div>
      {sub && <div className={`text-xs ${color}`}>{sub}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- */

function AuthBox({ session }: { session: Session | null }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");

  if (!supabase) return null; // guest mode only

  if (session) {
    return (
      <button
        onClick={() => supabase!.auth.signOut()}
        className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-sm text-stone-600 hover:text-stone-900"
        title={session.user.email ?? ""}
      >
        Odjava
      </button>
    );
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase!.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    setMsg(error ? "Napaka, poskusite znova." : "Preverite e-pošto za povezavo za prijavo.");
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="rounded-full bg-stone-900 px-3 py-1.5 text-sm text-white hover:bg-stone-700"
      >
        Prijava
      </button>
      {open && (
        <form
          onSubmit={send}
          className="absolute right-0 z-10 mt-2 w-72 rounded-xl border border-stone-200 bg-white p-4 shadow-lg"
        >
          <p className="text-sm text-stone-600">
            Prijavite se z e-pošto in portfelj bo shranjen v oblaku.
          </p>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vas@email.si"
            className="mt-3 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <button className="mt-2 w-full rounded-lg bg-amber-500 py-2 text-sm font-medium text-white hover:bg-amber-600">
            Pošlji povezavo
          </button>
          {msg && <p className="mt-2 text-xs text-stone-500">{msg}</p>}
        </form>
      )}
    </div>
  );
}
