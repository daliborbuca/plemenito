"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatMoney, formatPercent, type Currency } from "@/lib/format";
import type { Metal } from "@/lib/metals";
import { Card, CardTitle, Segmented, Skeleton } from "./ui";

export type Point = { t: string; xau: number; xag: number; usdEur: number };
type Range = "24h" | "7d" | "30d";

const W = 720;
const H = 240;
const PAD = { l: 8, r: 8, t: 16, b: 24 };

function fmtTime(iso: string, range: Range) {
  const d = new Date(iso);
  return range === "24h"
    ? d.toLocaleTimeString("sl-SI", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("sl-SI", { day: "numeric", month: "numeric" });
}

/** Hand-rolled SVG line chart: no chart library, fully responsive, keyboard and pointer friendly. */
export default function PriceChart({
  initial,
  currency,
  livePrice,
}: {
  initial: { range: Range; points: Point[] };
  currency: Currency;
  livePrice: Record<Metal, number>; // in selected currency
}) {
  const [range, setRange] = useState<Range>(initial.range);
  const [metal, setMetal] = useState<Metal>("XAU");
  const [points, setPoints] = useState<Point[]>(initial.points);
  const [loading, setLoading] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/history?range=${range}`)
      .then((r) => r.json())
      .then((d) => !cancelled && setPoints(d.points ?? []))
      .catch(() => !cancelled && setPoints([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [range]);

  const series = useMemo(
    () =>
      points.map((p) => ({
        t: p.t,
        v: (metal === "XAU" ? p.xau : p.xag) * (currency === "EUR" ? p.usdEur : 1),
      })),
    [points, metal, currency],
  );

  const enough = series.length >= 2;
  const values = series.map((s) => s.v);
  const min = enough ? Math.min(...values) : 0;
  const max = enough ? Math.max(...values) : 1;
  const span = max - min || max * 0.01 || 1;
  const x = (i: number) => PAD.l + (i / Math.max(1, series.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - min) / span) * (H - PAD.t - PAD.b);

  const path = series.map((s, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(s.v).toFixed(1)}`).join(" ");
  const area = enough ? `${path} L${x(series.length - 1)},${H - PAD.b} L${x(0)},${H - PAD.b} Z` : "";

  const firstV = series[0]?.v;
  const lastV = series[series.length - 1]?.v ?? livePrice[metal];
  const periodChange = enough && firstV ? ((lastV - firstV) / firstV) * 100 : null;
  const color = metal === "XAU" ? "var(--gold)" : "var(--silver)";
  const active = hover != null ? series[hover] : null;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!enough || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const rel = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((rel - PAD.l) / (W - PAD.l - PAD.r)) * (series.length - 1));
    setHover(Math.max(0, Math.min(series.length - 1, i)));
  }

  function onKey(e: React.KeyboardEvent) {
    if (!enough) return;
    if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? series.length - 1) - 1));
    if (e.key === "ArrowRight") setHover((h) => Math.min(series.length - 1, (h ?? 0) + 1));
  }

  return (
    <Card className="fade-up">
      <CardTitle
        hint={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              size="sm"
              label="Kovina"
              value={metal}
              onChange={setMetal}
              options={[
                { value: "XAU", label: "Zlato" },
                { value: "XAG", label: "Srebro" },
              ]}
            />
            <Segmented
              size="sm"
              label="Obdobje"
              value={range}
              onChange={setRange}
              options={[
                { value: "24h", label: "24 ur" },
                { value: "7d", label: "7 dni" },
                { value: "30d", label: "30 dni" },
              ]}
            />
          </div>
        }
      >
        Gibanje cene
      </CardTitle>

      <div className="mb-3 flex items-baseline gap-3">
        <div className="num text-2xl font-semibold text-ink">
          {formatMoney(active ? active.v : lastV, currency)}
        </div>
        <div className="text-xs text-muted">
          {active ? fmtTime(active.t, range) : periodChange != null ? (
            <span className={periodChange >= 0 ? "text-up" : "text-down"}>
              {formatPercent(periodChange, 2)} v izbranem obdobju
            </span>
          ) : null}
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-[240px] w-full" />
      ) : !enough ? (
        <div className="flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface-2/50 px-6 text-center">
          <div className="mb-2 text-2xl" aria-hidden>
            ⏳
          </div>
          <p className="text-sm font-medium text-ink">Zgodovina cen se zbira</p>
          <p className="mt-1 max-w-sm text-xs text-muted">
            Cene shranjujemo vsakih 15 minut. Graf se izriše, ko bo na voljo dovolj meritev za izbrano
            obdobje.
          </p>
        </div>
      ) : (
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-[240px] w-full touch-none select-none"
          role="img"
          aria-label={`Graf cene ${metal === "XAU" ? "zlata" : "srebra"}, ${range}`}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line
              key={f}
              x1={PAD.l}
              x2={W - PAD.r}
              y1={PAD.t + f * (H - PAD.t - PAD.b)}
              y2={PAD.t + f * (H - PAD.t - PAD.b)}
              stroke="var(--border)"
              strokeDasharray="3 5"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={area} fill="url(#fill)" />
          <path d={path} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          {active && hover != null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="var(--muted)" strokeOpacity="0.5" vectorEffect="non-scaling-stroke" />
              <circle cx={x(hover)} cy={y(active.v)} r="4" fill={color} stroke="var(--surface)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </g>
          )}
          <text x={PAD.l} y={H - 6} fontSize="11" fill="var(--muted)">
            {fmtTime(series[0].t, range)}
          </text>
          <text x={W - PAD.r} y={H - 6} fontSize="11" fill="var(--muted)" textAnchor="end">
            {fmtTime(series[series.length - 1].t, range)}
          </text>
        </svg>
      )}
      <p className="mt-2 text-xs text-muted">
        Min {enough ? formatMoney(min, currency) : "–"} · Maks {enough ? formatMoney(max, currency) : "–"} · {series.length} meritev
      </p>
    </Card>
  );
}
