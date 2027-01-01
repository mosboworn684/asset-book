export type AssetType = "etf" | "stock" | "crypto" | "gold" | "fund" | "cash" | "other";
export type Currency = "USD" | "THB";

export type Asset = {
  id: number;
  symbol: string;
  name: string;
  type: AssetType;
  currency: Currency;
  /** ชื่อย่อใน Yahoo Finance; null = กรอกราคาเอง */
  quoteSymbol: string | null;
  note: string;
  price: number | null;
};

export type Purchase = {
  id: number;
  assetId: number;
  date: string; // YYYY-MM-DD
  paid: number; // บาท
  units: number;
  price: number; // ต่อหน่วย ในสกุลของ asset
  fx: number; // บาทต่อ 1 หน่วยสกุลของ asset (THB = 1)
  note: string;
};

export type Portfolio = {
  assets: Asset[];
  purchases: Purchase[];
  fx: number; // บาทต่อ 1 ดอลลาร์ ล่าสุด
  pricedAt: string | null; // ISO
};

export type AssetInput = Omit<Asset, "id" | "price"> & { id?: number };
export type PurchaseInput = Omit<Purchase, "id"> & { id?: number };
export type PricesInput = { fx: number; prices: Record<number, number> };

/** message = ผลลัพธ์ที่อยากบอกผู้ใช้ เช่น ดึงราคาบางตัวไม่ได้ */
export type Result = { ok: true; data: Portfolio; message?: string } | { ok: false; error: string };

export type Actions = {
  savePurchase(input: PurchaseInput): Promise<Result>;
  deletePurchase(id: number): Promise<Result>;
  saveAsset(input: AssetInput): Promise<Result>;
  deleteAsset(id: number): Promise<Result>;
  savePrices(input: PricesInput): Promise<Result>;
  refreshPrices(): Promise<Result>;
};

export const TYPE_LABEL: Record<AssetType, string> = {
  etf: "ETF",
  stock: "หุ้น",
  crypto: "คริปโต",
  gold: "ทองคำ",
  fund: "กองทุน",
  cash: "เงินสด",
  other: "อื่น ๆ",
};
