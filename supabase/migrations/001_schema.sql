-- TablePulse Multi-Tenant SaaS Database Schema
-- Run in Supabase SQL Editor (001 -> 002 -> 003)

create extension if not exists "pgcrypto";

-- 1. Subscription Plans
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  price_pkr integer not null check (price_pkr >= 0),
  max_tables integer not null check (max_tables > 0),
  features jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Restaurants (Tenants)
create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  owner_id uuid references auth.users(id) on delete set null,
  owner_name text not null,
  owner_email text not null,
  phone text not null default '',
  address text not null default '',
  tagline text not null default '',
  logo_url text not null default '',
  logo_emoji text not null default '🍽️',
  theme_id text not null default 'ember',
  brand_color text not null default '#f59e0b',
  plan_id uuid references public.subscription_plans(id),
  subscription_status text not null default 'pending'
    check (subscription_status in ('pending', 'active', 'paused', 'rejected')),
  next_billing_date date not null default (current_date + interval '30 days')::date,
  wifi_ssid text not null default '',
  wifi_password text not null default '',
  payment_method_label text not null default 'Raast / JazzCash',
  payment_account text not null default '',
  raast_id text not null default '',
  tax_rate numeric(5,2) not null default 0 check (tax_rate >= 0 and tax_rate <= 50),
  service_charge_rate numeric(5,2) not null default 0 check (service_charge_rate >= 0 and service_charge_rate <= 50),
  sound_notifications boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_restaurants_slug on public.restaurants(slug);
create index if not exists idx_restaurants_status on public.restaurants(subscription_status);
create index if not exists idx_restaurants_owner on public.restaurants(owner_id);

-- 3. Restaurant Staff & Roles
create table if not exists public.restaurant_staff (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  full_name text not null,
  role text not null check (role in ('owner', 'manager', 'cashier', 'kitchen', 'waiter')),
  permissions jsonb not null default '{"orders":true,"kitchen":true,"payments":false,"menu":false,"settings":false}'::jsonb,
  status text not null default 'invited' check (status in ('invited', 'active', 'removed')),
  created_at timestamptz not null default now(),
  unique (restaurant_id, email)
);

create index if not exists idx_staff_restaurant on public.restaurant_staff(restaurant_id);
create index if not exists idx_staff_user on public.restaurant_staff(user_id);

-- 4. Menu Categories
create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_categories_restaurant on public.menu_categories(restaurant_id);

-- 5. Menu Items
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid references public.menu_categories(id) on delete set null,
  name text not null,
  description text not null default '',
  price_pkr integer not null check (price_pkr >= 0),
  prep_minutes integer not null default 10 check (prep_minutes > 0),
  image_url text not null default '',
  emoji text not null default '🍽️',
  badge text not null default '',
  variations jsonb not null default '[]'::jsonb,
  addons jsonb not null default '[]'::jsonb,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_menu_items_restaurant on public.menu_items(restaurant_id);
create index if not exists idx_menu_items_category on public.menu_items(category_id);

-- 6. Restaurant Tables
create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number integer not null check (table_number > 0),
  label text not null default '',
  seats integer not null default 4 check (seats > 0),
  is_active boolean not null default true,
  qr_token text not null default encode(gen_random_bytes(8), 'hex'),
  created_at timestamptz not null default now(),
  unique (restaurant_id, table_number)
);

create index if not exists idx_tables_restaurant on public.restaurant_tables(restaurant_id);

-- 7. Orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null default '',
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid references public.restaurant_tables(id) on delete set null,
  table_number integer not null check (table_number > 0),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'cooking', 'ready', 'served', 'rejected')),
  subtotal_pkr integer not null check (subtotal_pkr >= 0),
  tax_pkr integer not null default 0 check (tax_pkr >= 0),
  service_charge_pkr integer not null default 0 check (service_charge_pkr >= 0),
  total_pkr integer not null check (total_pkr >= 0),
  paid_pkr integer not null default 0 check (paid_pkr >= 0),
  special_instructions text not null default '',
  priority text not null default 'normal' check (priority in ('normal', 'rush')),
  accepted_at timestamptz,
  cooking_started_at timestamptz,
  ready_at timestamptz,
  served_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_restaurant_created on public.orders(restaurant_id, created_at desc);
create index if not exists idx_orders_table_status on public.orders(restaurant_id, table_number, status);

-- 8. Order Items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  name text not null,
  unit_price_pkr integer not null check (unit_price_pkr >= 0),
  quantity integer not null check (quantity > 0),
  selected_variation text not null default '',
  selected_addons jsonb not null default '[]'::jsonb,
  line_total_pkr integer not null check (line_total_pkr >= 0)
);

create index if not exists idx_order_items_order on public.order_items(order_id);

-- 9. Service Requests (Call Waiter, Water, Tissues, Cutlery, Clean Table)
create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number integer not null check (table_number > 0),
  request_type text not null check (request_type in ('waiter', 'water', 'tissues', 'cutlery', 'clean')),
  message text not null,
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  acknowledged_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz
);

create index if not exists idx_service_requests_rest on public.service_requests(restaurant_id, status, created_at desc);

-- 10. Payment Submissions
create table if not exists public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number integer not null check (table_number > 0),
  amount_pkr integer not null check (amount_pkr > 0),
  split_mode text not null default 'full' check (split_mode in ('full', 'equal', 'custom')),
  trx_id text not null default '',
  screenshot_url text not null default '',
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  rejection_reason text not null default '',
  verified_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  verified_at timestamptz
);

create index if not exists idx_payments_rest on public.payment_submissions(restaurant_id, status, created_at desc);

-- 11. Platform Master Admins (Server-side authorization table)
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  role text not null default 'master_admin',
  created_at timestamptz not null default now()
);

-- 12. Master Admin Audit Logs
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_restaurant_id uuid references public.restaurants(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.admin_audit_logs(created_at desc);

-- 13. Subscription Payment Records
create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  plan_id uuid references public.subscription_plans(id),
  amount_pkr integer not null check (amount_pkr >= 0),
  billing_period text not null,
  status text not null default 'paid' check (status in ('paid', 'pending', 'failed')),
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 14. Platform Settings
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  platform_name text not null default 'TablePulse',
  support_email text not null default 'support@tablepulse.pk',
  support_phone text not null default '+92-300-0000000',
  auto_approve_restaurants boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Seed default plans & settings
insert into public.subscription_plans (slug, name, price_pkr, max_tables, features)
values
  ('starter', 'Starter', 3500, 10, '["Up to 10 Table QRs","Live Counter & KDS","Waiter Bell & Wi-Fi QR","Manual Bill Verification"]'::jsonb),
  ('pro', 'Pro Growth', 6500, 30, '["Up to 30 Table QRs","Custom Brand Theme & Logo","Split & Exact Bill QR","Staff Roles & Sales Analytics"]'::jsonb),
  ('enterprise', 'Flagship', 12000, 150, '["Up to 150 Tables","Multi-Staff Permissions","Priority KDS & Timers","Dedicated Support"]'::jsonb)
on conflict (slug) do nothing;

insert into public.platform_settings (id, platform_name)
values (1, 'TablePulse')
on conflict (id) do nothing;
