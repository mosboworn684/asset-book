"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkPassword, COOKIE, MAX_AGE, newToken, validToken } from "@/lib/auth";
import * as db from "@/lib/db";
import type { AssetInput, PricesInput, PurchaseInput, Result } from "@/lib/types";
import { parseAsset, parsePrices, parsePurchase, UserError, validId } from "@/lib/validate";

// server action เรียกตรงได้จากทุก URL จึงต้องเช็กสิทธิ์ที่นี่ด้วย ไม่พึ่ง proxy อย่างเดียว
async function run(f: () => Promise<unknown>, done?: (r: any) => string | undefined): Promise<Result> {
  if (!validToken((await cookies()).get(COOKIE)?.value)) return { ok: false, error: "หมดเวลาเข้าใช้งาน กรุณาเข้าสู่ระบบใหม่" };
  if (!db.hasDb()) return { ok: false, error: "ยังไม่ได้ต่อฐานข้อมูล" };
  try {
    const r = await f();
    return { ok: true, data: await db.loadPortfolio(), message: done?.(r) };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}

export const savePurchase = async (input: PurchaseInput) => run(async () => db.savePurchase(parsePurchase(input)));
export const deletePurchase = async (id: number) => run(async () => db.deletePurchase(validId(id)));
export const saveAsset = async (input: AssetInput) => run(async () => db.saveAsset(parseAsset(input)));
export const deleteAsset = async (id: number) => run(async () => db.deleteAsset(validId(id)));
export const savePrices = async (input: PricesInput) =>
  run(async () => db.savePrices(parsePrices(input), "manual"), () => "บันทึกราคาแล้ว");
export const refreshPrices = async () =>
  run(db.refreshPrices, (failed: string[]) =>
    failed.length ? `อัปเดตแล้ว ยกเว้น ${failed.join(", ")} ที่ดึงไม่ได้ ยังใช้ราคาเดิม` : "อัปเดตราคาล่าสุดแล้ว");

export async function login(_: string | null, form: FormData): Promise<string | null> {
  if (!checkPassword(String(form.get("password") ?? ""))) {
    await new Promise((r) => setTimeout(r, 800));
    return "รหัสผ่านไม่ถูกต้อง";
  }
  (await cookies()).set(COOKIE, newToken(), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: MAX_AGE, path: "/",
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
