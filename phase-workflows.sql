-- ============================================================================
-- RUN THIS IN THE SUPABASE SQL EDITOR
-- Camrhia Client Workflow Features (idempotent — safe to run more than once)
-- Covers:
--   1. Automated workflows per session type (workflow_templates, workflow_runs)
--   2. Lead pipeline & proposal view/follow-up tracking
--   3. Single client portal (prep_guide column on weddings)
--   4. Gallery sneak peeks, expiry reminders & print/digital store
--   5. Rebooking (review/referral, anniversary & mini/holiday invites)
-- ============================================================================

-- ── 1. Automated workflows per session type ──────────────────────────────────

create table if not exists public.workflow_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_type text not null,
  step_key text not null,
  enabled boolean not null default true,
  offset_days integer not null default 0,
  subject text not null,
  body text not null,
  updated_at timestamptz not null default now(),
  unique (owner_id, session_type, step_key)
);

create index if not exists workflow_templates_owner_type_idx
  on public.workflow_templates (owner_id, session_type);

alter table public.workflow_templates enable row level security;

drop policy if exists "workflow_templates_owner_all" on public.workflow_templates;
create policy "workflow_templates_owner_all" on public.workflow_templates
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create table if not exists public.workflow_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  step_key text not null,
  trigger_event text not null default 'booked',
  status text not null default 'scheduled', -- scheduled | processing | sent | skipped | failed
  scheduled_for timestamptz not null,
  sent_at timestamptz,
  subject text not null default '',
  body text not null default '',
  error text,
  created_at timestamptz not null default now(),
  unique (wedding_id, step_key)
);

create index if not exists workflow_runs_due_idx
  on public.workflow_runs (status, scheduled_for)
  where status = 'scheduled';

create index if not exists workflow_runs_wedding_idx
  on public.workflow_runs (wedding_id, scheduled_for asc);

alter table public.workflow_runs enable row level security;

drop policy if exists "workflow_runs_owner_all" on public.workflow_runs;
create policy "workflow_runs_owner_all" on public.workflow_runs
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ── 2. Lead pipeline & proposal view/follow-up tracking ──────────────────────

alter table public.proposals add column if not exists viewed_at timestamptz;
alter table public.proposals add column if not exists view_count integer not null default 0;
alter table public.proposals add column if not exists followup_sent_at timestamptz;
alter table public.proposals add column if not exists followup_skipped_at timestamptz;

alter table public.weddings add column if not exists pipeline_stage text;
alter table public.weddings add column if not exists first_response_at timestamptz;
alter table public.weddings add column if not exists prep_guide text;

create index if not exists proposals_followup_idx
  on public.proposals (status, sent_at)
  where status in ('sent', 'viewed') and followup_sent_at is null;

create table if not exists public.pipeline_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  auto_followup_enabled boolean not null default true,
  followup_days integer not null default 2,
  followup_subject text not null default 'Checking in on your proposal, {client_first_name}',
  followup_body text not null default E'Hi {client_first_name},\n\nJust wanted to check in on the proposal I sent over from {studio_name}. Happy to answer any questions or adjust a package so it fits what you have in mind.\n\nYou can view it anytime using the button below.\n\nWarmly,\n{photographer_name}',
  updated_at timestamptz not null default now()
);

alter table public.pipeline_settings enable row level security;

drop policy if exists "pipeline_settings_owner_all" on public.pipeline_settings;
create policy "pipeline_settings_owner_all" on public.pipeline_settings
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ── 3. Gallery sneak peeks, expiry reminders & print/digital store ───────────

alter table public.galleries add column if not exists sneak_peek_photo_ids jsonb not null default '[]'::jsonb;
alter table public.galleries add column if not exists sneak_peek_sent_at timestamptz;
alter table public.galleries add column if not exists expiry_reminder_days integer not null default 7;
alter table public.galleries add column if not exists expiry_reminder_sent_at timestamptz;
alter table public.galleries add column if not exists store_enabled boolean not null default false;
alter table public.galleries add column if not exists store_prices jsonb;

create index if not exists galleries_expiry_reminder_idx
  on public.galleries (status, expires_at)
  where status = 'published' and expires_at is not null and expiry_reminder_sent_at is null;

