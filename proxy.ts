import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, validToken } from "./lib/auth";

export function proxy(req: NextRequest) {
  if (validToken(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", req.url));
}

// /api/cron ตรวจ CRON_SECRET ของตัวเอง
export const config = { matcher: ["/((?!login|api/cron|_next/static|_next/image|icon.svg).*)"] };
