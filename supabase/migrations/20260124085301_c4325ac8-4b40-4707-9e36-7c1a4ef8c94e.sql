-- Contract forms (requested -> 작성/서명 -> PDF 보관)

-- 1) shared updated_at trigger helper
create or replace function public.update_updated_at_column()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2) status enum
do $$
begin
  if not exists (select 1 from pg_type where typname = 'contract_form_status') then
    create type public.contract_form_status as enum ('requested','in_progress','submitted','finalized');
  end if;
end $$;

-- 3) main table
create table if not exists public.employment_contract_forms (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  owner_id uuid not null,
  worker_id uuid not null,
  status public.contract_form_status not null default 'requested',
  payload jsonb not null default '{}'::jsonb,
  worker_signature_path text null,
  worker_signed_at timestamp with time zone null,
  pdf_path text null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  unique (business_id, worker_id)
);

create index if not exists idx_employment_contract_forms_business on public.employment_contract_forms (business_id);
create index if not exists idx_employment_contract_forms_worker on public.employment_contract_forms (worker_id);

drop trigger if exists update_employment_contract_forms_updated_at on public.employment_contract_forms;
create trigger update_employment_contract_forms_updated_at
before update on public.employment_contract_forms
for each row
execute function public.update_updated_at_column();

-- 4) RLS
alter table public.employment_contract_forms enable row level security;

-- owners: full access within their businesses
create policy "Owners can view contract forms for their businesses"
on public.employment_contract_forms
for select
using (
  exists (
    select 1 from public.businesses b
    where b.id = employment_contract_forms.business_id
      and b.owner_id = auth.uid()
  )
);

create policy "Owners can insert contract forms for their businesses"
on public.employment_contract_forms
for insert
with check (
  owner_id = auth.uid()
  and exists (
    select 1 from public.businesses b
    where b.id = employment_contract_forms.business_id
      and b.owner_id = auth.uid()
  )
);

create policy "Owners can update contract forms for their businesses"
on public.employment_contract_forms
for update
using (
  exists (
    select 1 from public.businesses b
    where b.id = employment_contract_forms.business_id
      and b.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.businesses b
    where b.id = employment_contract_forms.business_id
      and b.owner_id = auth.uid()
  )
);

create policy "Owners can delete contract forms for their businesses"
on public.employment_contract_forms
for delete
using (
  exists (
    select 1 from public.businesses b
    where b.id = employment_contract_forms.business_id
      and b.owner_id = auth.uid()
  )
);

-- workers: view own + update while drafting
create policy "Workers can view their own contract forms"
on public.employment_contract_forms
for select
using (auth.uid() = worker_id);

create policy "Workers can update their own contract forms while drafting"
on public.employment_contract_forms
for update
using (
  auth.uid() = worker_id
  and status in ('requested','in_progress')
)
with check (
  auth.uid() = worker_id
);

-- 5) Storage bucket for PDFs & signatures
insert into storage.buckets (id, name, public)
values ('contracts', 'contracts', false)
on conflict (id) do nothing;

-- Storage policies: object path pattern: contracts/{businessId}/{contractId}/...
-- We authorize based on contractId (3rd folder) and contract ownership.

create policy "Contracts files are readable by contract owner/worker"
on storage.objects
for select
using (
  bucket_id = 'contracts'
  and exists (
    select 1
    from public.employment_contract_forms cf
    where cf.id::text = (storage.foldername(name))[3]
      and (cf.owner_id = auth.uid() or cf.worker_id = auth.uid())
  )
);

create policy "Contracts files are insertable by contract owner/worker"
on storage.objects
for insert
with check (
  bucket_id = 'contracts'
  and exists (
    select 1
    from public.employment_contract_forms cf
    where cf.id::text = (storage.foldername(name))[3]
      and (cf.owner_id = auth.uid() or cf.worker_id = auth.uid())
  )
);

create policy "Contracts files are updatable by contract owner/worker"
on storage.objects
for update
using (
  bucket_id = 'contracts'
  and exists (
    select 1
    from public.employment_contract_forms cf
    where cf.id::text = (storage.foldername(name))[3]
      and (cf.owner_id = auth.uid() or cf.worker_id = auth.uid())
  )
)
with check (
  bucket_id = 'contracts'
  and exists (
    select 1
    from public.employment_contract_forms cf
    where cf.id::text = (storage.foldername(name))[3]
      and (cf.owner_id = auth.uid() or cf.worker_id = auth.uid())
  )
);

create policy "Contracts files are deletable by contract owner/worker"
on storage.objects
for delete
using (
  bucket_id = 'contracts'
  and exists (
    select 1
    from public.employment_contract_forms cf
    where cf.id::text = (storage.foldername(name))[3]
      and (cf.owner_id = auth.uid() or cf.worker_id = auth.uid())
  )
);
