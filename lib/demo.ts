import type { Actions, Portfolio, Result } from "./types.ts";
import { parseAsset, parsePrices, parsePurchase, UserError } from "./validate.ts";

/** Actions ชุดจำลอง: เก็บในหน่วยความจำของแท็บ ใช้เมื่อยังไม่ได้ต่อฐานข้อมูล */
export function demoActions(get: () => Portfolio): Actions {
  const run = async (f: (s: Portfolio) => Portfolio, message?: string): Promise<Result> => {
    try {
      return { ok: true, data: f(get()), message };
    } catch (e) {
      if (e instanceof UserError) return { ok: false, error: e.message };
      throw e;
    }
  };
  const nextId = (xs: { id: number }[]) => Math.max(0, ...xs.map((x) => x.id)) + 1;
  return {
    savePurchase: (input) =>
      run((s) => {
        const v = parsePurchase(input);
        const row = { ...v, id: v.id ?? nextId(s.purchases) };
        return { ...s, purchases: [...s.purchases.filter((p) => p.id !== row.id), row] };
      }),
    deletePurchase: (id) => run((s) => ({ ...s, purchases: s.purchases.filter((p) => p.id !== id) })),
    saveAsset: (input) =>
      run((s) => {
        const v = parseAsset(input);
        const old = s.assets.find((a) => a.id === v.id);
        if (s.assets.some((a) => a.symbol === v.symbol && a.id !== v.id)) throw new UserError(`มี ${v.symbol} อยู่แล้ว`);
        if (old && old.currency !== v.currency && s.purchases.some((p) => p.assetId === old.id))
          throw new UserError("เปลี่ยนสกุลเงินไม่ได้ เพราะมีรายการซื้อแล้ว");
        if (!old) return { ...s, assets: [...s.assets, { ...v, id: nextId(s.assets), price: null }] };
        return { ...s, assets: s.assets.map((a) => (a.id === old.id ? { ...a, ...v, id: old.id } : a)) };
      }),
    deleteAsset: (id) =>
      run((s) => {
        if (s.purchases.some((p) => p.assetId === id)) throw new UserError("ลบไม่ได้ เพราะยังมีรายการซื้ออยู่");
        return { ...s, assets: s.assets.filter((a) => a.id !== id) };
      }),
    savePrices: (input) =>
      run((s) => {
        const v = parsePrices(input);
        return {
          ...s,
          fx: v.fx,
          pricedAt: new Date().toISOString(),
          assets: s.assets.map((a) => ({ ...a, price: v.prices[a.id] ?? a.price })),
        };
      }, "บันทึกราคาแล้ว"),
    refreshPrices: async () => ({ ok: false, error: "โหมดตัวอย่างดึงราคาจริงไม่ได้ ใช้ได้เมื่อต่อฐานข้อมูลแล้ว" }),
  };
}
