"use client";
import { useState } from "react";
import { baht, gain, tone } from "@/lib/format";
import { Lots } from "./bits";
import { useStore } from "./store";

export function History() {
  const { summary: s, data, open } = useStore();
  const [asset, setAsset] = useState("");
  const [year, setYear] = useState("");
  const years = [...new Set(s.lots.map((l) => l.date.slice(0, 4)))];
  const lots = s.lots.filter((l) => (!asset || l.assetId === Number(asset)) && (!year || l.date.startsWith(year)));
  const paid = lots.reduce((n, l) => n + l.paid, 0);
  const priced = lots.filter((l) => l.pl !== null);
  const pl = priced.length ? priced.reduce((n, l) => n + l.pl!, 0) : null;
  return (
    <>
      <div className="head"><h1>ประวัติการซื้อ</h1>
        <button className="primary" disabled={!data.assets.length} onClick={() => open({ kind: "purchase", assetId: Number(asset) || undefined })}>เพิ่มรายการซื้อ</button>
      </div>
      <div className="filters">
        <label className="field"><span>สินทรัพย์</span>
          <select id="h-asset" value={asset} onChange={(e) => setAsset(e.target.value)}>
            <option value="">ทั้งหมด</option>
            {s.holdings.filter((h) => h.lots.length).map((h) => <option key={h.asset.id} value={h.asset.id}>{h.asset.symbol}</option>)}
          </select>
        </label>
        <label className="field"><span>ปี</span>
          <select id="h-year" value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">ทุกปี</option>{years.map((y) => <option key={y} value={y}>{Number(y) + 543}</option>)}
          </select>
        </label>
        <p>{lots.length} รายการ จ่าย <b>{baht(paid)}</b> กำไร/ขาดทุน <b className={tone(pl)}>{gain(pl)}</b></p>
      </div>
      {lots.length ? <Lots lots={lots} /> : <div className="panel empty"><p>{s.lots.length ? "ไม่มีรายการตามที่กรอง" : "ยังไม่มีรายการซื้อ"}</p></div>}
    </>
  );
}
