import { passwordMissing } from "@/lib/auth";
import { LoginForm } from "./form";

export const dynamic = "force-dynamic";

export default function Login() {
  return (
    <div className="login">
      {passwordMissing() ? (
        <div className="panel"><h1>ยังไม่ได้ตั้งรหัสผ่าน</h1><p>เพิ่ม Environment Variable ชื่อ APP_PASSWORD ใน Vercel แล้ว Redeploy เว็บจะล็อกไว้จนกว่าจะตั้ง</p></div>
      ) : <LoginForm />}
    </div>
  );
}
