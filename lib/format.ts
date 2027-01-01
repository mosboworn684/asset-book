const nf = (min: number, max: number) =>
  new Intl.NumberFormat("en-US", { minimumFractionDigits: min, maximumFractionDigits: max });
const two = nf(2, 2);
const unit = nf(0, 7);

export const money = (n: number | null) => (n === null ? "–" : two.format(n));
export const baht = (n: number | null) => (n === null ? "–" : `฿${two.format(n)}`);
export const units = (n: number) => unit.format(n);
const signed = (n: number, s: string) => (Number(s.replace(/[,%]/g, "")) === 0 ? s : (n > 0 ? "+" : "−") + s);
export const gain = (n: number | null) => (n === null ? "–" : signed(n, two.format(Math.abs(n))));
export const percent = (r: number | null) => (r === null ? "–" : signed(r, two.format(Math.abs(r * 100)) + "%"));
export const tone = (n: number | null) => (n === null || Math.abs(n) < 0.005 ? "" : n > 0 ? "up" : "down");

const dateFmt = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
export const thaiDate = (ymd: string) => dateFmt.format(new Date(`${ymd}T00:00:00Z`));

const stampFmt = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  timeZone: "Asia/Bangkok",
});
export const thaiStamp = (iso: string | null) => (iso ? stampFmt.format(new Date(iso)) : "ยังไม่เคยอัปเดต");

/** วันนี้ตามเวลาไทย YYYY-MM-DD */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
