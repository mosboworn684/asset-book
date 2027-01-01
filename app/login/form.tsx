"use client";
import { useActionState } from "react";
import { login } from "@/app/actions";

export function LoginForm() {
  const [error, action, busy] = useActionState(login, null);
  return (
    <form className="panel" action={action}>
      <h1>พอร์ตของฉัน</h1>
      <label className="field"><span>รหัสผ่าน</span><input name="password" type="password" autoComplete="current-password" required autoFocus /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? "กำลังเข้า…" : "เข้าสู่ระบบ"}</button>
    </form>
  );
}
