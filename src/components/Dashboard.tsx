"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { change, metalValue, portfolioSummary, GRAMS_PER_OUNCE, type Metal } from "@/lib/metals";
import { formatMoney, formatNumber, type Currency } from "@/lib/format";
import type { Prices } from "@/lib/prices";
import { supabase } from "@/lib/supabase";
import Assistant from "./Assistant";
import Portfolio from "./Portfolio";
import PremiumCalculator from "./PremiumCalculator";
import PriceChart, { type Point } from "./PriceChart";
import { Button, Card, ChangeBadge, Segmented, inputClass } from "./ui";
import { useHoldings } from "./useHoldings";

type DayAgo = Point | null;

export default function Dashboard({
  initialPrices,
  initialDayAgo,
  initialHistory,
  assistantEnabled,
}: {
  initialPrices: Prices;
  initialDayAgo: DayAgo;
  initialHistory: { range: "24h" | "7d" | "30d"; points: Point[] };
  assistantEnabled: boolean;
}) {
  const [prices, setPrices] = useState(initialPrices);
  const [dayAgo, setDayAgo] = useState<DayAgo>(initialDayAgo);
  const [currency, setCurrency] = useState<Currency>("EUR");
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const holdings = useHoldings(authReady ? session : null);

  // Refresh prices every 5 minutes, and when the tab becomes visible again.
  useEffect(() => {
    async function refresh() {
      try {
        const res = await fetch("/api/prices", { cache: "no-store" });
        if (!res.ok) return;
        const d = await res.json();
        setPrices(d.prices);
        setDayAgo(d.dayAgo);
      } catch {
        /* keep last known prices */
      }
    }
    const id = setInterval(refresh, 5 * 60e3);
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const fx = currency === "EUR" ? prices.usdToEur : 1;
  const perOz: Record<Metal, number> = { XAU: prices.usdPerOz.XAU * fx, XAG: prices.usdPerOz.XAG * fx };
  const eurPerOz: Record<Metal, number> = {
    XAU: prices.usdPerOz.XAU * prices.usdToEur,
    XAG: prices.usdPerOz.XAG * prices.usdToEur,
  };
  const prevPerOz = (m: Metal) =>
    dayAgo ? (m === "XAU" ? dayAgo.xau : dayAgo.xag) * (currency === "EUR" ? dayAgo.usdEur : 1) : null;
  const ratio = prices.usdPerOz.XAU / prices.usdPerOz.XAG;
  const summary = portfolioSummary(holdings.items, eurPerOz);
  const updated = new Date(prices.updatedAt);

  return (
    <div className={`mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10 ${holdings.items.length ? "pb-28 lg:pb-16" : "pb-16"}`}>
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#f5d27a] to-[#a87a1f] text-lg font-bold text-[#2a1d05] shadow-sm" aria-hidden>
            P
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink">Plemenito</h1>
            <p className="text-xs text-muted">Zlato in srebro v živo · kalkulator premije · portfelj</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Segmented label="Valuta" value={currency} onChange={setCurrency} options={[{ value: "EUR", label: "EUR" }, { value: "USD", label: "USD" }]} />
          <ThemeToggle />
          <AuthBox session={session} />
        </div>
      </header>

      {prices.source === "fallback" && (
        <div role="status" className="mb-6 rounded-xl border border-gold/40 bg-gold-soft px-4 py-3 text-sm text-ink">
          Vir cen trenutno ni dosegljiv, prikazane so okvirne vrednosti.
        </div>
      )}

      {/* Spot prices */}
      <section aria-label="Trenutne cene" className="grid gap-4 md:grid-cols-3">
        {(["XAU", "XAG"] as Metal[]).map((m) => {
          const c = change(perOz[m], prevPerOz(m));
          return (
            <Card as="article" key={m} className="fade-up relative overflow-hidden">
              <div className={`absolute inset-x-0 top-0 h-1 ${m === "XAU" ? "bg-gradient-to-r from-[#f5d27a] to-[#a87a1f]" : "bg-gradient-to-r from-[#dfe3e8] to-[#8b919a]"}`} aria-hidden />
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-muted">
                  {m === "XAU" ? "Zlato" : "Srebro"} <span className="text-xs opacity-60">{m}</span>
                </h2>
                <span className="text-[11px] text-muted">1 unča</span>
              </div>
              <p className="num mt-2 text-4xl font-semibold tracking-tight text-ink">{formatMoney(perOz[m], currency)}</p>
              <div className="mt-2 h-6">
                {c ? <ChangeBadge abs={c.abs} pct={c.pct} currency={currency} /> : <span className="text-xs text-muted">Dnevna sprememba bo na voljo po 24 urah meritev.</span>}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-surface-2 px-3 py-2">
                  <dt className="text-[11px] uppercase tracking-wide text-muted">1 gram</dt>
                  <dd className="num font-medium text-ink">{formatMoney(perOz[m] / GRAMS_PER_OUNCE, currency, { decimals: 2 })}</dd>
                </div>
                <div className="rounded-xl bg-surface-2 px-3 py-2">
                  <dt className="text-[11px] uppercase tracking-wide text-muted">1 kilogram</dt>
                  <dd className="num font-medium text-ink">{formatMoney(metalValue(1000, perOz[m]), currency)}</dd>
                </div>
              </dl>
            </Card>
          );
        })}
        <Card as="article" className="fade-up bg-gradient-to-br from-surface to-surface-2">
          <h2 className="text-sm font-medium text-muted">Razmerje zlato / srebro</h2>
          <p className="num mt-2 text-4xl font-semibold tracking-tight text-ink">{formatNumber(ratio, 1)}</p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Za eno unčo zlata dobite {formatNumber(ratio, 0)} unč srebra. Dolgoročno povprečje je okoli 60, zato višje
            razmerje pomeni relativno poceni srebro.
          </p>
          <p className="mt-4 text-[11px] text-muted">
            Posodobljeno {updated.getTime() > 0 ? updated.toLocaleString("sl-SI", { dateStyle: "short", timeStyle: "short" }) : "–"}
          </p>
        </Card>
      </section>

      <div className="mt-6">
        <PriceChart initial={initialHistory} currency={currency} livePrice={perOz} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_3fr]">
        <PremiumCalculator eurPerOz={eurPerOz} />
        <Portfolio
          eurPerOz={eurPerOz}
          holdings={holdings.items}
          loading={holdings.loading}
          signedIn={!!session}
          error={holdings.error}
          onClearError={holdings.clearError}
          onAdd={holdings.add}
          onUpdate={holdings.update}
          onRemove={holdings.remove}
          migrateCount={holdings.localToMigrate.length}
          onMigrate={holdings.migrateLocal}
          onDismissMigrate={holdings.dismissMigration}
        />
      </div>

      {assistantEnabled && (
        <div className="mt-6">
          <Assistant
            portfolio={
              holdings.items.length
                ? { valueEur: summary.value, costEur: summary.cost, goldSharePct: summary.value ? (summary.byMetal.XAU / summary.value) * 100 : 0 }
                : null
            }
          />
        </div>
      )}

      <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-xs text-muted">
        <p>
          Spot cene: gold-api.com · tečaj USD/EUR: ECB prek frankfurter.dev · zgodovina v Supabase. Informativni prikaz, ne finančni nasvet.
        </p>
        <p>
          Izdelal Dalibor Stanojlović ·{" "}
          <a className="underline hover:text-ink" href="https://github.com/daliborbuca/plemenito">koda na GitHubu</a>
        </p>
      </footer>
    </div>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("plemenito.theme", next ? "dark" : "light");
    } catch {}
    setDark(next);
  }
  return (
    <button
      onClick={toggle}
      className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-ink hover:bg-surface-2"
      aria-label={dark ? "Svetla tema" : "Temna tema"}
      title={dark ? "Svetla tema" : "Temna tema"}
    >
      {dark ? (
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      )}
    </button>
  );
}

