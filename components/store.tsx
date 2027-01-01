"use client";
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { summarize, type Summary } from "@/lib/calc";
import { demoActions } from "@/lib/demo";
import type { Actions, Asset, Portfolio, Purchase, Result } from "@/lib/types";

export type Dialog =
  | { kind: "purchase"; purchase?: Purchase; assetId?: number }
  | { kind: "asset"; asset?: Asset }
  | { kind: "delete"; title: string; detail: string; run: () => Promise<Result>; after?: () => void }
  | null;

type Store = {
  data: Portfolio;
  summary: Summary;
  actions: Actions;
  demo: boolean;
  dialog: Dialog;
  open: (d: Dialog) => void;
  toast: string | null;
  /** รัน action แล้วอัปเดตข้อมูลทั้งหน้า คืนข้อความ error ถ้าพลาด */
  act: (p: Promise<Result>, done?: string) => Promise<string | null>;
  color: (assetId: number) => string;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

export function StoreProvider({ initial, actions, onChange, children }: {
  initial: Portfolio;
  actions: Actions | null; // null = โหมดตัวอย่าง
  onChange?: (p: Portfolio) => void;
  children: ReactNode;
}) {
  const [data, setData] = useState(initial);
  const [dialog, open] = useState<Dialog>(null);
  const [toast, setToast] = useState<string | null>(null);
  const latest = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const live = useMemo(() => actions ?? demoActions(() => latest.current), [actions]);
  const summary = useMemo(() => summarize(data), [data]);
  const ids = useMemo(() => data.assets.map((a) => a.id).sort((a, b) => a - b), [data.assets]);

  const act: Store["act"] = async (p, done) => {
    const r = await p.catch((): Result => ({ ok: false, error: "เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่" }));
    if (!r.ok) return r.error;
    latest.current = r.data;
    setData(r.data);
    onChange?.(r.data);
    setToast(r.message ?? done ?? null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 4000);
    return null;
  };
  const color = (id: number) => {
    const i = ids.indexOf(id);
    return i >= 0 && i < 8 ? `var(--s${i + 1})` : "var(--muted)";
  };
  return (
    <Ctx value={{ data, summary, actions: live, demo: !actions, dialog, open, toast, act, color }}>{children}</Ctx>
  );
}
