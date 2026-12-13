import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { findProduct } from "@/lib/metals";
import { userClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * Holdings API. The browser sends the user's Supabase access token; we act as that user,
 * so Postgres row-level security guarantees nobody can read or change someone else's rows.
 * All input is validated here with zod, never trusted from the client.
 */

const NewHolding = z.object({
  productId: z.string().refine((id) => !!findProduct(id), "unknown product"),
  quantity: z.number().int().min(1).max(100_000),
  purchaseTotalEur: z.number().min(0).max(100_000_000),
  purchasedOn: z.iso.date().nullable().optional(),
});

const UpdateHolding = z.object({
  id: z.uuid(),
  quantity: z.number().int().min(1).max(100_000).optional(),
  purchaseTotalEur: z.number().min(0).max(100_000_000).optional(),
  purchasedOn: z.iso.date().nullable().optional(),
});

const Many = z.object({ items: z.array(NewHolding).min(1).max(200) });

function auth(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return null;
  return userClient(token);
}

async function userId(db: NonNullable<ReturnType<typeof userClient>>) {
  const { data } = await db.auth.getUser();
  return data.user?.id ?? null;
}

const unauthorized = () => NextResponse.json({ error: "Prijava je potrebna." }, { status: 401 });
const bad = (issues: unknown) => NextResponse.json({ error: "Neveljavni podatki.", issues }, { status: 400 });

type Row = {
  id: string;
  metal: string;
  label: string;
  grams: number;
  quantity: number;
  purchase_total_eur: number;
  purchased_on: string | null;
  product_id: string | null;
};

const toClient = (r: Row) => ({
  id: r.id,
  productId: r.product_id,
  metal: r.metal,
  label: r.label,
  grams: Number(r.grams),
  quantity: r.quantity,
  purchaseTotalEur: Number(r.purchase_total_eur),
  purchasedOn: r.purchased_on,
});

const COLUMNS = "id, metal, label, grams, quantity, purchase_total_eur, purchased_on, product_id";

export async function GET(req: NextRequest) {
  const db = auth(req);
  if (!db) return unauthorized();
  const { data, error } = await db.from("holdings").select(COLUMNS).order("created_at");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: (data as Row[]).map(toClient) });
}

/** Create one holding, or many at once ({ items: [...] }) when moving a guest portfolio to the cloud. */
export async function POST(req: NextRequest) {
  const db = auth(req);
  if (!db) return unauthorized();
  const uid = await userId(db);
  if (!uid) return unauthorized();

  const body = await req.json().catch(() => null);
  const many = Many.safeParse(body);
  const one = NewHolding.safeParse(body);
  const items = many.success ? many.data.items : one.success ? [one.data] : null;
  if (!items) return bad((one.error ?? many.error)?.issues);

  const rows = items.map((h) => {
    const p = findProduct(h.productId)!;
    return {
      user_id: uid,
      product_id: p.id,
      metal: p.metal,
      label: p.label,
      grams: p.grams,
      quantity: h.quantity,
      purchase_total_eur: h.purchaseTotalEur,
      purchased_on: h.purchasedOn ?? null,
    };
  });
  const { data, error } = await db.from("holdings").insert(rows).select(COLUMNS);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: (data as Row[]).map(toClient) }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const db = auth(req);
  if (!db) return unauthorized();
  const parsed = UpdateHolding.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues);
  const { id, quantity, purchaseTotalEur, purchasedOn } = parsed.data;
  const patch: Record<string, unknown> = {};
  if (quantity !== undefined) patch.quantity = quantity;
  if (purchaseTotalEur !== undefined) patch.purchase_total_eur = purchaseTotalEur;
  if (purchasedOn !== undefined) patch.purchased_on = purchasedOn;
  const { data, error } = await db.from("holdings").update(patch).eq("id", id).select(COLUMNS).single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ item: toClient(data as Row) });
}

export async function DELETE(req: NextRequest) {
  const db = auth(req);
  if (!db) return unauthorized();
  const id = z.uuid().safeParse(req.nextUrl.searchParams.get("id"));
  if (!id.success) return bad(id.error.issues);
  const { error } = await db.from("holdings").delete().eq("id", id.data);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return new NextResponse(null, { status: 204 });
}
