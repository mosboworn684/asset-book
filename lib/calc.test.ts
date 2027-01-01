import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { summarize, unitsFrom } from "./calc.ts";
import { gain, percent } from "./format.ts";
import { fetchQuotes } from "./quotes.ts";
import { checkPassword, hashPassword } from "./password.ts";
import { seed } from "./seed.ts";
import { parseSignup } from "./validate.ts";

const near = (a: number | null, b: number, d = 0.02) => assert.ok(a !== null && Math.abs(a - b) <= d, `${a} ≠ ${b}`);

test("ยอดรวม กำไร และต้นทุนเฉลี่ย", () => {
  const asset = { ...seed.assets[0], price: 120 };
  const lot = { assetId: asset.id, note: "" };
  const s = summarize({
    assets: [asset, seed.assets[2]],
    fx: 35,
    pricedAt: null,
    purchases: [
      { ...lot, id: 1, date: "2026-01-01", paid: 3000, units: 1, price: 100, fx: 30 },
      { ...lot, id: 2, date: "2026-02-01", paid: 7040, units: 2, price: 110, fx: 32 },
    ],
  });
  const [h, empty] = s.holdings;
  assert.deepEqual(s.lots.map((l) => l.id), [2, 1]);
  near(s.invested, 10040); near(s.value, 12600); near(s.pl, 2560);
  assert.equal(percent(s.pct), "+25.50%");
  near(h.avgCost, 3346.67); near(h.avgPrice, 106.67);
  near(h.fxEffect, 1320); // 1×120×5 + 2×120×3
  assert.equal(h.share, 1);
  assert.equal(empty.pct, null);
});

test("asset ที่ไม่มีราคาไม่ถูกนับเป็นขาดทุน", () => {
  const s = summarize({ ...seed, assets: seed.assets.map((a) => (a.symbol === "QQQ" ? { ...a, price: null } : a)) });
  assert.deepEqual(s.unpriced.map((a) => a.symbol), ["QQQ"]);
  near(s.invested, 17000); // 15,000 VOO + 2,000 BTC
});

test("คำนวณหน่วยและรูปแบบตัวเลข", () => {
  near(unitsFrom(2000, 560.25, 33.74), 0.105804, 1e-6);
  assert.equal(unitsFrom(2000, 0, 33), 0);
  assert.equal(gain(-14.6), "−14.60");
  assert.equal(gain(0.001), "0.00");
});

test("ดึงราคา: สำรอง CoinGecko, บอกตัวที่พลาด", async () => {
  const f = mock.method(globalThis, "fetch", async (u: string) => {
    if (u.includes("coingecko")) return Response.json({ bitcoin: { usd: 80000 } });
    if (u.includes("THB%3DX")) return Response.json({ chart: { result: [{ meta: { currency: "THB", regularMarketPrice: 33 } }] } });
    if (u.includes("/VOO?")) return Response.json({ chart: { result: [{ meta: { currency: "USD", regularMarketPrice: 700 } }] } });
    return new Response("", { status: 429 });
  });
  const q = await fetchQuotes(seed.assets);
  assert.deepEqual(q, { fx: 33, prices: { 1: 700, 4: 80000 }, failed: ["QQQ", "QQQM"] });
  f.mock.restore();
});

test("รหัสผ่านและการสมัคร", async () => {
  const h = await hashPassword("correct horse");
  assert.ok(await checkPassword("correct horse", h));
  assert.ok(!(await checkPassword("wrong", h)));
  assert.ok(!(await checkPassword("", null)));
  const ok = { username: " Som.Chai ", password: "12345678", confirm: "12345678" };
  assert.equal(parseSignup(ok).username, "som.chai");
  for (const bad of [{ username: "ab" }, { username: "a b c" }, { password: "1234567" }, { confirm: "x" }])
    assert.throws(() => parseSignup({ ...ok, ...bad }));
});
