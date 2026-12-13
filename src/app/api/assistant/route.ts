import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { assistantEnabled } from "@/lib/assistant";
import { getPrices } from "@/lib/prices";

export const dynamic = "force-dynamic";

/**
 * "Vprašaj asistenta": short, neutral, educational answers about the precious-metals market.
 * Uses Vercel AI Gateway (OpenAI-compatible endpoint). Enabled only when AI_ASSISTANT_ENABLED=1
 * and a gateway credential exists (AI_GATEWAY_API_KEY, or VERCEL_OIDC_TOKEN on Vercel).
 */

const Body = z.object({
  question: z.string().trim().min(3).max(400),
  portfolio: z
    .object({ valueEur: z.number(), costEur: z.number(), goldSharePct: z.number() })
    .nullable()
    .optional(),
});

// Best-effort in-memory rate limit: 8 questions per 10 minutes per IP (per function instance).
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60e3);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 8;
}

export async function GET() {
  return NextResponse.json({ enabled: assistantEnabled() });
}

export async function POST(req: NextRequest) {
  if (!assistantEnabled()) return NextResponse.json({ error: "Asistent ni vklopljen." }, { status: 404 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(ip)) return NextResponse.json({ error: "Preveč vprašanj. Poskusite čez nekaj minut." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Vprašanje je prekratko ali predolgo." }, { status: 400 });

  const prices = await getPrices();
  const eur = (usd: number) => Math.round(usd * prices.usdToEur);
  const context = [
    `Zlato: ${eur(prices.usdPerOz.XAU)} EUR/oz, srebro: ${eur(prices.usdPerOz.XAG)} EUR/oz.`,
    `Razmerje zlato/srebro: ${(prices.usdPerOz.XAU / prices.usdPerOz.XAG).toFixed(1)}.`,
    parsed.data.portfolio
      ? `Portfelj uporabnika: vrednost ${Math.round(parsed.data.portfolio.valueEur)} EUR, nakupna cena ${Math.round(
          parsed.data.portfolio.costEur,
        )} EUR, delež zlata ${Math.round(parsed.data.portfolio.goldSharePct)} %.`
      : "Uporabnik nima vnesenega portfelja.",
  ].join(" ");

  const token = process.env.AI_GATEWAY_API_KEY ?? process.env.VERCEL_OIDC_TOKEN!;
  const res = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      model: process.env.AI_MODEL ?? "anthropic/claude-haiku-4.5",
      max_tokens: 350,
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content:
            "Si izobraževalni pomočnik za naložbene plemenite kovine v Sloveniji. Odgovarjaš v slovenščini, " +
            "kratko (največ 5 stavkov), nevtralno in brez napovedi cen. Ne priporočaš konkretnih nakupov. " +
            "Razložiš pojme, tveganja in stroške (premija, DDV na srebro, razlika med nakupno in odkupno ceno). " +
            "Vedno končaj s stavkom: To ni finančni nasvet.\n\nTrenutni podatki: " +
            context,
        },
        { role: "user", content: parsed.data.question },
      ],
    }),
  });

  if (!res.ok) {
    console.error("assistant upstream", res.status, await res.text().catch(() => ""));
    return NextResponse.json({ error: "Asistent trenutno ni dosegljiv." }, { status: 502 });
  }
  const data = await res.json();
  const answer: string = data?.choices?.[0]?.message?.content ?? "";
  return NextResponse.json({ answer: answer.trim() });
}
