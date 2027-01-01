"use server";
import { redirect } from "next/navigation";
import * as auth from "@/lib/auth";
import * as db from "@/lib/db";
import type { AssetInput, PricesInput, PurchaseInput, Result } from "@/lib/types";
import { parseAsset, parsePrices, parsePurchase, UserError, validId } from "@/lib/validate";

// server action เรียกตรงได้จากทุก URL จึงต้องเช็กผู้ใช้ทุกครั้ง
async function run(f: (userId: number) => Promise<unknown>, done?: (r: any) => string | undefined): Promise<Result> {
  if (!db.hasDb()) return { ok: false, error: "ยังไม่ได้ต่อฐานข้อมูล" };
  try {
    const user = await auth.currentUser();
    if (!user) return { ok: false, error: "หมดเวลาเข้าใช้งาน กรุณาเข้าสู่ระบบใหม่" };
    const r = await f(user.id);
    return { ok: true, data: await db.loadPortfolio(user.id), message: done?.(r) };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}

export const savePurchase = async (input: PurchaseInput) => run(async (u) => db.savePurchase(u, parsePurchase(input)));
export const deletePurchase = async (id: number) => run(async (u) => db.deletePurchase(u, validId(id)));
export const saveAsset = async (input: AssetInput) => run(async (u) => db.saveAsset(u, parseAsset(input)));
export const deleteAsset = async (id: number) => run(async (u) => db.deleteAsset(u, validId(id)));
export const savePrices = async (input: PricesInput) =>
  run(async (u) => db.savePrices(u, parsePrices(input), "manual"), () => "บันทึกราคาแล้ว");
export const refreshPrices = async () =>
  run(db.refreshPrices, (failed: string[]) =>
    failed.length ? `อัปเดตแล้ว ยกเว้น ${failed.join(", ")} ที่ดึงไม่ได้ ยังใช้ราคาเดิม` : "อัปเดตราคาล่าสุดแล้ว");


export type AuthState = { error: string; username: string } | null;

async function enter(form: FormData, f: (get: (k: string) => string) => Promise<void>): Promise<AuthState> {
  const get = (k: string) => String(form.get(k) ?? "");
  const fail = (error: string) => ({ error, username: get("username") });
  if (!db.hasDb()) return fail("ยังไม่ได้ต่อฐานข้อมูล");
  try {
    await f(get);
  } catch (e) {
    if (e instanceof UserError) return fail(e.message);
    console.error(e);
    return fail("ระบบขัดข้อง ลองใหม่อีกครั้ง");
  }
  redirect("/");
}

export const login = async (_: AuthState, form: FormData) =>
  enter(form, (get) => auth.signIn(get("username"), get("password")));
export const signup = async (_: AuthState, form: FormData) =>
  enter(form, (get) => auth.signUp({ username: get("username"), password: get("password"), confirm: get("confirm") }));

export async function logout() {
  await auth.endSession();
  redirect("/login");
}
