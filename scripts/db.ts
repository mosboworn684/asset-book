// npm run db:setup             = สร้าง/อัปเกรดตาราง (รันเองตอน deploy บน Vercel)
// npm run db:seed -- <ชื่อผู้ใช้> = ใส่ข้อมูลจาก db/seed.private.json ให้บัญชีที่สมัครแล้ว
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import type { Portfolio } from "../lib/types.ts";

class Stop extends Error {}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("ไม่พบ DATABASE_URL จึงยังไม่ได้สร้างตาราง");
  process.exit(process.env.VERCEL ? 0 : 1); // บน Vercel ให้ build ต่อเป็นโหมดตัวอย่าง
}
const seeding = process.argv.includes("--seed");
const username = process.argv[process.argv.indexOf("--seed") + 1]?.toLowerCase();
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });

async function seedFor(tx: postgres.TransactionSql, userId: number): Promise<string> {
  const claimed = await tx`update assets set user_id = ${userId} where user_id is null`;
  await tx`update fx_rates set user_id = ${userId} where user_id is null`;
  await tx`alter table assets alter column user_id set not null`;
  await tx`alter table fx_rates alter column user_id set not null`;
  if (claimed.count) return `ย้ายข้อมูลเดิม ${claimed.count} สินทรัพย์มาไว้ในบัญชี ${username}`;

  const [{ n }] = await tx`select count(*)::int as n from assets where user_id = ${userId}`;
  if (n > 0) return `บัญชี ${username} มีข้อมูลอยู่แล้ว ไม่ใส่ซ้ำ`;

  const file = await readFile(new URL("../db/seed.private.json", import.meta.url), "utf8").catch(() => {
    throw new Stop("ไม่พบ db/seed.private.json");
  });
  const data: Portfolio = JSON.parse(file);
  const at = data.pricedAt!;
  const on = at.slice(0, 10);
  const ids = new Map<number, number>();
  for (const a of data.assets) {
    const [{ id }] = await tx`
      insert into assets (user_id, symbol, name, type, currency, quote_symbol, note)
      values (${userId}, ${a.symbol}, ${a.name}, ${a.type}, ${a.currency}, ${a.quoteSymbol}, ${a.note}) returning id`;
    ids.set(a.id, id);
    if (a.price !== null)
      await tx`insert into prices (asset_id, price_on, price, source, updated_at) values (${id}, ${on}, ${a.price}, 'auto', ${at})`;
  }
  await tx`insert into fx_rates (user_id, rate_on, usd_thb, source, updated_at) values (${userId}, ${on}, ${data.fx}, 'auto', ${at})
    on conflict (user_id, rate_on) do nothing`;
  for (const p of [...data.purchases].reverse())
    await tx`
      insert into purchases (asset_id, bought_on, paid_thb, units, price, fx_rate, note)
      values (${ids.get(p.assetId)!}, ${p.date}, ${p.paid}, ${p.units}, ${p.price}, ${p.fx}, ${p.note})`;
  return `ใส่ข้อมูลให้ ${username} แล้ว: ${data.assets.length} สินทรัพย์ ${data.purchases.length} รายการซื้อ`;
}

try {
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(72190417)`; // กัน deploy สองอันรันพร้อมกัน
    await tx.unsafe(schema);
  });
  console.log("ตารางพร้อมใช้งาน");
  if (seeding) {
    if (!username) throw new Stop("ระบุชื่อผู้ใช้ด้วย เช่น npm run db:seed -- somchai");
    const [user] = await sql`select id from users where username = ${username}`;
    if (!user) throw new Stop(`ไม่พบผู้ใช้ ${username} สมัครบนเว็บก่อน แล้วค่อยรันคำสั่งนี้`);
    console.log(await sql.begin((tx) => seedFor(tx, user.id)));
  }
} catch (e) {
  if (!(e instanceof Stop)) throw e;
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
