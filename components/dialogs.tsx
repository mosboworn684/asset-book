"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { fxOf, unitsFrom } from "@/lib/calc";
import { today, units as fmtUnits } from "@/lib/format";
import { TYPE_LABEL, type Asset, type AssetType, type Currency, type Purchase, type Result } from "@/lib/types";
import { useStore } from "./store";

export function Dialogs() {
  const { dialog } = useStore();
  if (!dialog) return null;
  if (dialog.kind === "purchase") return <PurchaseForm purchase={dialog.purchase} assetId={dialog.assetId} />;
  if (dialog.kind === "asset") return <AssetForm asset={dialog.asset} />;
  return (
    <Modal title={dialog.title} submit="ลบ" danger run={dialog.run} done="ลบแล้ว" after={dialog.after}>
      <p>{dialog.detail}</p>
    </Modal>
  );
}

function Modal({ title, submit, danger, run, done, after, children }: {
  title: string; submit: string; danger?: boolean; run: () => Promise<Result>; done: string; after?: () => void; children: ReactNode;
}) {
  const { open, act } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
  }, []);
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const err = await act(run(), done);
    setBusy(false);
    setError(err);
    if (err) return;
    open(null);
    after?.();
  }
  return (
    <dialog ref={ref} onClose={() => open(null)} aria-labelledby="dlg-title">
      <form onSubmit={onSubmit}>
        <h2 id="dlg-title">{title}</h2>
        {children}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row end">
          <button type="button" onClick={() => ref.current?.close()}>ยกเลิก</button>
          <button className={danger ? "danger" : "primary"} disabled={busy}>{busy ? "กำลังบันทึก…" : submit}</button>
        </div>
      </form>
    </dialog>
  );
}

const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);

function PurchaseForm({ purchase: p, assetId }: { purchase?: Purchase; assetId?: number }) {
  const { data, summary, actions } = useStore();
  const [f, setF] = useState(() => {
    const id = p?.assetId ?? assetId ?? summary.holdings[0].asset.id;
    const a = data.assets.find((x) => x.id === id)!;
    return {
      asset: String(id),
      date: p?.date ?? today(),
      paid: p ? String(p.paid) : "",
      price: p ? String(p.price) : "",
      fx: String(p?.fx ?? (fxOf(a, data.fx) || "")),
      units: p ? String(p.units) : "",
      note: p?.note ?? "",
    };
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const asset = data.assets.find((a) => a.id === Number(f.asset))!;
  const thb = asset.currency === "THB";
  const auto = unitsFrom(Number(f.paid), Number(f.price), thb ? 1 : Number(f.fx));
  return (
    <Modal title={p ? "แก้ไขรายการซื้อ" : "เพิ่มรายการซื้อ"} submit="บันทึกรายการ" done="บันทึกรายการแล้ว"
      run={() => actions.savePurchase({
        id: p?.id, assetId: asset.id, date: f.date, paid: Number(f.paid), price: Number(f.price),
        fx: thb ? 1 : Number(f.fx), units: f.units ? Number(f.units) : auto, note: f.note,
      })}>
      <div className="grid">
        <Field label="สินทรัพย์">
          <select id="p-asset" value={f.asset} onChange={(e) => {
            const a = data.assets.find((x) => x.id === Number(e.target.value))!;
            setF({ ...f, asset: e.target.value, fx: a.currency === asset.currency ? f.fx : String(fxOf(a, data.fx) || "") });
          }}>
            {data.assets.map((a) => <option key={a.id} value={a.id}>{a.symbol} · {a.name}</option>)}
          </select>
        </Field>
        <Field label="วันที่ซื้อ"><input id="p-date" type="date" required value={f.date} onChange={set("date")} /></Field>
        <Field label="เงินที่จ่าย (บาท)">
          <input id="p-paid" type="number" inputMode="decimal" step="any" min="0" required autoFocus placeholder="2000" value={f.paid} onChange={set("paid")} />
        </Field>
        <Field label={`ราคาตอนซื้อ (${asset.currency}/หน่วย)`}>
          <input id="p-price" type="number" inputMode="decimal" step="any" min="0" required placeholder={String(asset.price ?? "")} value={f.price} onChange={set("price")} />
        </Field>
        {!thb && (
          <Field label="บาท/ดอลลาร์ ตอนซื้อ">
            <input id="p-fx" type="number" inputMode="decimal" step="any" min="0" required value={f.fx} onChange={set("fx")} />
          </Field>
        )}
        <Field label="จำนวนหน่วยที่ได้" hint={f.units ? undefined : auto ? `เว้นว่างไว้ = ${fmtUnits(auto)} หน่วย` : "เว้นว่างไว้ให้คำนวณเอง"}>
          <input id="p-units" type="number" inputMode="decimal" step="any" min="0" placeholder="คำนวณให้อัตโนมัติ" value={f.units} onChange={set("units")} />
        </Field>
        <Field label="หมายเหตุ"><input id="p-note" maxLength={200} placeholder="เช่น ซื้อผ่าน Dime" value={f.note} onChange={set("note")} /></Field>
      </div>
    </Modal>
  );
}

const suggestQuote = (symbol: string, type: AssetType, currency: Currency) => {
  if (!symbol) return "";
  if (type === "crypto") return `${symbol}-${currency}`;
  if (type !== "etf" && type !== "stock") return "";
  return currency === "THB" && !symbol.includes(".") ? `${symbol}.BK` : symbol;
};

function AssetForm({ asset: a }: { asset?: Asset }) {
  const { actions, data } = useStore();
  const [f, setF] = useState({
    symbol: a?.symbol ?? "", name: a?.name ?? "", type: a?.type ?? ("etf" as AssetType),
    currency: a?.currency ?? ("USD" as Currency), quote: a ? (a.quoteSymbol ?? "") : null as string | null, note: a?.note ?? "",
  });
  const quote = f.quote ?? suggestQuote(f.symbol, f.type, f.currency);
  const locked = a && data.purchases.some((p) => p.assetId === a.id);
  return (
    <Modal title={a ? `แก้ไข ${a.symbol}` : "เพิ่ม asset"} submit="บันทึก asset" done="บันทึก asset แล้ว"
      run={() => actions.saveAsset({
        id: a?.id, symbol: f.symbol, name: f.name, type: f.type, currency: f.currency, quoteSymbol: quote || null, note: f.note,
      })}>
      <div className="grid">
        <Field label="ชื่อย่อ">
          <input id="a-symbol" required autoFocus={!a} maxLength={20} placeholder="เช่น ETH, SPY, GOLD" value={f.symbol}
            onChange={(e) => setF({ ...f, symbol: e.target.value.toUpperCase().trim() })} />
        </Field>
        <Field label="ชื่อเต็ม">
          <input id="a-name" maxLength={80} placeholder="เช่น Ethereum" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="ประเภท">
          <select id="a-type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as AssetType })}>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="สกุลเงินของราคา" hint={locked ? "เปลี่ยนไม่ได้ เพราะมีรายการซื้อแล้ว" : undefined}>
          <select id="a-currency" disabled={locked} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value as Currency })}>
            <option value="USD">ดอลลาร์ (USD)</option><option value="THB">บาท (THB)</option>
          </select>
        </Field>
        <Field label="ชื่อย่อใน Yahoo Finance" hint="ใช้ดึงราคาอัตโนมัติ เว้นว่างถ้าจะกรอกราคาเอง">
          <input id="a-quote" maxLength={20} value={quote} onChange={(e) => setF({ ...f, quote: e.target.value.toUpperCase().trim() })} />
        </Field>
        <Field label="หมายเหตุ">
          <input id="a-note" maxLength={200} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}
