import Dashboard from "@/components/Dashboard";
import { assistantEnabled } from "@/lib/assistant";
import { getDayAgo, getHistory } from "@/lib/history";
import { getPrices } from "@/lib/prices";

export const revalidate = 300;

export default async function Home() {
  const [prices, dayAgo, points] = await Promise.all([getPrices(), getDayAgo(), getHistory("7d")]);
  return (
    <main>
      <Dashboard
        initialPrices={prices}
        initialDayAgo={dayAgo}
        initialHistory={{ range: "7d", points }}
        assistantEnabled={assistantEnabled()}
      />
    </main>
  );
}
