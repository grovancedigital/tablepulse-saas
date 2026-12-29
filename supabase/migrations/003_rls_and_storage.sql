-- TablePulse Row Level Security (RLS) & Realtime Setup

alter table public.subscription_plans enable row level security;
alter table public.restaurants enable row level security;
alter table public.restaurant_staff enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.service_requests enable row level security;
alter table public.payment_submissions enable row level security;
alter table public.platform_admins enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.subscription_payments enable row level security;
alter table public.platform_settings enable row level security;

-- Subscription Plans: Public read active plans; Master Admin full access
create policy "Public read active plans" on public.subscription_plans
for select using (is_active = true or public.is_platform_admin());

create policy "Master admin manage plans" on public.subscription_plans
for all using (public.is_platform_admin()) with check (public.is_platform_admin());

-- Restaurants:
-- Public can read active restaurants for QR menu
create policy "Public read active restaurants" on public.restaurants
for select using (
  subscription_status = 'active'
  or owner_id = auth.uid()
  or public.is_restaurant_member(id)
  or public.is_platform_admin()
);

-- Authenticated user can register their own restaurant (status forced to pending)
create policy "Owner register restaurant" on public.restaurants
for insert with check (
  auth.uid() = owner_id
  and subscription_status = 'pending'
);

-- Owner or Master Admin can update
create policy "Owner or admin update restaurant" on public.restaurants
for update using (
  owner_id = auth.uid()
  or public.is_platform_admin()
);

-- Staff: Only restaurant members or Master Admin
create policy "Members read staff" on public.restaurant_staff
for select using (public.is_restaurant_member(restaurant_id) or public.is_platform_admin());

create policy "Owner manage staff" on public.restaurant_staff
for all using (
  exists (select 1 from public.restaurants where id = restaurant_id and owner_id = auth.uid())
  or public.is_platform_admin()
);

-- Menu Categories & Items: Public read for active restaurants; members manage own
create policy "Read categories" on public.menu_categories
for select using (
  exists (select 1 from public.restaurants where id = restaurant_id and subscription_status = 'active')
  or public.is_restaurant_member(restaurant_id)
  or public.is_platform_admin()
);

create policy "Members manage categories" on public.menu_categories
for all using (public.is_restaurant_member(restaurant_id))
with check (public.is_restaurant_member(restaurant_id));

create policy "Read menu items" on public.menu_items
for select using (
  exists (select 1 from public.restaurants where id = restaurant_id and subscription_status = 'active')
  or public.is_restaurant_member(restaurant_id)
  or public.is_platform_admin()
);

create policy "Members manage menu items" on public.menu_items
for all using (public.is_restaurant_member(restaurant_id))
with check (public.is_restaurant_member(restaurant_id));

-- Tables: Public read active tables for active restaurants; members manage own
create policy "Read tables" on public.restaurant_tables
for select using (
  (is_active = true and exists (select 1 from public.restaurants where id = restaurant_id and subscription_status = 'active'))
  or public.is_restaurant_member(restaurant_id)
  or public.is_platform_admin()
);

create policy "Members manage tables" on public.restaurant_tables
for all using (public.is_restaurant_member(restaurant_id))
with check (public.is_restaurant_member(restaurant_id));

-- Orders: Customer can create/read for active restaurant; members manage own
create policy "Public create order for active restaurant" on public.orders
for insert with check (
  exists (
    select 1 from public.restaurants r
    join public.restaurant_tables t on t.restaurant_id = r.id
    where r.id = restaurant_id
      and r.subscription_status = 'active'
      and t.table_number = table_number
      and t.is_active = true
  )
);

create policy "Read orders" on public.orders
for select using (
  public.is_restaurant_member(restaurant_id)
  or public.is_platform_admin()
  or exists (select 1 from public.restaurants where id = restaurant_id and subscription_status = 'active')
);

create policy "Members update orders" on public.orders
for update using (public.is_restaurant_member(restaurant_id));

-- Order Items
create policy "Create order items" on public.order_items
for insert with check (
  exists (
    select 1 from public.orders o
    join public.restaurants r on r.id = o.restaurant_id
    where o.id = order_id and r.subscription_status = 'active'
  )
);

create policy "Read order items" on public.order_items
for select using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and (
      public.is_restaurant_member(o.restaurant_id)
      or public.is_platform_admin()
      or exists (select 1 from public.restaurants r where r.id = o.restaurant_id and r.subscription_status = 'active')
    )
  )
);

-- Service Requests
create policy "Customer create service request" on public.service_requests
for insert with check (
  exists (select 1 from public.restaurants where id = restaurant_id and subscription_status = 'active')
);

create policy "Members manage service requests" on public.service_requests
for all using (public.is_restaurant_member(restaurant_id));

create policy "Public read own table service requests" on public.service_requests
for select using (
  exists (select 1 from public.restaurants where id = restaurant_id and subscription_status = 'active')
);

-- Payment Submissions
create policy "Customer submit payment" on public.payment_submissions
for insert with check (
  exists (select 1 from public.restaurants where id = restaurant_id and subscription_status = 'active')
);

create policy "Read payments" on public.payment_submissions
for select using (
  public.is_restaurant_member(restaurant_id)
  or public.is_platform_admin()
  or exists (select 1 from public.restaurants where id = restaurant_id and subscription_status = 'active')
);

create policy "Members verify payments" on public.payment_submissions
for update using (public.is_restaurant_member(restaurant_id));

-- Master Admin only tables
create policy "Admins read platform_admins" on public.platform_admins
for select using (auth.uid() = user_id or public.is_platform_admin());

create policy "Admins manage audit logs" on public.admin_audit_logs
for all using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy "Admins manage subscription payments" on public.subscription_payments
for all using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy "Read platform settings" on public.platform_settings
for select using (true);

create policy "Admins update platform settings" on public.platform_settings
for update using (public.is_platform_admin());

-- Enable Realtime on live operational tables
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.service_requests;
alter publication supabase_realtime add table public.payment_submissions;
alter publication supabase_realtime add table public.restaurants;
