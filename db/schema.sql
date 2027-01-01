-- โครงสร้างฐานข้อมูล (PostgreSQL: Neon / Supabase / เครื่องตัวเอง)
-- รันซ้ำได้ ไม่ทับข้อมูลเดิม และรันเองทุกครั้งที่ deploy บน Vercel

-- บัญชีผู้ใช้ รหัสผ่านเก็บเป็น scrypt hash
create table if not exists users (
  id            integer generated always as identity primary key,
  username      text not null unique check (username = lower(username) and username <> ''),
  password_hash text not null,
  created_at    timestamptz not null default now()
);

-- การเข้าสู่ระบบ เก็บเฉพาะ hash ของ token
create table if not exists sessions (
  token_hash text primary key,
  user_id    integer not null references users(id) on delete cascade,
  expires_at timestamptz not null
);

-- นับจำนวนครั้งที่ลองเข้า/สมัคร เพื่อกันการสุ่มรหัส (key = hash ของ IP)
create table if not exists auth_attempts (
  key text not null,
  at  timestamptz not null default now()
);
create index if not exists auth_attempts_key_at on auth_attempts (key, at);

-- สินทรัพย์ที่ติดตาม ของใครของมัน
create table if not exists assets (
  id           integer generated always as identity primary key,
  user_id      integer not null references users(id) on delete cascade,
  symbol       text not null check (symbol = upper(symbol) and symbol <> ''),
  name         text not null,
  type         text not null check (type in ('etf','stock','crypto','gold','fund','cash','other')),
  currency     text not null default 'USD' check (currency in ('USD','THB')),
  quote_symbol text,                       -- ชื่อย่อใน Yahoo Finance; null = กรอกราคาเอง
  note         text not null default '',
  created_at   timestamptz not null default now()
);

-- การซื้อแต่ละครั้ง เก็บเฉพาะข้อเท็จจริง กำไร/ขาดทุนคำนวณตอนอ่านเสมอ (เจ้าของดูจาก asset)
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

-- อัตราแลกเปลี่ยน บาทต่อ 1 ดอลลาร์ วันละ 1 แถวต่อผู้ใช้ (แต่ละคนแก้เองได้)
create table if not exists fx_rates (
  user_id    integer not null references users(id) on delete cascade,
  rate_on    date not null,
  usd_thb    numeric(12,6) not null check (usd_thb > 0),
  source     text not null check (source in ('auto','manual')),
  updated_at timestamptz not null default now()
);

-- อัปเกรดจากรุ่นแรกที่ยังไม่มีบัญชีผู้ใช้: แถวเดิมจะไม่มีเจ้าของ (ไม่มีใครเห็น) จนกว่าจะรัน db:seed
alter table assets add column if not exists user_id integer references users(id) on delete cascade;
alter table assets drop constraint if exists assets_symbol_key;
create unique index if not exists assets_user_symbol on assets (user_id, symbol);
alter table fx_rates add column if not exists user_id integer references users(id) on delete cascade;
alter table fx_rates drop constraint if exists fx_rates_pkey;
create unique index if not exists fx_rates_user_date on fx_rates (user_id, rate_on);
