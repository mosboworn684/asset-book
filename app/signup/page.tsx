import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/auth";
import { hasDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (!hasDb() || (await currentUser())) redirect("/");
  return <AuthForm mode="signup" />;
}
