"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { thaiStamp } from "@/lib/format";
import { Dialogs } from "./dialogs";
import { useStore } from "./store";

const MENU = [
  { href: "/", label: "ภาพรวม", icon: "M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-3H4zM14 7h6V4h-6z" },
  { href: "/assets", label: "Asset ของฉัน", icon: "M12 3 3 8l9 5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5" },
  { href: "/history", label: "ประวัติการซื้อ", icon: "M4 6h16M4 12h16M4 18h10" },
];

export function Shell({ children, user, logout }: { children: ReactNode; user?: string; logout?: () => Promise<void> }) {
  const path = usePathname();
  const { demo, data, toast, open } = useStore();
  return (
    <div className="shell">
      <aside>
        <Link href="/" className="brand">พอร์ตของฉัน</Link>
        <nav aria-label="เมนูหลัก">
          {MENU.map((m) => {
            const on = m.href === "/" ? path === "/" : path.startsWith(m.href);
            return (
              <Link key={m.href} href={m.href} aria-current={on ? "page" : undefined}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={m.icon} /></svg>
                {m.label}
              </Link>
            );
          })}
        </nav>
        <button className="primary add" onClick={() => open({ kind: "purchase" })} disabled={!data.assets.length}>
          เพิ่มรายการซื้อ
        </button>
        <div className="foot">
          <span>ราคา ณ {thaiStamp(data.pricedAt)}</span>
          {user && <b>{user}</b>}
          {logout && <form action={logout}><button className="link">ออกจากระบบ</button></form>}
        </div>
      </aside>
      <main>
        {demo && <p className="notice">โหมดตัวอย่าง: ลองเพิ่ม แก้ ลบได้ แต่ข้อมูลจะกลับเป็นเดิมเมื่อโหลดหน้าใหม่</p>}
        {children}
      </main>
      <Dialogs />
      <div className="toast" role="status" data-on={toast ? "" : undefined}>{toast}</div>
    </div>
  );
}
