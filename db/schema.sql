-- โครงสร้างฐานข้อมูล (PostgreSQL: Neon / Supabase / เครื่องตัวเอง)
-- รันซ้ำได้ ไม่ทับข้อมูลเดิม

-- สินทรัพย์ที่ติดตาม 1 แถวต่อ 1 ตัว
create table if not exists assets (
  id           integer generated always as identity primary key,
  symbol       text not null unique check (symbol = upper(symbol) and symbol <> ''),
  name         text not null,
  type         text not null check (type in ('etf','stock','crypto','gold','fund','cash','other')),
  currency     text not null default 'USD' check (currency in ('USD','THB')),
  quote_symbol text,                       -- ชื่อย่อใน Yahoo Finance; null = กรอกราคาเอง
  note         text not null default '',
  created_at   timestamptz not null default now()
);

-- การซื้อแต่ละครั้ง เก็บเฉพาะข้อเท็จจริง กำไร/ขาดทุนคำนวณตอนอ่านเสมอ
create table if not exists purchases (
  id         integer generated always as identity primary key,
  asset_id   integer not null references assets(id) on delete restrict,
  bought_on  date not null,
  paid_thb   numeric(18,2)  not null check (paid_thb > 0),
  units      numeric(28,10) not null check (units > 0),
  price      numeric(20,6)  not null check (price > 0),   -- ต่อหน่วย ในสกุลของ asset
  fx_rate    numeric(12,6)  not null check (fx_rate > 0), -- บาทต่อ 1 หน่วยสกุลของ asset (THB = 1)
  note       text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists purchases_asset_date on purchases (asset_id, bought_on desc);

-- ราคาต่อหน่วย วันละ 1 แถวต่อ asset (ราคาปัจจุบัน = แถวล่าสุด และสะสมไว้ทำกราฟย้อนหลังได้)
create table if not exists prices (
  asset_id   integer not null references assets(id) on delete cascade,
  price_on   date not null,
  price      numeric(20,6) not null check (price > 0),
  source     text not null check (source in ('auto','manual')),
  updated_at timestamptz not null default now(),
  primary key (asset_id, price_on)
);

-- อัตราแลกเปลี่ยน บาทต่อ 1 ดอลลาร์ วันละ 1 แถว
create table if not exists fx_rates (
  rate_on    date primary key,
  usd_thb    numeric(12,6) not null check (usd_thb > 0),
  source     text not null check (source in ('auto','manual')),
  updated_at timestamptz not null default now()
);
