"use client";
import { useEffect, useRef, useState } from "react";
import type { Lot } from "@/lib/calc";
import { money, percent, thaiDate } from "@/lib/format";

const H = 260, TOP = 20, BOTTOM = 34, LEFT = 52, RIGHT = 96;

function ticks(lo: number, hi: number) {
  const raw = (hi - lo) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((k) => k * mag).find((x) => x >= raw)!;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) out.push(t);
  return out;
}

/** จุด = ราคาที่ซื้อ, เส้นทึบ = ราคาวันนี้, เส้นประ = ราคาเฉลี่ย */
export function CostChart({ lots, avg, now, sign }: { lots: Lot[]; avg: number; now: number | null; sign: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hit, setHit] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const pts = [...lots].reverse();
  const ys = [...pts.map((l) => l.price), avg, ...(now === null ? [] : [now])];
  const pad = (Math.max(...ys) - Math.min(...ys)) * 0.1 || Math.max(...ys) * 0.05;
  const lo = Math.min(...ys) - pad, hi = Math.max(...ys) + pad;
  const t = pts.map((l) => Date.parse(l.date));
  const t0 = t[0], span = t[t.length - 1] - t0;
  const x = (i: number) => LEFT + 14 + (span ? (t[i] - t0) / span : 0.5) * (w - LEFT - RIGHT - 28);
  const y = (v: number) => TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - BOTTOM);
  const digits = hi - lo < 4 ? 2 : 0;
  // กันป้ายสองเส้นทับกัน
  let yNow = now === null ? 0 : y(now), yAvg = y(avg);
  if (now !== null && Math.abs(yNow - yAvg) < 34) {
    const mid = (yNow + yAvg) / 2, up = yNow <= yAvg ? 1 : -1;
    yNow = mid - 17 * up;
    yAvg = mid + 17 * up;
  }
  const label = (text: string, v: number, at: number) => (
    <text x={w - RIGHT + 8} y={at - 3}><tspan>{text}</tspan><tspan x={w - RIGHT + 8} dy="15" className="strong">{sign}{money(v)}</tspan></text>
  );
  const sel = hit === null ? undefined : pts[hit];
  return (
    <div className="panel pad chart">
      <div ref={box} className="plot" onPointerLeave={() => setHit(null)}>
        <svg width={w} height={H} role="group" aria-label="กราฟราคาที่ซื้อแต่ละครั้งเทียบราคาวันนี้">
          {ticks(lo, hi).map((v) => (
            <g key={v}><line className="gridline" x1={LEFT} x2={w - RIGHT} y1={y(v)} y2={y(v)} /><text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{v.toLocaleString("en-US", { maximumFractionDigits: digits })}</text></g>
          ))}
          <line className="avg" x1={LEFT} x2={w - RIGHT} y1={y(avg)} y2={y(avg)} />
          {label("เฉลี่ย", avg, yAvg)}
          {now !== null && <><line className="now" x1={LEFT} x2={w - RIGHT} y1={y(now)} y2={y(now)} />{label("วันนี้", now, yNow)}</>}
          <text x={LEFT} y={H - 8}>{thaiDate(pts[0].date)}</text>
          {span > 0 && <text x={w - RIGHT} y={H - 8} textAnchor="end">{thaiDate(pts[pts.length - 1].date)}</text>}
          {pts.map((l, i) => (
            <g key={l.id} tabIndex={0} role="img" aria-label={`${thaiDate(l.date)} ซื้อที่ ${sign}${money(l.price)}`}
              onPointerEnter={() => setHit(i)} onPointerDown={() => setHit(i)} onFocus={() => setHit(i)} onBlur={() => setHit(null)}>
              <circle cx={x(i)} cy={y(l.price)} r="16" fill="transparent" />
              <circle className="pt" cx={x(i)} cy={y(l.price)} r={hit === i ? 7 : 5} />
            </g>
          ))}
        </svg>
        {sel && (
          <div className="tip" style={{ left: Math.min(Math.max(x(hit!), 85), w - 85), top: y(sel.price), ...(y(sel.price) < 110 ? { transform: "translate(-50%, 16px)" } : {}) }}>
            <b>{sign}{money(sel.price)}</b><span>{thaiDate(sel.date)}</span><span>จ่าย ฿{money(sel.paid)}</span>
            {sel.pct !== null && <span>ตอนนี้ {percent(sel.pct)}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
