import Dashboard from "@/components/Dashboard";
import { getPrices } from "@/lib/prices";

export const revalidate = 300;

export default async function Home() {
  const prices = await getPrices();
  return (
    <main className="min-h-screen bg-gradient-to-b from-amber-50/60 via-stone-50 to-stone-100">
      <Dashboard initialPrices={prices} />
    </main>
  );
}
