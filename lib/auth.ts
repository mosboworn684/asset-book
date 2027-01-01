import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "assets_session";
export const MAX_AGE = 60 * 60 * 24 * 30;

const password = () => process.env.APP_PASSWORD ?? "";
/** บน production ถ้าไม่ตั้งรหัสผ่าน จะล็อกทั้งเว็บ ไม่ใช่เปิดโล่ง */
export const openAccess = () => !password() && process.env.NODE_ENV !== "production";
export const passwordMissing = () => !password();

const hmac = (s: string) => createHmac("sha256", password()).update(s).digest();
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

export const checkPassword = (input: string) => Boolean(password()) && same(hmac(input), hmac(password()));
export function newToken() {
  const exp = String(Date.now() + MAX_AGE * 1000);
  return `${exp}.${hmac(`session:${exp}`).toString("hex")}`;
}
export function validToken(token: string | undefined) {
  if (openAccess()) return true;
  if (!password() || !token) return false;
  const [exp, sig] = token.split(".");
  return Number(exp) > Date.now() && same(Buffer.from(sig ?? "", "hex"), hmac(`session:${exp}`));
}
