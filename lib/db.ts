import "server-only";
import postgres from "postgres";
import { today } from "./format.ts";
import { fetchQuotes } from "./quotes.ts";
import type { AssetInput, Portfolio, PricesInput, PurchaseInput } from "./types.ts";
import { UserError } from "./validate.ts";

export const hasDb = () => Boolean(process.env.DATABASE_URL);

const g = globalThis as unknown as { _sql?: postgres.Sql };
// prepare: false เพื่อให้ใช้กับ pooled connection ของ Neon/Supabase ได้
export const db = () => (g._sql ??= postgres(process.env.DATABASE_URL!, { max: 3, idle_timeout: 20, prepare: false }));

/** ทุกฟังก์ชันรับ userId และแตะได้เฉพาะข้อมูลของคนนั้น */
export async function loadPortfolio(userId: number): Promise<Portfolio> {
  const sql = db();
  const [assets, purchases, [fx], [stamp]] = await Promise.all([
    sql`select a.*, p.price from assets a
        left join lateral (select price from prices where asset_id = a.id order by price_on desc limit 1) p on true
        where a.user_id = ${userId} order by a.id`,
    sql`select p.id, p.asset_id, to_char(p.bought_on, 'YYYY-MM-DD') as date, p.paid_thb, p.units, p.price, p.fx_rate, p.note
        from purchases p join assets a on a.id = p.asset_id where a.user_id = ${userId}`,
    sql`select usd_thb from fx_rates where user_id = ${userId} order by rate_on desc limit 1`,
    sql`select greatest(
          (select max(p.updated_at) from prices p join assets a on a.id = p.asset_id where a.user_id = ${userId}),
          (select max(updated_at) from fx_rates where user_id = ${userId})) as at`,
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

const ownPurchase = (userId: number) => db()`asset_id in (select id from assets where user_id = ${userId})`;

export async function savePurchase(userId: number, v: PurchaseInput) {
  const sql = db();
  const [asset] = await sql`select 1 from assets where id = ${v.assetId} and user_id = ${userId}`;
  if (!asset) throw new UserError("ไม่พบ asset นี้ อาจถูกลบไปแล้ว");
  const row = {
    asset_id: v.assetId, bought_on: v.date, paid_thb: v.paid, units: v.units, price: v.price, fx_rate: v.fx, note: v.note,
  };
  if (v.id === undefined) await sql`insert into purchases ${sql(row)}`;
  else {
    const r = await sql`update purchases set ${sql(row)}, updated_at = now() where id = ${v.id} and ${ownPurchase(userId)}`;
    if (!r.count) throw new UserError("ไม่พบรายการนี้ อาจถูกลบไปแล้ว");
  }
}

export const deletePurchase = (userId: number, id: number) =>
  db()`delete from purchases where id = ${id} and ${ownPurchase(userId)}`;

export async function saveAsset(userId: number, v: AssetInput) {
  const sql = db();
  const row = {
    symbol: v.symbol, name: v.name, type: v.type, currency: v.currency, quote_symbol: v.quoteSymbol, note: v.note,
  };
  try {
    if (v.id === undefined) {
      const [{ n }] = await sql`select count(*)::int as n from assets where user_id = ${userId}`;
      if (n >= 100) throw new UserError("เพิ่มได้ไม่เกิน 100 asset ต่อบัญชี");
      await sql`insert into assets ${sql({ ...row, user_id: userId })}`;
      return;
    }
    // ราคาและรายการซื้อเก็บเป็นสกุลของ asset จึงเปลี่ยนสกุลภายหลังไม่ได้
    const r = await sql`
      update assets set ${sql(row)} where id = ${v.id} and user_id = ${userId}
      and (currency = ${v.currency} or not exists (select 1 from purchases where asset_id = ${v.id}))`;
    if (!r.count) throw new UserError("เปลี่ยนสกุลเงินไม่ได้ เพราะมีรายการซื้อแล้ว");
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new UserError(`มี ${v.symbol} อยู่แล้ว`);
    throw e;
  }
}

export async function deleteAsset(userId: number, id: number) {
  try {
    await db()`delete from assets where id = ${id} and user_id = ${userId}`;
  } catch (e) {
    if ((e as { code?: string }).code === "23503") throw new UserError("ลบไม่ได้ เพราะยังมีรายการซื้ออยู่");
    throw e;
  }
}

type Quotes = { fx: number | null; prices: PricesInput["prices"] };

export async function savePrices(userId: number, v: Quotes, source: "auto" | "manual") {
  const on = today();
  await db().begin(async (tx) => {
    if (v.fx !== null)
      await tx`insert into fx_rates (user_id, rate_on, usd_thb, source) values (${userId}, ${on}, ${v.fx}, ${source})
        on conflict (user_id, rate_on) do update set usd_thb = excluded.usd_thb, source = excluded.source, updated_at = now()`;
    for (const [id, price] of Object.entries(v.prices))
      await tx`insert into prices (asset_id, price_on, price, source)
        select id, ${on}, ${price}, ${source} from assets where id = ${Number(id)} and user_id = ${userId}
        on conflict (asset_id, price_on) do update set price = excluded.price, source = excluded.source, updated_at = now()`;
  });
}

const NO_QUOTES = "ดึงราคาไม่ได้ในตอนนี้ ราคาเดิมยังอยู่ ลองใหม่อีกครั้ง";
const gotNothing = (q: Quotes) => q.fx === null && !Object.keys(q.prices).length;

/** คืนรายชื่อตัวที่ดึงไม่ได้ */
export async function refreshPrices(userId: number): Promise<string[]> {
  const q = await fetchQuotes((await loadPortfolio(userId)).assets);
  if (gotNothing(q)) throw new UserError(NO_QUOTES);
  await savePrices(userId, q, "auto");
  return q.failed;
}

/** สำหรับ cron: ดึงครั้งเดียวแล้วแจกให้ทุกบัญชี พร้อมล้างข้อมูลเข้าสู่ระบบที่หมดอายุ */
export async function refreshEveryone(): Promise<string[]> {
  const sql = db();
  await sql`delete from sessions where expires_at < now()`;
  await sql`delete from auth_attempts where at < now() - interval '1 day'`;
  const rows = await sql`select id, user_id, symbol, type, currency, quote_symbol as "quoteSymbol" from assets where user_id is not null`;
  const q = await fetchQuotes(rows as unknown as Parameters<typeof fetchQuotes>[0]);
  if (gotNothing(q)) throw new Error("no quotes");
  for (const userId of new Set(rows.map((r) => r.user_id as number))) {
    const own = rows.filter((r) => r.user_id === userId && q.prices[r.id] !== undefined);
    await savePrices(userId, { fx: q.fx, prices: Object.fromEntries(own.map((r) => [r.id, q.prices[r.id]])) }, "auto");
  }
  return [...new Set(q.failed)];
}
