import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) =>
    scrypt(password.normalize("NFKC"), salt, 32, { N: 16384, r: 8, p: 5 }, (e, key) => (e ? no(e) : ok(key))),
  );

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}.${(await derive(password, salt)).toString("hex")}`;
}

/** hash = null ก็ยังคำนวณ เพื่อไม่ให้เวลาตอบบอกใบ้ว่ามีชื่อผู้ใช้นี้ไหม */
export async function checkPassword(password: string, hash: string | null) {
  const [salt, key] = (hash ?? `${"0".repeat(32)}.${"0".repeat(64)}`).split(".");
  const same = timingSafeEqual(await derive(password, Buffer.from(salt, "hex")), Buffer.from(key, "hex"));
  return same && hash !== null;
}
