-- Migration: Admin math, affiliate commission idempotency, attribution, and paginated admin lookups
-- Run in Supabase SQL Editor (Dashboard -> SQL Editor -> New query)
-- Safe to re-run (idempotent).

-- 1. Profile plan amount + web referral + first/last touch attribution columns
alter table public.profiles
  add column if not exists plan_amount_cents integer,
  add column if not exists referred_by_code text,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_term text,
  add column if not exists fbclid text,
  add column if not exists initial_referrer text,
  add column if not exists last_utm_source text,
  add column if not exists last_utm_medium text,
  add column if not exists last_utm_campaign text,
  add column if not exists last_utm_content text,
  add column if not exists last_utm_term text,
  add column if not exists last_fbclid text,
  add column if not exists last_referrer text;

comment on column public.profiles.plan_amount_cents is
  'Recurring Stripe subscription price in cents (e.g. 5500 for $55/mo, 59000 for $590/yr). Divide by 12 when billing_interval = ''annual''.';

-- 2. Commission ledger idempotency + payout breakdown fields
alter table public.commission_ledger
  add column if not exists stripe_invoice_id text,
  add column if not exists kind text default 'direct',
  add column if not exists source_affiliate_id uuid,
  add column if not exists created_at timestamptz default now(),
  add column if not exists paid_out_at timestamptz;

-- Allow both a direct commission and a master override for the same Stripe invoice,
-- while blocking duplicate inserts if Stripe retries the same invoice.paid webhook.
create unique index if not exists commission_ledger_invoice_aff_kind_idx
  on public.commission_ledger (stripe_invoice_id, affiliate_id, coalesce(kind, 'direct'))
  where stripe_invoice_id is not null;

create index if not exists commission_ledger_unpaid_idx
  on public.commission_ledger (paid_out, period);

-- 3. Default new affiliates to flat 30% direct rate (keeps explicit custom overrides)
alter table public.affiliates
  alter column commission_rate set default 0.30;

-- Normalize master override rate to 15% of gross for existing masters whose rate was null/0
update public.affiliates
  set override_rate = 0.15
  where is_master = true and (override_rate is null or override_rate = 0);

-- 4. Paginated server-side admin RPCs (removes auth.admin.listUsers 1,000-user cap)
create or replace function public.admin_lookup_user_by_email(p_email text)
returns table (
  id uuid,
  email text,
  subscription_status text
)
language sql
security definer
set search_path = public, auth
as $$
  select
    u.id,
    u.email::text,
    p.subscription_status
  from auth.users u
  left join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(p_email))
  limit 1;
$$;

create or replace function public.admin_list_photographers(
  p_search text default null,
  p_limit integer default 100,
  p_offset integer default 0
)
returns table (
  id uuid,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  display_name text,
  subscription_status text,
  trial_ends_at timestamptz,
  stripe_subscription_id text,
  billing_interval text,
  utm_source text,
  referred_by_code text,
  total_count bigint
)
language sql
security definer
set search_path = public, auth
as $$
  with filtered as (
    select
      p.id,
      u.email::text as email,
      u.created_at,
      u.last_sign_in_at,
      p.display_name,
      p.subscription_status,
      p.trial_ends_at,
      p.stripe_subscription_id,
      p.billing_interval,
      p.utm_source,
      p.referred_by_code
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.account_type = 'photographer'
      and (
        p_search is null
        or trim(p_search) = ''
        or u.email ilike '%' || trim(p_search) || '%'
        or coalesce(p.display_name, '') ilike '%' || trim(p_search) || '%'
      )
  )
  select
    f.*,
    count(*) over () as total_count
  from filtered f
  order by f.created_at desc
  limit greatest(1, least(coalesce(p_limit, 100), 500))
  offset greatest(0, coalesce(p_offset, 0));
$$;

create or replace function public.admin_list_affiliates_meta(p_ids uuid[])
returns table (
  id uuid,
  email text,
  phone text,
  social_handle text,
  followers text,
  best_reach text
)
language sql
security definer
set search_path = public, auth
as $$
  select
    u.id,
    u.email::text,
    nullif(trim(coalesce(u.raw_user_meta_data->>'phone', '')), ''),
    nullif(trim(coalesce(u.raw_user_meta_data->>'social_handle', '')), ''),
    nullif(trim(coalesce(u.raw_user_meta_data->>'followers', '')), ''),
    nullif(trim(coalesce(u.raw_user_meta_data->>'best_reach', '')), '')
  from auth.users u
  where u.id = any(p_ids);
$$;

revoke all on function public.admin_lookup_user_by_email(text) from public, anon, authenticated;
revoke all on function public.admin_list_photographers(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_list_affiliates_meta(uuid[]) from public, anon, authenticated;

grant execute on function public.admin_lookup_user_by_email(text) to service_role;
grant execute on function public.admin_list_photographers(text, integer, integer) to service_role;
grant execute on function public.admin_list_affiliates_meta(uuid[]) to service_role;
