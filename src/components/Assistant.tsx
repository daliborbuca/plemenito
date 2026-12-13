"use client";

import { useState } from "react";
import { Button, Card, CardTitle, inputClass } from "./ui";

const SUGGESTIONS = [
  "Zakaj je premija pri majhnih kovancih višja?",
  "Kaj pomeni razmerje zlato/srebro?",
  "Zakaj je srebro dražje od spot cene bolj kot zlato?",
];

export default function Assistant({ portfolio }: { portfolio: { valueEur: number; costEur: number; goldSharePct: number } | null }) {
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function ask(question: string) {
    if (question.trim().length < 3) return;
    setBusy(true);
    setError(null);
    setAnswer(null);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, portfolio }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Napaka.");
      setAnswer(data.answer);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="fade-up">
      <CardTitle hint="Izobraževalno, ne finančni nasvet">Vprašaj asistenta</CardTitle>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="flex gap-2"
      >
        <label htmlFor="as-q" className="sr-only">Vprašanje</label>
        <input id="as-q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={400} placeholder="Vprašajte o zlatu, srebru ali svojem portfelju" className={inputClass} />
        <Button type="submit" disabled={busy || q.trim().length < 3}>{busy ? "…" : "Vprašaj"}</Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => {
              setQ(s);
              ask(s);
            }}
            className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-gold hover:text-ink"
          >
            {s}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-4">
        {busy && <p className="text-sm text-muted">Razmišljam …</p>}
        {error && <p className="text-sm text-down">{error}</p>}
        {answer && <p className="fade-up whitespace-pre-line rounded-xl bg-surface-2 p-4 text-sm leading-relaxed text-ink">{answer}</p>}
      </div>
    </Card>
  );
}
