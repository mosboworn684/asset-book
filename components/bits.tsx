"use client";
import Link from "next/link";
import type { Holding, Lot } from "@/lib/calc";
import { gain, money, percent, thaiDate, tone, units } from "@/lib/format";
import { useStore } from "./store";

export const assetHref = (symbol: string) => `/assets/${encodeURIComponent(symbol)}`;

export const Pill = ({ value }: { value: number | null }) =>
  value === null ? null : <span className={`pill ${tone(value * 100)}`}>{percent(value)}</span>;

export function Dot({ id }: { id: number }) {
  return <i className="dot" style={{ background: useStore().color(id) }} />;
}

export function Allocation({ holdings }: { holdings: Holding[] }) {
  const { color } = useStore();
  const shown = holdings.filter((h) => h.share > 0);
  if (!shown.length) return null;
  return (
    <figure className="alloc">
      <div className="bar" aria-hidden="true">
        {shown.map((h) => (
          <span key={h.asset.id} title={`${h.asset.symbol} ${(h.share * 100).toFixed(1)}%`}
            style={{ flexGrow: h.share, background: color(h.asset.id) }} />
        ))}
      </div>
      <figcaption>
        {shown.map((h) => (
          <span key={h.asset.id}><Dot id={h.asset.id} />{h.asset.symbol} <b>{(h.share * 100).toFixed(1)}%</b></span>
        ))}
      </figcaption>
    </figure>
  );
}

export function Lots({ lots, showAsset = true }: { lots: Lot[]; showAsset?: boolean }) {
  const { open, actions } = useStore();
  return (
    <div className="panel scroll">
      <table className="lots">
        <thead>
          <tr>
            <th>วันที่</th>{showAsset && <th>สินทรัพย์</th>}
            <th className="n">จ่าย (฿)</th><th className="n">หน่วย</th><th className="n">ราคาซื้อ</th>
            <th className="n">ราคาวันนี้</th><th className="n">มูลค่าวันนี้ (฿)</th>
            <th className="n">กำไร/ขาดทุน (฿)</th><th className="n">%</th><th><span className="sr">จัดการ</span></th>
          </tr>
        </thead>
        <tbody>
          {lots.map((l) => {
            const what = `${l.asset.symbol} วันที่ ${thaiDate(l.date)}`;
            const sign = l.asset.currency === "USD" ? "$" : "฿";
            return (
              <tr key={l.id}>
                <td data-l="วันที่">{thaiDate(l.date)}{l.note && <small>{l.note}</small>}</td>
                {showAsset && <td data-l="สินทรัพย์"><Link className="sym" href={assetHref(l.asset.symbol)}>{l.asset.symbol}</Link></td>}
                <td className="n" data-l="จ่าย (฿)">{money(l.paid)}</td>
                <td className="n" data-l="หน่วย">{units(l.units)}</td>
                <td className="n" data-l="ราคาซื้อ">{sign}{money(l.price)}</td>
                <td className="n" data-l="ราคาวันนี้">{l.asset.price === null ? "–" : sign + money(l.asset.price)}</td>
                <td className="n" data-l="มูลค่าวันนี้ (฿)">{money(l.value)}</td>
                <td className={`n ${tone(l.pl)}`} data-l="กำไร/ขาดทุน (฿)">{gain(l.pl)}</td>
                <td className="n" data-l="%"><Pill value={l.pct} /></td>
                <td className="acts">
                  <button className="link" aria-label={`แก้ไข ${what}`} onClick={() => open({ kind: "purchase", purchase: l })}>แก้ไข</button>
                  <button className="link" aria-label={`ลบ ${what}`} onClick={() => open({
                    kind: "delete", title: `ลบรายการซื้อ ${l.asset.symbol}?`,
                    detail: `${thaiDate(l.date)} จ่าย ฿${money(l.paid)} ได้ ${units(l.units)} หน่วย`,
                    run: () => actions.deletePurchase(l.id),
                  })}>ลบ</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
