# TablePulse — Multi-Tenant QR Table Ordering & Restaurant SaaS

TablePulse is a centralized multi-tenant Restaurant SaaS platform built with **React, TypeScript, Vite, Tailwind CSS, Framer Motion, and Supabase**.

## Architecture

1. **Public SaaS Website (`/`)**: Product showcase, monthly subscription plans, Partner Login, and Restaurant Registration (new signups start in `pending` status).
2. **Customer Table QR App (`?view=table&r=<slug>&t=<tableNumber>`)**: Mobile-first, zero-app-download experience scoped strictly to the scanned restaurant and table:
   - Branded digital menu with search, categories, variations, and add-ons
   - Real-time order tracking (`pending -> accepted -> cooking -> ready -> served`)
   - Call Waiter bell & Quick Ask requests (water, tissues, cutlery, clean table)
   - 1-Tap Guest Wi-Fi QR & password copy
   - Live Bill & Exact/Split QR payment submission (enforces outstanding balance cap) + screenshot proof upload
3. **Restaurant Operating System (`?view=dashboard`)**: Authenticated Partner Portal with Guided Setup Progress, Overview KPIs, Live Orders, Kitchen Display System (KDS), Tables & QR Generator, Menu Manager, Payment Verification, Service Bells, Staff Roles, Analytics, and Settings.
4. **Master Admin OS (`?portal=master-ctrl`)**: Independent platform administration portal with MRR tracking, restaurant approval/pause/reactivation, plan pricing, audit logs, and platform settings.

---

## Database Setup (Supabase)

1. Create a new Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run the migrations in `supabase/migrations/` in exact order:
   1. `001_schema.sql` — Tables, foreign keys, constraints, indexes, and default plans
   2. `002_functions_triggers.sql` — RLS helper functions, order number generator, overpayment guard trigger, and payment application trigger
   3. `003_rls_and_storage.sql` — Row Level Security policies and Realtime publication
   4. `004_storage_buckets.sql` — `restaurant-assets` and `payment-proofs` storage buckets
3. Create your Master Admin user in **Supabase Auth → Users**, then insert their `user_id` and `email` into `public.platform_admins`:
   ```sql
   insert into public.platform_admins (user_id, email, role)
   values ('<AUTH_USER_UUID>', '<ADMIN_EMAIL>', 'master_admin');
   ```

---

## Local Development

```bash
npm install
cp .env.example .env
# Fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env
npm run dev
```

### Tests & Production Build

```bash
node --test tests/domainRules.test.mjs
npm run build
```

---

## Vercel Deployment

1. Import the `tablepulse-saas` GitHub repository in **Vercel**.
2. Framework Preset: **Vite** (`vercel.json` is pre-configured).
3. Add Environment Variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy.
