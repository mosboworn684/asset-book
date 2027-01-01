import type { Asset } from "./types.ts";

const COINGECKO: Record<string, string> = {
  BTC: "bitcoin", ETH: "ethereum", SOL: "solana", BNB: "binancecoin", XRP: "ripple", ADA: "cardano", DOGE: "dogecoin",
};

async function getJson(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} ตอบ ${res.status}`);
  return res.json();
}

async function yahoo(symbol: string, currency: string): Promise<number> {
  const json = await getJson(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`,
  );
  const meta = json?.chart?.result?.[0]?.meta;
  const price = meta?.regularMarketPrice;
  if (typeof price !== "number" || !(price > 0)) throw new Error(`ไม่มีราคา ${symbol}`);
  if (meta.currency !== currency) throw new Error(`${symbol} เป็นสกุล ${meta.currency} ไม่ใช่ ${currency}`);
  return price;
}

type Target = Pick<Asset, "id" | "symbol" | "type" | "currency" | "quoteSymbol">;

async function quote(a: Target): Promise<number> {
  try {
    return await yahoo(a.quoteSymbol!, a.currency);
  } catch (e) {
    const id = a.type === "crypto" ? COINGECKO[a.symbol] : undefined;
    if (!id) throw e;
    const vs = a.currency.toLowerCase();
    const price = (await getJson(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=${vs}`))?.[id]?.[vs];
    if (typeof price !== "number" || !(price > 0)) throw e;
    return price;
  }
}

/** ดึงเท่าที่ได้ ตัวที่พลาดอยู่ใน failed และราคาเดิมจะไม่ถูกทับ */
export async function fetchQuotes(assets: Target[]) {
  const targets = assets.filter((a) => a.quoteSymbol);
  // หลายคนถือตัวเดียวกัน ดึงครั้งเดียวพอ
  const pending = new Map<string, Promise<number>>();
  const once = (a: Target) => {
    const key = [a.quoteSymbol, a.currency, a.type, a.symbol].join("|");
    if (!pending.has(key)) pending.set(key, quote(a));
    return pending.get(key)!;
  };
  const [fx, ...rest] = await Promise.allSettled([yahoo("THB=X", "THB"), ...targets.map(once)]);
  const prices: Record<number, number> = {};
  const failed: string[] = [];
  if (fx.status === "rejected") failed.push("USD/THB");
  rest.forEach((r, i) => {
    if (r.status === "fulfilled") prices[targets[i].id] = r.value;
    else failed.push(targets[i].symbol);
  });
  return { fx: fx.status === "fulfilled" ? fx.value : null, prices, failed };
}
