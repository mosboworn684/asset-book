// npm run db:setup = สร้างตาราง, npm run db:seed = สร้างตาราง + ใส่ข้อมูลจาก db/seed.private.json
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import type { Portfolio } from "../lib/types.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("ไม่พบ DATABASE_URL ใส่ใน .env.local ก่อน");
  process.exit(1);
}
// ไฟล์นี้เป็นข้อมูลส่วนตัว git ไม่เก็บ
let seed: Portfolio | null = null;
if (process.argv.includes("--seed")) {
  try {
    seed = JSON.parse(await readFile(new URL("../db/seed.private.json", import.meta.url), "utf8"));
  } catch (e) {
    console.error(`อ่าน db/seed.private.json ไม่ได้ ถ้าอยากเริ่มจากฐานข้อมูลว่าง ใช้ npm run db:setup (${(e as Error).message})`);
    process.exit(1);
  }
}
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
try {
  await sql.unsafe(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("สร้างตารางเรียบร้อย");
  if (seed) {
    const data = seed;
    const [{ n }] = await sql`select count(*)::int as n from assets`;
    if (n > 0) {
      console.log("มีข้อมูลอยู่แล้ว ไม่ใส่ข้อมูลตั้งต้นซ้ำ");
    } else {
      await sql.begin(async (tx) => {
        const at = data.pricedAt!;
        const on = at.slice(0, 10);
        const ids = new Map<number, number>();
        for (const a of data.assets) {
          const [{ id }] = await tx`
            insert into assets (symbol, name, type, currency, quote_symbol, note)
            values (${a.symbol}, ${a.name}, ${a.type}, ${a.currency}, ${a.quoteSymbol}, ${a.note}) returning id`;
          ids.set(a.id, id);
          await tx`insert into prices (asset_id, price_on, price, source, updated_at) values (${id}, ${on}, ${a.price}, 'auto', ${at})`;
        }
        await tx`insert into fx_rates (rate_on, usd_thb, source, updated_at) values (${on}, ${data.fx}, 'auto', ${at})`;
        for (const p of [...data.purchases].reverse())
          await tx`
            insert into purchases (asset_id, bought_on, paid_thb, units, price, fx_rate, note)
            values (${ids.get(p.assetId)!}, ${p.date}, ${p.paid}, ${p.units}, ${p.price}, ${p.fx}, ${p.note})`;
      });
      console.log(`ใส่ข้อมูลตั้งต้น ${data.assets.length} สินทรัพย์ ${data.purchases.length} รายการซื้อ`);
    }
  }
} finally {
  await sql.end();
}
