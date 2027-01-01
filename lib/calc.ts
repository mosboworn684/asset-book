import type { Asset, Portfolio, Purchase } from "./types.ts";

export type Lot = Purchase & { asset: Asset; value: number | null; pl: number | null; pct: number | null };
export type Holding = {
  asset: Asset;
  lots: Lot[]; // ใหม่ไปเก่า
  units: number;
  invested: number;
  value: number | null; // null = ยังไม่มีราคา
  pl: number | null;
  pct: number | null;
  share: number; // สัดส่วนของมูลค่าพอร์ต 0..1
  avgCost: number | null; // บาท/หน่วย
  avgPrice: number | null; // สกุลของ asset/หน่วย
  fxEffect: number | null; // กำไรส่วนที่มาจากค่าเงิน
};
export type Summary = {
  holdings: Holding[]; // เรียงตามมูลค่า มาก→น้อย
  lots: Lot[];
  invested: number;
  value: number;
  pl: number;
  pct: number | null;
  /** asset ที่ถืออยู่แต่ยังไม่มีราคา: ไม่ถูกนับในยอดรวม */
  unpriced: Asset[];
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

export const fxOf = (asset: Pick<Asset, "currency">, usdThb: number) => (asset.currency === "THB" ? 1 : usdThb);
export const unitsFrom = (paid: number, price: number, fx: number) =>
  paid > 0 && price > 0 && fx > 0 ? Number((paid / (price * fx)).toFixed(10)) : 0;

export function summarize(p: Portfolio): Summary {
  const byNewest = [...p.purchases].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const holdings = p.assets.map((asset): Holding => {
    const now = asset.price === null ? null : asset.price * fxOf(asset, p.fx);
    const lots = byNewest
      .filter((x) => x.assetId === asset.id)
      .map((x): Lot => {
        const value = now === null ? null : x.units * now;
        const pl = value === null ? null : value - x.paid;
        return { ...x, asset, value, pl, pct: pl === null ? null : ratio(pl, x.paid) };
      });
    const units = sum(lots.map((l) => l.units));
    const invested = sum(lots.map((l) => l.paid));
    const value = now === null ? null : units * now;
    const pl = value === null ? null : value - invested;
    return {
      asset,
      lots,
      units,
      invested,
      value,
      pl,
      pct: pl === null ? null : ratio(pl, invested),
      share: 0,
      avgCost: ratio(invested, units),
      avgPrice: ratio(sum(lots.map((l) => l.units * l.price)), units),
      fxEffect:
        asset.price === null ? null : sum(lots.map((l) => l.units * asset.price! * (fxOf(asset, p.fx) - l.fx))),
    };
  });
  const counted = holdings.filter((h) => h.value !== null);
  const value = sum(counted.map((h) => h.value!));
  const invested = sum(counted.map((h) => h.invested));
  for (const h of counted) h.share = value > 0 ? h.value! / value : 0;
  holdings.sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.asset.id - b.asset.id);
  const all = new Map(holdings.flatMap((h) => h.lots).map((l) => [l.id, l]));
  return {
    holdings,
    lots: byNewest.flatMap((x) => all.get(x.id) ?? []),
    invested,
    value,
    pl: value - invested,
    pct: ratio(value - invested, invested),
    unpriced: holdings.filter((h) => h.value === null && h.lots.length).map((h) => h.asset),
  };
}
