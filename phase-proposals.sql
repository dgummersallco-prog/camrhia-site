-- Run in the Supabase SQL Editor
create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  number integer not null default 1,
  token uuid not null unique default gen_random_uuid(),
  title text,
  note text,
  packages jsonb not null default '[]'::jsonb,
  selected_package jsonb,
  contract_body text,
  plan jsonb not null default '{"type":"full"}'::jsonb,
  due_date date,
  expires_at date,
  status text not null default 'draft',
  sent_at timestamptz,
  accepted_at timestamptz,
  signer_name text,
  invoice_id uuid references public.invoices(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists proposals_owner_idx on public.proposals (owner_id, number desc);
create index if not exists proposals_token_idx on public.proposals (token);

alter table public.proposals enable row level security;

drop policy if exists "proposals_owner_all" on public.proposals;
create policy "proposals_owner_all" on public.proposals
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
