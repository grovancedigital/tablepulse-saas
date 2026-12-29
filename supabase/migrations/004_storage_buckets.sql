-- Storage Buckets & Policies for TablePulse

insert into storage.buckets (id, name, public)
values ('restaurant-assets', 'restaurant-assets', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', true)
on conflict (id) do nothing;

create policy "Public read restaurant assets"
on storage.objects for select
using (bucket_id in ('restaurant-assets', 'payment-proofs'));

create policy "Authenticated upload restaurant assets"
on storage.objects for insert
with check (
  bucket_id = 'restaurant-assets'
  and auth.role() = 'authenticated'
);

create policy "Customers upload payment proofs"
on storage.objects for insert
with check (bucket_id = 'payment-proofs');
