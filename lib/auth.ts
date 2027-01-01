import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db, hasDb } from "./db.ts";
import { checkPassword, hashPassword } from "./password.ts";
import { parseSignup, UserError } from "./validate.ts";

const COOKIE = "assets_session";
const DAYS = 30;
export type User = { id: number; username: string };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** ผู้ใช้ที่ล็อกอินอยู่ ตรวจกับฐานข้อมูลทุกครั้ง */
export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !hasDb()) return null;
  const [u] = await db()<User[]>`
    select u.id, u.username from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${sha(token)} and s.expires_at > now()`;
  return u ?? null;
}

async function startSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  await db()`insert into sessions (token_hash, user_id, expires_at) values (${sha(token)}, ${userId}, now() + make_interval(days => ${DAYS}))`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: DAYS * 86400, path: "/",
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token && hasDb()) await db()`delete from sessions where token_hash = ${sha(token)}`;
  jar.delete(COOKIE);
}

async function throttle(kind: "login" | "signup", max: number, minutes: number) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const key = sha(`${kind}:${ip}`);
  const sql = db();
  await sql`insert into auth_attempts (key) values (${key})`;
  const [{ n }] = await sql`
    select count(*)::int as n from auth_attempts where key = ${key} and at > now() - make_interval(mins => ${minutes})`;
  if (n > max) throw new UserError(`ลองหลายครั้งเกินไป รออีก ${minutes} นาทีแล้วลองใหม่`);
}

export async function signIn(username: string, password: string) {
  await throttle("login", 20, 15);
  const [u] = await db()`select id, password_hash from users where username = ${username.trim().toLowerCase()}`;
  if (!(await checkPassword(password.slice(0, 200), u?.password_hash ?? null))) throw new UserError("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
  await startSession(u.id);
}

export async function signUp(input: { username: string; password: string; confirm: string }) {
  const v = parseSignup(input);
  await throttle("signup", 10, 60);
  const [u] = await db()`
    insert into users (username, password_hash) values (${v.username}, ${await hashPassword(v.password)})
    on conflict (username) do nothing returning id`;
  if (!u) throw new UserError("มีคนใช้ชื่อนี้แล้ว ลองชื่ออื่น");
  await startSession(u.id);
}
