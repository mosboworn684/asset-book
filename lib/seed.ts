import type { Portfolio } from "./types.ts";

// ข้อมูลสมมติสำหรับโหมดตัวอย่างและเทสต์ (ข้อมูลจริงอยู่ใน db/seed.private.json ซึ่ง git ไม่เก็บ)
// [วันที่, assetId, จ่าย (บาท), ราคาซื้อ (USD), บาท/ดอลลาร์]
const rows: [string, number, number, number, number][] = [
  ["2026-10-15", 1, 3000, 600, 33],
  ["2026-09-15", 2, 2000, 500, 32],
  ["2026-08-15", 1, 3000, 580, 32.5],
  ["2026-07-15", 4, 1000, 80000, 33],
  ["2026-06-15", 2, 2000, 520, 32],
  ["2026-05-15", 1, 3000, 550, 33],
  ["2026-04-15", 4, 1000, 60000, 32],
  ["2026-03-15", 1, 3000, 500, 31.5],
  ["2026-02-15", 2, 2000, 450, 32],
  ["2026-01-15", 1, 3000, 520, 32],
];

const usd = { currency: "USD", note: "" } as const;

export const seed: Portfolio = {
  assets: [
    { id: 1, symbol: "VOO", name: "Vanguard S&P 500", type: "etf", quoteSymbol: "VOO", price: 610, ...usd },
    { id: 2, symbol: "QQQ", name: "Invesco Nasdaq-100", type: "etf", quoteSymbol: "QQQ", price: 510, ...usd },
    { id: 3, symbol: "QQQM", name: "Invesco Nasdaq-100 (M)", type: "etf", quoteSymbol: "QQQM", price: 210, ...usd },
    { id: 4, symbol: "BTC", name: "Bitcoin", type: "crypto", quoteSymbol: "BTC-USD", price: 70000, ...usd },
  ],
  fx: 33,
  pricedAt: "2026-11-01T12:00:00+07:00",
  purchases: rows.map(([date, assetId, paid, price, fx], i) => ({
    id: rows.length - i,
    assetId,
    date,
    paid,
    units: Number((paid / (price * fx)).toFixed(7)),
    price,
    fx,
    note: "",
  })),
};
