"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { baht, gain, money, percent, tone, units } from "@/lib/format";
import { TYPE_LABEL, type AssetType } from "@/lib/types";
import { Allocation, assetHref, Dot, Lots, Pill } from "./bits";
import { CostChart } from "./cost-chart";
import { useStore } from "./store";

export function Assets() {
  const { summary: s, open } = useStore();
  const [type, setType] = useState<AssetType | "all">("all");
  const types = (Object.keys(TYPE_LABEL) as AssetType[]).filter((t) => s.holdings.some((h) => h.asset.type === t));
  const active = type !== "all" && types.includes(type) ? type : "all";
  const shown = s.holdings.filter((h) => active === "all" || h.asset.type === active);
  return (
    <>
      <div className="head"><h1>Asset ของฉัน</h1><button className="primary" onClick={() => open({ kind: "asset" })}>เพิ่ม asset</button></div>
      {s.holdings.length === 0 && <div className="panel empty"><p>ยังไม่มี asset เริ่มจากเพิ่มตัวแรก เช่น VOO หรือ BTC</p></div>}
      <Allocation holdings={s.holdings} />
      {types.length > 1 && (
        <div className="chips" role="group" aria-label="กรองตามประเภท">
          {(["all", ...types] as const).map((t) => (
            <button key={t} aria-pressed={active === t} onClick={() => setType(t)}>{t === "all" ? "ทั้งหมด" : TYPE_LABEL[t]}</button>
          ))}
        </div>
      )}
      <ul className="assets">
        {shown.map((h) => (
          <li key={h.asset.id}>
            <Link href={assetHref(h.asset.symbol)}>
              <div className="who"><h2><Dot id={h.asset.id} />{h.asset.symbol}</h2><small>{h.asset.name} · {TYPE_LABEL[h.asset.type]}</small></div>
              <div><small>ราคาวันนี้</small><b>{h.asset.price === null ? "ยังไม่มีราคา" : `${h.asset.currency === "USD" ? "$" : "฿"}${money(h.asset.price)}`}</b></div>
              {h.lots.length ? (
                <>
                  <div><small>ถืออยู่</small><b>{units(h.units)}</b></div>
                  <div><small>มูลค่าวันนี้</small><b>{baht(h.value)}</b></div>
                  <div><small>กำไร/ขาดทุน</small><b className={tone(h.pl)}>{gain(h.pl)}</b></div>
                  <div className="end"><Pill value={h.pct} /></div>
                </>
              ) : <div className="none">ติดตามราคาอยู่ ยังไม่มีรายการซื้อ</div>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function AssetDetail({ symbol }: { symbol: string }) {
  const { summary: s, open, actions } = useStore();
  const router = useRouter();
  const h = s.holdings.find((x) => x.asset.symbol === symbol);
  if (!h) return <><h1>ไม่พบ {symbol}</h1><p><Link href="/assets">กลับไป Asset ของฉัน</Link></p></>;
  const a = h.asset;
  const sign = a.currency === "USD" ? "$" : "฿";
  return (
    <>
      <Link href="/assets" className="back">← Asset ของฉัน</Link>
      <div className="head">
        <div><h1><Dot id={a.id} />{a.symbol}</h1><small>{a.name} · {TYPE_LABEL[a.type]}{a.note && ` · ${a.note}`}</small></div>
        <div className="row">
          <button className="primary" onClick={() => open({ kind: "purchase", assetId: a.id })}>ซื้อ {a.symbol} เพิ่ม</button>
          <button onClick={() => open({ kind: "asset", asset: a })}>แก้ไข</button>
          {!h.lots.length && (
            <button onClick={() => open({
              kind: "delete", title: `ลบ ${a.symbol}?`, detail: "ราคาที่เก็บไว้ของ asset นี้จะหายไปด้วย",
              run: () => actions.deleteAsset(a.id), after: () => router.push("/assets"),
            })}>ลบ</button>
          )}
        </div>
      </div>
      {h.lots.length ? (
        <>
          <dl className="stats">
            <div><dt>มูลค่าวันนี้</dt><dd>{baht(h.value)}</dd><small>{(h.share * 100).toFixed(1)}% ของพอร์ต</small></div>
            <div><dt>ลงทุน</dt><dd>{baht(h.invested)}</dd><small>{h.lots.length} ครั้ง</small></div>
            <div><dt>กำไร/ขาดทุน</dt><dd className={tone(h.pl)}>{gain(h.pl)}</dd><small>{percent(h.pct)}</small></div>
            <div><dt>ถืออยู่</dt><dd>{units(h.units)}</dd><small>หน่วย</small></div>
            <div><dt>ต้นทุนเฉลี่ย/หน่วย</dt><dd>{baht(h.avgCost)}</dd><small>{sign}{money(h.avgPrice)}</small></div>
            {h.fxEffect !== null && a.currency === "USD" && (
              <div><dt>กำไรมาจาก</dt><dd className="two"><span>ราคา <b className={tone(h.pl! - h.fxEffect)}>{gain(h.pl! - h.fxEffect)}</b></span><span>ค่าเงิน <b className={tone(h.fxEffect)}>{gain(h.fxEffect)}</b></span></dd></div>
            )}
          </dl>
          <div className="head"><h2>ราคาที่ซื้อแต่ละครั้ง</h2><small>{a.currency} ต่อหน่วย</small></div>
          <CostChart lots={h.lots} avg={h.avgPrice!} now={a.price} sign={sign} />
          <h2>รายการซื้อ</h2>
          <Lots lots={h.lots} showAsset={false} />
        </>
      ) : <div className="panel empty"><p>ยังไม่มีรายการซื้อ {a.symbol} · ราคาวันนี้ {a.price === null ? "ยังไม่มี" : sign + money(a.price)}</p></div>}
    </>
  );
}
