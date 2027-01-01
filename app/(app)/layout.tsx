import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import * as actions from "@/app/actions";
import { Shell } from "@/components/shell";
import { StoreProvider } from "@/components/store";
import { COOKIE, passwordMissing, validToken } from "@/lib/auth";
import { hasDb, loadPortfolio } from "@/lib/db";
import { seed } from "@/lib/seed";

export const dynamic = "force-dynamic";

const { savePurchase, deletePurchase, saveAsset, deleteAsset, savePrices, refreshPrices } = actions;
const live = { savePurchase, deletePurchase, saveAsset, deleteAsset, savePrices, refreshPrices };

export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!validToken((await cookies()).get(COOKIE)?.value)) redirect("/login");
  const db = hasDb();
  return (
    <StoreProvider initial={db ? await loadPortfolio() : seed} actions={db ? live : null}>
      <Shell logout={passwordMissing() ? undefined : actions.logout}>{children}</Shell>
    </StoreProvider>
  );
}
