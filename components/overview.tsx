"use client";
import Link from "next/link";
import { useState } from "react";
import { baht, gain, money, percent, thaiStamp, tone } from "@/lib/format";
import { Allocation, assetHref, Dot, Lots, Pill } from "./bits";
import { useStore } from "./store";

export function Overview() {
  const { data, summary: s, open } = useStore();
  const held = s.holdings.filter((h) => h.lots.length);
  return (
    <>
      <h1>ภาพรวม</h1>
      <section className="hero">
        <div className="big">
          <span>มูลค่าวันนี้</span>
          <strong>{baht(s.value)}</strong>
          <small>อัตรา {data.fx ? money(data.fx) : "–"} บาท/ดอลลาร์</small>
        </div>
        <div><span>เงินลงทุนรวม</span><strong>{baht(s.invested)}</strong><small>{s.lots.length} รายการ</small></div>
        <div><span>กำไร/ขาดทุนรวม</span><strong>{gain(s.pl)}</strong><small>{percent(s.pct)}</small></div>
      </section>
      {s.unpriced.length > 0 && (
        <p className="notice">ยอดรวมยังไม่นับ {s.unpriced.map((a) => a.symbol).join(", ")} เพราะยังไม่มีราคาวันนี้</p>
      )}
      <div className="head"><h2>แยกตามสินทรัพย์</h2><Link href="/assets">ดู Asset ของฉันทั้งหมด</Link></div>
      {held.length ? (
        <>
          <Allocation holdings={held} />
          <div className="cards">
            {held.map((h) => (
              <Link key={h.asset.id} href={assetHref(h.asset.symbol)} className="card">
                <div className="head"><h3><Dot id={h.asset.id} />{h.asset.symbol}</h3><Pill value={h.pct} /></div>
                <small>{h.asset.name}</small>
                <dl>
                  <div><dt>มูลค่าวันนี้</dt><dd>{baht(h.value)}</dd></div>
                  <div><dt>ลงทุน</dt><dd>{baht(h.invested)}</dd></div>
                  <div><dt>กำไร/ขาดทุน</dt><dd className={tone(h.pl)}>{gain(h.pl)}</dd></div>
                </dl>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <div className="panel empty">
          <p>ยังไม่มีรายการซื้อ</p>
          <button className="primary" onClick={() => open({ kind: data.assets.length ? "purchase" : "asset" })}>
            {data.assets.length ? "เพิ่มรายการซื้อแรก" : "เพิ่ม asset แรก"}
          </button>
        </div>
      )}
      <div className="head"><h2>ราคาวันนี้</h2><small>อัปเดตล่าสุด {thaiStamp(data.pricedAt)}</small></div>
      <Prices key={JSON.stringify([data.fx, data.assets.map((a) => [a.id, a.price])])} />
      {s.lots.length > 0 && (
        <>
          <div className="head"><h2>ซื้อล่าสุด</h2><Link href="/history">ดูประวัติทั้งหมด</Link></div>
          <Lots lots={s.lots.slice(0, 5)} />
        </>
      )}
    </>
  );
}

function Prices() {
  const { data, actions, act } = useStore();
  const [fx, setFx] = useState(String(data.fx || ""));
  const [v, setV] = useState<Record<number, string>>(() => Object.fromEntries(data.assets.map((a) => [a.id, String(a.price ?? "")])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async (p: ReturnType<typeof actions.refreshPrices>) => {
    setBusy(true);
    setError(await act(p));
    setBusy(false);
  };
  return (
    <form className="panel pad" onSubmit={(e) => {
      e.preventDefault();
      const prices = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== "").map(([id, x]) => [id, Number(x)]));
      void go(actions.savePrices({ fx: Number(fx), prices }));
    }}>
      <div className="grid tight">
        <label className="field"><span>บาท / 1 ดอลลาร์</span>
          <input id="price-fx" type="number" inputMode="decimal" step="any" min="0" required value={fx} onChange={(e) => setFx(e.target.value)} />
        </label>
        {data.assets.map((a) => (
          <label className="field" key={a.id}><span>{a.symbol} ({a.currency})</span>
            <input id={`price-${a.id}`} type="number" inputMode="decimal" step="any" min="0" value={v[a.id]} onChange={(e) => setV({ ...v, [a.id]: e.target.value })} />
          </label>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button type="button" className="primary" disabled={busy} onClick={() => go(actions.refreshPrices())}>ดึงราคาล่าสุด</button>
        <button disabled={busy}>บันทึกราคาที่แก้เอง</button>
        <small>ดึงจาก Yahoo Finance สำรองด้วย CoinGecko สำหรับคริปโต</small>
      </div>
    </form>
  );
}
