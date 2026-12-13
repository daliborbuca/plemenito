"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { PRODUCTS, findProduct, type Metal } from "@/lib/metals";

export type Holding = {
  id: string;
  productId: string;
  metal: Metal;
  label: string;
  grams: number;
  quantity: number;
  purchaseTotalEur: number;
  purchasedOn: string | null;
};

export type NewHolding = Pick<Holding, "productId" | "quantity" | "purchaseTotalEur" | "purchasedOn">;

const KEY = "plemenito.holdings.v1";

function readLocal(): Holding[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    // Older versions stored no productId: match it by label.
    return (JSON.parse(raw) as Partial<Holding>[]).map((h) => ({
      id: h.id ?? crypto.randomUUID(),
      productId: h.productId ?? PRODUCTS.find((p) => p.label === h.label)?.id ?? PRODUCTS[0].id,
      metal: h.metal as Metal,
      label: h.label ?? "",
      grams: Number(h.grams),
      quantity: Number(h.quantity),
      purchaseTotalEur: Number(h.purchaseTotalEur),
      purchasedOn: h.purchasedOn ?? null,
    }));
  } catch {
    return [];
  }
}

function writeLocal(items: Holding[]) {
  try {
    if (items.length) localStorage.setItem(KEY, JSON.stringify(items));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: keep working in memory */
  }
}

function fromProduct(h: NewHolding, id: string): Holding {
  const p = findProduct(h.productId)!;
  return { ...h, id, productId: p.id, metal: p.metal, label: p.label, grams: p.grams };
}

/**
 * One interface for the portfolio, two backends:
 * guests keep data in localStorage, signed-in users go through /api/holdings (RLS in Postgres).
 * Mutations are optimistic and roll back if the server refuses.
 */
export function useHoldings(session: Session | null) {
  const [items, setItems] = useState<Holding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [localToMigrate, setLocalToMigrate] = useState<Holding[]>([]);
  const token = session?.access_token;

  const api = useCallback(
    async (method: string, body?: unknown, query = "") => {
      const res = await fetch(`/api/holdings${query}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok && res.status !== 204) {
        const msg = (await res.json().catch(() => null))?.error ?? "Napaka pri shranjevanju.";
        throw new Error(msg);
      }
      return res.status === 204 ? null : res.json();
    },
    [token],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      if (token) {
        try {
          const data = await api("GET");
          if (!cancelled) setItems(data.items);
        } catch (e) {
          if (!cancelled) setError((e as Error).message);
        }
        if (!cancelled) setLocalToMigrate(readLocal());
      } else {
        setItems(readLocal());
        setLocalToMigrate([]);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [token, api]);

  async function add(h: NewHolding) {
    const tempId = `tmp-${crypto.randomUUID()}`;
    const optimistic = fromProduct(h, tempId);
    setItems((prev) => [...prev, optimistic]);
    if (!token) {
      const local = [...readLocal(), { ...optimistic, id: crypto.randomUUID() }];
      writeLocal(local);
      setItems(local);
      return;
    }
    try {
      const data = await api("POST", h);
      setItems((prev) => prev.map((x) => (x.id === tempId ? data.items[0] : x)));
    } catch (e) {
      setItems((prev) => prev.filter((x) => x.id !== tempId));
      setError((e as Error).message);
    }
  }

  async function update(id: string, patch: Partial<Pick<Holding, "quantity" | "purchaseTotalEur" | "purchasedOn">>) {
    const before = items;
    const next = items.map((x) => (x.id === id ? { ...x, ...patch } : x));
    setItems(next);
    if (!token) return writeLocal(next);
    try {
      await api("PATCH", { id, ...patch });
    } catch (e) {
      setItems(before);
      setError((e as Error).message);
    }
  }

  async function remove(id: string) {
    const before = items;
    const next = items.filter((x) => x.id !== id);
    setItems(next);
    if (!token) return writeLocal(next);
    try {
      await api("DELETE", undefined, `?id=${encodeURIComponent(id)}`);
    } catch (e) {
      setItems(before);
      setError((e as Error).message);
    }
  }

  async function migrateLocal() {
    if (!token || !localToMigrate.length) return;
    try {
      const data = await api("POST", {
        items: localToMigrate.map(({ productId, quantity, purchaseTotalEur, purchasedOn }) => ({
          productId,
          quantity,
          purchaseTotalEur,
          purchasedOn,
        })),
      });
      setItems((prev) => [...prev, ...data.items]);
      writeLocal([]);
      setLocalToMigrate([]);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function dismissMigration() {
    setLocalToMigrate([]);
  }

  return { items, loading, error, clearError: () => setError(null), add, update, remove, localToMigrate, migrateLocal, dismissMigration };
}
