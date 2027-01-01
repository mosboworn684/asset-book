import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import * as actions from "@/app/actions";
import { Shell } from "@/components/shell";
import { StoreProvider } from "@/components/store";
import { currentUser } from "@/lib/auth";
import { hasDb, loadPortfolio } from "@/lib/db";
import { seed } from "@/lib/seed";

export const dynamic = "force-dynamic";

const { savePurchase, deletePurchase, saveAsset, deleteAsset, savePrices, refreshPrices } = actions;
const live = { savePurchase, deletePurchase, saveAsset, deleteAsset, savePrices, refreshPrices };

export default async function AppLayout({ children }: { children: ReactNode }) {
  // ยังไม่ต่อฐานข้อมูล = โหมดตัวอย่าง ใช้ข้อมูลสมมติ
  if (!hasDb()) return <StoreProvider initial={seed} actions={null}><Shell>{children}</Shell></StoreProvider>;
  const user = await currentUser();
  if (!user) redirect("/login");
  return (
    <StoreProvider key={user.id} initial={await loadPortfolio(user.id)} actions={live}>
      <Shell user={user.username} logout={actions.logout}>{children}</Shell>
    </StoreProvider>
  );
}
