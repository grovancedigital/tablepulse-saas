-- TablePulse Security Helpers, Balance Enforcement & Triggers

-- 1. Check if current authenticated user is a Platform Master Admin
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.platform_admins
    where user_id = auth.uid()
  );
$$;

-- 2. Check if current user is owner or active staff of a given restaurant
create or replace function public.is_restaurant_member(rest_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.restaurants
    where id = rest_id and owner_id = auth.uid()
  )
  or exists (
    select 1 from public.restaurant_staff
    where restaurant_id = rest_id
      and user_id = auth.uid()
      and status = 'active'
  );
$$;

-- 3. Calculate exact outstanding balance for a table
create or replace function public.get_table_outstanding_balance(rest_id uuid, tbl_num integer)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(greatest(total_pkr - paid_pkr, 0)), 0)::integer
  from public.orders
  where restaurant_id = rest_id
    and table_number = tbl_num
    and status <> 'rejected';
$$;

-- 4. Auto-generate readable order_number
create or replace function public.set_order_number()
returns trigger
language plpgsql
as $$
begin
  if new.order_number is null or new.order_number = '' then
    new.order_number := 'ORD-' || upper(substr(replace(new.id::text, '-', ''), 1, 6));
  end if;
  return new;
end;
$$;

drop trigger if exists trg_set_order_number on public.orders;
create trigger trg_set_order_number
before insert on public.orders
for each row execute function public.set_order_number();

-- 5. Enforce customer cannot submit payment exceeding outstanding balance
create or replace function public.enforce_payment_balance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  outstanding integer;
begin
  outstanding := public.get_table_outstanding_balance(new.restaurant_id, new.table_number);
  if outstanding <= 0 then
    raise exception 'No outstanding balance for Table %', new.table_number;
  end if;
  if new.amount_pkr > outstanding then
    raise exception 'Submitted payment (PKR %) exceeds outstanding balance (PKR %)', new.amount_pkr, outstanding;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_payment_balance on public.payment_submissions;
create trigger trg_enforce_payment_balance
before insert on public.payment_submissions
for each row execute function public.enforce_payment_balance();

-- 6. When staff verifies a payment submission, apply amount_pkr to unpaid table orders
create or replace function public.apply_verified_payment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  remaining integer;
  ord record;
  apply_amt integer;
begin
  if new.status = 'verified' and old.status <> 'verified' then
    remaining := new.amount_pkr;
    for ord in
      select id, total_pkr, paid_pkr
      from public.orders
      where restaurant_id = new.restaurant_id
        and table_number = new.table_number
        and status <> 'rejected'
        and paid_pkr < total_pkr
      order by created_at asc
    loop
      exit when remaining <= 0;
      apply_amt := least(remaining, ord.total_pkr - ord.paid_pkr);
      update public.orders
      set paid_pkr = paid_pkr + apply_amt
      where id = ord.id;
      remaining := remaining - apply_amt;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_apply_verified_payment on public.payment_submissions;
create trigger trg_apply_verified_payment
after update on public.payment_submissions
for each row execute function public.apply_verified_payment();
