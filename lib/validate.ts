import { TYPE_LABEL, type AssetInput, type PricesInput, type PurchaseInput } from "./types.ts";

/** ข้อความที่ให้ผู้ใช้เห็นได้ */
export class UserError extends Error {}
const fail = (m: string): never => {
  throw new UserError(m);
};

function positive(v: unknown, label: string, max = 1e12): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n < max ? n : fail(`${label}ต้องเป็นตัวเลขมากกว่า 0`);
}
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
export function validId(v: unknown): number {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : fail("ไม่พบรายการนี้");
}

export function parsePurchase(x: PurchaseInput): PurchaseInput {
  const date = String(x.date);
  const d = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(+d) || d.toISOString().slice(0, 10) !== date) fail("วันที่ซื้อไม่ถูกต้อง");
  return {
    id: x.id === undefined ? undefined : validId(x.id),
    assetId: validId(x.assetId),
    date,
    paid: positive(x.paid, "เงินที่จ่าย"),
    units: positive(x.units, "จำนวนหน่วย"),
    price: positive(x.price, "ราคาตอนซื้อ"),
    fx: positive(x.fx, "อัตราแลกเปลี่ยน", 1e6),
    note: text(x.note, 200),
  };
}

export function parseAsset(x: AssetInput): AssetInput {
  const symbol = text(x.symbol, 20).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9._-]*$/.test(symbol)) fail("ชื่อย่อใช้ได้เฉพาะ A–Z, 0–9, จุด, ขีด เช่น VOO หรือ PTT.BK");
  const quote = text(x.quoteSymbol, 20).toUpperCase();
  if (quote && !/^[A-Z0-9^][A-Z0-9.=^-]*$/.test(quote)) fail("ชื่อย่อใน Yahoo Finance ไม่ถูกต้อง");
  if (!Object.hasOwn(TYPE_LABEL, x.type)) fail("ประเภทสินทรัพย์ไม่ถูกต้อง");
  if (x.currency !== "USD" && x.currency !== "THB") fail("สกุลเงินไม่ถูกต้อง");
  return {
    id: x.id === undefined ? undefined : validId(x.id),
    symbol,
    name: text(x.name, 80) || symbol,
    type: x.type,
    currency: x.currency,
    quoteSymbol: quote || null,
    note: text(x.note, 200),
  };
}

export function parsePrices(x: PricesInput): PricesInput {
  return {
    fx: positive(x.fx, "อัตราแลกเปลี่ยน", 1e6),
    prices: Object.fromEntries(Object.entries(x.prices).map(([id, p]) => [validId(id), positive(p, "ราคา")])),
  };
}

export function parseSignup(x: { username: string; password: string; confirm: string }) {
  const username = x.username.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) fail("ชื่อผู้ใช้ต้องยาว 3–30 ตัว ใช้ a–z, 0–9, จุด, ขีด และขึ้นต้นด้วยตัวอักษรหรือตัวเลข");
  if (x.password.length < 8 || x.password.length > 200) fail("รหัสผ่านต้องยาวอย่างน้อย 8 ตัว");
  if (x.password !== x.confirm) fail("รหัสผ่านสองช่องไม่ตรงกัน");
  return { username, password: x.password };
}
