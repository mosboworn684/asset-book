"use client";
import Link from "next/link";
import { useActionState } from "react";
import { login, signup } from "@/app/actions";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isNew = mode === "signup";
  const [state, action, busy] = useActionState(isNew ? signup : login, null);
  return (
    <div className="login">
      <form className="panel" action={action}>
        <h1>{isNew ? "สมัครบัญชี" : "เข้าสู่ระบบ"}</h1>
        <label className="field"><span>ชื่อผู้ใช้</span>
          <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus
            maxLength={30} defaultValue={state?.username} />
          {isNew && <small>3–30 ตัว ใช้ a–z, 0–9, จุด หรือขีด</small>}
        </label>
        <label className="field"><span>รหัสผ่าน</span>
          <input name="password" type="password" autoComplete={isNew ? "new-password" : "current-password"} required
            minLength={isNew ? 8 : undefined} maxLength={200} />
          {isNew && <small>อย่างน้อย 8 ตัว จดเก็บไว้ให้ดี ยังไม่มีระบบกู้รหัสผ่าน</small>}
        </label>
        {isNew && (
          <label className="field"><span>รหัสผ่านอีกครั้ง</span>
            <input name="confirm" type="password" autoComplete="new-password" required maxLength={200} />
          </label>
        )}
        {state && <p className="error" role="alert">{state.error}</p>}
        <button className="primary" disabled={busy}>{busy ? "รอสักครู่…" : isNew ? "สมัครและเข้าใช้งาน" : "เข้าสู่ระบบ"}</button>
        <p>{isNew ? <>มีบัญชีแล้ว? <Link href="/login">เข้าสู่ระบบ</Link></> : <>ยังไม่มีบัญชี? <Link href="/signup">สมัครบัญชี</Link></>}</p>
      </form>
    </div>
  );
}