create table if not exists public.gallery_price_lists (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.gallery_price_lists enable row level security;

drop policy if exists "gallery_price_lists_owner_all" on public.gallery_price_lists;
create policy "gallery_price_lists_owner_all" on public.gallery_price_lists
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create table if not exists public.gallery_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  wedding_id uuid references public.weddings(id) on delete set null,
  buyer_name text not null,
  buyer_email text not null,
  items jsonb not null default '[]'::jsonb,
  total_cents integer not null default 0,
  currency text not null default 'usd',
  status text not null default 'pending', -- pending | paid | fulfilled | canceled
  shipping_address jsonb,
  note text,
  stripe_session_id text unique,
  stripe_payment_intent text,
  fulfilled_at timestamptz,
  download_token text unique,
  download_expires_at timestamptz,
  downloads_sent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.gallery_orders add column if not exists download_token text unique;
alter table public.gallery_orders add column if not exists download_expires_at timestamptz;
alter table public.gallery_orders add column if not exists downloads_sent_at timestamptz;

create index if not exists gallery_orders_owner_idx
  on public.gallery_orders (owner_id, created_at desc);

create index if not exists gallery_orders_gallery_idx
  on public.gallery_orders (gallery_id, created_at desc);

alter table public.gallery_orders enable row level security;

drop policy if exists "gallery_orders_owner_all" on public.gallery_orders;
create policy "gallery_orders_owner_all" on public.gallery_orders
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ── 4. Rebooking: review/referral, anniversary & mini/holiday invites ────────

create table if not exists public.rebooking_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  review_referral_enabled boolean not null default true,
  review_referral_days integer not null default 3,
  review_referral_subject text not null default 'How did we do, {client_first_name}?',
  review_referral_body text not null default E'Hi {client_first_name},\n\nI hope you are loving your photos from {studio_name}! If you have 60 seconds, a quick review means the world to a small studio like mine.\n\nAnd if you know anyone looking for photos this year, feel free to pass my link along — I would love to take care of them the same way.\n\nWith gratitude,\n{photographer_name}',
  referral_reward_text text,
  anniversary_enabled boolean not null default true,
  anniversary_days_before integer not null default 30,
  anniversary_subject text not null default 'Almost a year since your session, {client_first_name}!',
  anniversary_body text not null default E'Hi {client_first_name},\n\nIt is hard to believe it has almost been a year since your {session_type} session with {studio_name}! If you would love updated photos this season, I would be thrilled to save a spot for you.\n\nJust reply or tap below to grab a date before my calendar fills up.\n\nWarmly,\n{photographer_name}',
  mini_invite_enabled boolean not null default true,
  mini_invite_subject text not null default 'Early access: new mini-sessions are open',
  mini_invite_body text not null default E'Hi {client_first_name},\n\nAs a past client of {studio_name}, you get first pick of my new mini-session dates before I post them publicly. Spots are limited and usually go fast.\n\nTap below to claim your time.\n\nSee you soon,\n{photographer_name}',
  holiday_invite_enabled boolean not null default false,
  holiday_invite_subject text not null default 'Holiday photo spots are open, {client_first_name}',
  holiday_invite_body text not null default E'Hi {client_first_name},\n\nHoliday sessions with {studio_name} are officially open for booking, and I wanted past clients to get the first look. Grab a cozy spot now so your cards and gifts are ready without the rush.\n\nWarmly,\n{photographer_name}',
  updated_at timestamptz not null default now()
);

alter table public.rebooking_settings enable row level security;

drop policy if exists "rebooking_settings_owner_all" on public.rebooking_settings;
create policy "rebooking_settings_owner_all" on public.rebooking_settings
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create table if not exists public.rebooking_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  wedding_id uuid references public.weddings(id) on delete set null,
  client_email text not null,
  kind text not null, -- review_referral | anniversary | mini_invite | holiday_invite
  ref_key text not null, -- year ('2026'), mini id, or campaign key
  sent_at timestamptz not null default now(),
  unique (owner_id, client_email, kind, ref_key)
);

create index if not exists rebooking_logs_owner_idx
  on public.rebooking_logs (owner_id, sent_at desc);

alter table public.rebooking_logs enable row level security;

drop policy if exists "rebooking_logs_owner_all" on public.rebooking_logs;
create policy "rebooking_logs_owner_all" on public.rebooking_logs
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
