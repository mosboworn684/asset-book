import "server-only";
import postgres from "postgres";
import { today } from "./format.ts";
import { fetchQuotes } from "./quotes.ts";
import type { AssetInput, Portfolio, PricesInput, PurchaseInput } from "./types.ts";
import { UserError } from "./validate.ts";

export const hasDb = () => Boolean(process.env.DATABASE_URL);

const g = globalThis as unknown as { _sql?: postgres.Sql };
// prepare: false เพื่อให้ใช้กับ pooled connection ของ Neon/Supabase ได้
const db = () => (g._sql ??= postgres(process.env.DATABASE_URL!, { max: 3, idle_timeout: 20, prepare: false }));

export async function loadPortfolio(): Promise<Portfolio> {
  const sql = db();
  const [assets, purchases, [fx], [stamp]] = await Promise.all([
    sql`select a.*, p.price from assets a
        left join lateral (select price from prices where asset_id = a.id order by price_on desc limit 1) p on true
        order by a.id`,
    sql`select id, asset_id, to_char(bought_on, 'YYYY-MM-DD') as date, paid_thb, units, price, fx_rate, note from purchases`,
    sql`select usd_thb from fx_rates order by rate_on desc limit 1`,
    sql`select greatest((select max(updated_at) from prices), (select max(updated_at) from fx_rates)) as at`,
  ]);
  return {
    assets: assets.map((a) => ({
      id: a.id, symbol: a.symbol, name: a.name, type: a.type, currency: a.currency,
      quoteSymbol: a.quote_symbol, note: a.note, price: a.price === null ? null : Number(a.price),
    })),
    purchases: purchases.map((p) => ({
      id: p.id, assetId: p.asset_id, date: p.date, paid: Number(p.paid_thb), units: Number(p.units),
      price: Number(p.price), fx: Number(p.fx_rate), note: p.note,
    })),
    fx: fx ? Number(fx.usd_thb) : 0,
    pricedAt: stamp.at ? (stamp.at as Date).toISOString() : null,
  };
}

export async function savePurchase(v: PurchaseInput) {
  const sql = db();
  const row = {
    asset_id: v.assetId, bought_on: v.date, paid_thb: v.paid, units: v.units, price: v.price, fx_rate: v.fx, note: v.note,
  };
  if (v.id === undefined) await sql`insert into purchases ${sql(row)}`;
  else {
    const r = await sql`update purchases set ${sql(row)}, updated_at = now() where id = ${v.id}`;
    if (!r.count) throw new UserError("ไม่พบรายการนี้ อาจถูกลบไปแล้ว");
  }
}

export const deletePurchase = (id: number) => db()`delete from purchases where id = ${id}`;

export async function saveAsset(v: AssetInput) {
  const sql = db();
  const row = {
    symbol: v.symbol, name: v.name, type: v.type, currency: v.currency, quote_symbol: v.quoteSymbol, note: v.note,
  };
  try {
    if (v.id === undefined) {
      await sql`insert into assets ${sql(row)}`;
      return;
    }
    // ราคาและรายการซื้อเก็บเป็นสกุลของ asset จึงเปลี่ยนสกุลภายหลังไม่ได้
    const r = await sql`
      update assets set ${sql(row)} where id = ${v.id}
      and (currency = ${v.currency} or not exists (select 1 from purchases where asset_id = ${v.id}))`;
    if (!r.count) throw new UserError("เปลี่ยนสกุลเงินไม่ได้ เพราะมีรายการซื้อแล้ว");
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new UserError(`มี ${v.symbol} อยู่แล้ว`);
    throw e;
  }
}

export async function deleteAsset(id: number) {
  try {
    await db()`delete from assets where id = ${id}`;
  } catch (e) {
    if ((e as { code?: string }).code === "23503") throw new UserError("ลบไม่ได้ เพราะยังมีรายการซื้ออยู่");
    throw e;
  }
}

export async function savePrices(v: { fx: number | null; prices: PricesInput["prices"] }, source: "auto" | "manual") {
  const on = today();
  await db().begin(async (tx) => {
    if (v.fx !== null)
      await tx`insert into fx_rates (rate_on, usd_thb, source) values (${on}, ${v.fx}, ${source})
        on conflict (rate_on) do update set usd_thb = excluded.usd_thb, source = excluded.source, updated_at = now()`;
    for (const [id, price] of Object.entries(v.prices))
      await tx`insert into prices (asset_id, price_on, price, source) values (${Number(id)}, ${on}, ${price}, ${source})
        on conflict (asset_id, price_on) do update set price = excluded.price, source = excluded.source, updated_at = now()`;
  });
}

/** คืนรายชื่อตัวที่ดึงไม่ได้ */
export async function refreshPrices(): Promise<string[]> {
  const q = await fetchQuotes((await loadPortfolio()).assets);
  if (q.fx === null && !Object.keys(q.prices).length) throw new UserError("ดึงราคาไม่ได้ในตอนนี้ ราคาเดิมยังอยู่ ลองใหม่อีกครั้ง");
  await savePrices(q, "auto");
  return q.failed;
}