function AuthBox({ session }: { session: Session | null }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (!supabase) return null;

  if (session) {
    return (
      <Button variant="outline" className="h-9 rounded-full px-3 py-0" onClick={() => supabase!.auth.signOut()} title={session.user.email ?? ""}>
        Odjava
      </Button>
    );
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const { error } = await supabase!.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    setState(error ? "error" : "sent");
  }

  return (
    <div className="relative">
      <Button className="h-9 rounded-full px-4 py-0" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog">
        Prijava
      </Button>
      {open && (
        <>
        <div className="fixed inset-0 z-20 bg-black/40 sm:bg-transparent" onClick={() => setOpen(false)} aria-hidden />
        <form
          onSubmit={send}
          role="dialog"
          aria-label="Prijava z e-pošto"
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className="fade-up fixed inset-x-4 top-36 z-30 rounded-2xl border border-line bg-surface p-5 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-ink">Prijava brez gesla</p>
            <button type="button" onClick={() => setOpen(false)} className="-mr-1 -mt-1 rounded-lg p-1 text-muted hover:text-ink" aria-label="Zapri">
              ✕
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">Pošljemo vam povezavo. Portfelj bo shranjen v oblaku in dostopen na vseh napravah.</p>
          <label htmlFor="auth-email" className="sr-only">E-pošta</label>
          <input id="auth-email" type="email" required autoFocus autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ime@primer.si" className={`${inputClass} mt-3`} />
          <Button type="submit" className="mt-2 w-full" disabled={state === "sending"}>
            {state === "sending" ? "Pošiljam …" : "Pošlji povezavo"}
          </Button>
          {state === "sent" && <p className="mt-2 text-xs text-up">Preverite e-pošto in kliknite povezavo.</p>}
          {state === "error" && <p className="mt-2 text-xs text-down">Pošiljanje ni uspelo. Poskusite znova.</p>}
        </form>
        </>
      )}
    </div>
  );
}
