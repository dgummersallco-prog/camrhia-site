-- Run in the Supabase SQL Editor
-- Expenses & Mileage

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  wedding_id uuid references public.weddings(id) on delete set null,
  expense_date date not null,
  category text not null,
  description text not null,
  vendor text,
  amount numeric(10,2) not null,
  tax_deductible boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.mileage_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  wedding_id uuid references public.weddings(id) on delete set null,
  trip_date date not null,
  purpose text not null,
  origin text,
  destination text,
  miles numeric(8,2) not null,
  round_trip boolean not null default false,
  rate_per_mile numeric(6,3) not null default 0.700,
  deduction numeric(10,2) not null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists expenses_owner_date_idx on public.expenses (owner_id, expense_date desc);
create index if not exists mileage_logs_owner_date_idx on public.mileage_logs (owner_id, trip_date desc);

alter table public.expenses enable row level security;
alter table public.mileage_logs enable row level security;

drop policy if exists "expenses_owner_all" on public.expenses;
create policy "expenses_owner_all" on public.expenses
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "mileage_logs_owner_all" on public.mileage_logs;
create policy "mileage_logs_owner_all" on public.mileage_logs
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
