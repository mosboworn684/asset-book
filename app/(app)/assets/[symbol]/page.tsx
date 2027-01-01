import { AssetDetail } from "@/components/assets";

export default async function Page({ params }: { params: Promise<{ symbol: string }> }) {
  return <AssetDetail symbol={decodeURIComponent((await params).symbol)} />;
}
