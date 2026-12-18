create table if not exists companies (
  id text primary key,
  name text not null,
  plan text not null default 'trial',
  credits integer not null default 0 check (credits >= 0),
  period_end timestamptz,
  recurring_ref text,
  recurring_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists users (
  id text primary key,
  email text not null unique,
  name text not null,
  password_hash text not null,
  company_id text not null references companies(id) on delete cascade,
  role text not null check (role in ('owner', 'manager', 'expert')),
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user on sessions(user_id);

create table if not exists invites (
  token_hash text primary key,
  company_id text not null references companies(id) on delete cascade,
  role text not null check (role in ('manager', 'expert')),
  created_by text not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  order_reference text primary key,
  company_id text not null references companies(id) on delete cascade,
  plan text not null,
  amount numeric(12, 2) not null,
  currency text not null default 'UAH',
  method text not null check (method in ('card', 'invoice', 'manual')),
  status text not null check (status in ('pending', 'approved', 'declined', 'refunded')),
  raw jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payments_company on payments(company_id, created_at desc);

create table if not exists usage (
  id bigserial primary key,
  company_id text not null references companies(id) on delete cascade,
  user_id text references users(id) on delete set null,
  kind text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists usage_company on usage(company_id, created_at desc);

create table if not exists lessons (
  id text primary key,
  company_id text not null references companies(id) on delete cascade,
  rule text not null,
  tag text not null,
  report_id text not null default '',
  report_title text not null default '',
  expert text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists lessons_company on lessons(company_id, created_at desc);

alter table users alter column password_hash drop not null;
alter table users add column if not exists google_sub text;
create unique index if not exists users_google_sub on users(google_sub) where google_sub is not null;
alter table users add column if not exists active boolean not null default true;
alter table companies add column if not exists seats integer not null default 2 check (seats >= 1);

create table if not exists lot_unlocks (
  id bigserial primary key,
  company_id text not null references companies(id) on delete cascade,
  keys text[] not null,
  user_id text references users(id) on delete set null,
  analysis_used boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lot_unlocks_company on lot_unlocks(company_id);
create index if not exists lot_unlocks_keys on lot_unlocks using gin(keys);

alter table companies add column if not exists kind text not null default 'team';
alter table companies drop constraint if exists companies_kind_check;
alter table companies add constraint companies_kind_check check (kind in ('team', 'personal', 'guest'));
alter table companies add column if not exists suspended boolean not null default false;
alter table companies add column if not exists suspended_reason text not null default '';
alter table companies add column if not exists settings jsonb not null default '{}'::jsonb;
alter table companies add column if not exists ref_code text;
create unique index if not exists companies_ref_code_key on companies (ref_code);
alter table companies add column if not exists powered_by boolean not null default true;

alter table users drop constraint if exists users_role_check;
update users set role = 'admin' where role = 'owner';
alter table users add constraint users_role_check check (role in ('admin', 'lead', 'manager', 'expert', 'user'));

alter table invites drop constraint if exists invites_role_check;
alter table invites add constraint invites_role_check check (role in ('admin', 'lead', 'manager', 'expert'));

create table if not exists reports (
  id text primary key,
  company_id text not null references companies(id) on delete cascade,
  user_id text references users(id) on delete set null,
  title text not null default '',
  vin text not null default '',
  body jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists reports_company on reports(company_id, created_at desc);
create index if not exists reports_user on reports(user_id, created_at desc);

create table if not exists report_photos (
  report_id text not null references reports(id) on delete cascade,
  idx integer not null,
  data text not null,
  primary key (report_id, idx)
);

create table if not exists audit_log (
  id bigserial primary key,
  company_id text references companies(id) on delete set null,
  user_id text references users(id) on delete set null,
  actor text not null default '',
  role text not null default '',
  action text not null,
  target text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists audit_company on audit_log(company_id, created_at desc);
create index if not exists audit_user on audit_log(user_id, created_at desc);
create index if not exists audit_time on audit_log(created_at desc);
alter table audit_log add column if not exists entity text not null default '';
alter table audit_log add column if not exists entity_id text;
alter table audit_log add column if not exists changes jsonb;
create index if not exists audit_entity on audit_log(company_id, entity, entity_id, created_at desc);

create table if not exists market_cache (
  key text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists password_resets (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists password_resets_user on password_resets(user_id);

create table if not exists teams (
  id text primary key,
  company_id text not null references companies(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
create index if not exists teams_company on teams(company_id);
alter table users add column if not exists team_id text references teams(id) on delete set null;
alter table invites add column if not exists team_id text references teams(id) on delete cascade;
create index if not exists users_team on users(team_id);
alter table invites add column if not exists email text;
create index if not exists invites_email on invites(company_id, email) where used_at is null;

create table if not exists report_files (
  report_id text not null references reports(id) on delete cascade,
  idx integer not null,
  name text not null,
  media_type text not null,
  data text not null,
  created_at timestamptz not null default now(),
  primary key (report_id, idx)
);

create table if not exists clients (
  id text primary key,
  company_id text not null references companies(id) on delete cascade,
  owner_id text references users(id) on delete set null,
  name text not null,
  phone text not null default '',
  email text not null default '',
  messenger text not null default '',
  instagram text not null default '',
  source text not null default '',
  status text not null default 'new',
  wish jsonb not null default '{}'::jsonb,
  note text not null default '',
  status_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists clients_company on clients(company_id, updated_at desc);
create index if not exists clients_owner on clients(owner_id);

create table if not exists client_events (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  company_id text not null references companies(id) on delete cascade,
  user_id text references users(id) on delete set null,
  author text not null default '',
  kind text not null,
  body text not null default '',
  happened_at timestamptz not null default now(),
  next_step text not null default '',
  next_at timestamptz,
  next_done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists client_events_client on client_events(client_id, happened_at desc);
create index if not exists client_events_company on client_events(company_id, happened_at desc);
create index if not exists client_events_next on client_events(company_id, next_at) where next_done = false and next_at is not null;

create table if not exists client_files (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  event_id text references client_events(id) on delete cascade,
  name text not null,
  media_type text not null,
  data text not null,
  created_at timestamptz not null default now()
);
create index if not exists client_files_client on client_files(client_id);

alter table reports add column if not exists client_id text references clients(id) on delete set null;
create index if not exists reports_client on reports(client_id);

alter table reports add column if not exists share_token text;
alter table reports add column if not exists share_views integer not null default 0;
alter table reports add column if not exists share_viewed_at timestamptz;
create unique index if not exists reports_share on reports(share_token) where share_token is not null;

create table if not exists analysis_jobs (
  report_id text primary key references reports(id) on delete cascade,
  company_id text not null references companies(id) on delete cascade,
  user_id text references users(id) on delete set null,
  status text not null default 'pending',
  error text not null default '',
  payload jsonb,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists analysis_jobs_user on analysis_jobs(user_id, updated_at desc);

alter table users add column if not exists prefs jsonb not null default '{}'::jsonb;
alter table users add column if not exists telegram_id text;
create unique index if not exists users_telegram on users(telegram_id) where telegram_id is not null;

create table if not exists telegram_links (
  code text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists telegram_pending (
  telegram_id text primary key,
  user_id text not null references users(id) on delete cascade,
  body text not null default '',
  files jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id text not null references users(id) on delete cascade,
  keys jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists push_user on push_subscriptions(user_id);

create table if not exists client_matches (
  client_id text not null references clients(id) on delete cascade,
  lot_key text not null,
  lot jsonb not null,
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (client_id, lot_key)
);

alter table clients add column if not exists outcome jsonb;
alter table clients add column if not exists channel text not null default '';
alter table clients add column if not exists instagram text not null default '';

create table if not exists review_links (
  token_hash text primary key,
  report_id text not null references reports(id) on delete cascade,
  company_id text not null references companies(id) on delete cascade,
  email text not null,
  name text not null default '',
  created_by text references users(id) on delete set null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists review_links_report on review_links(report_id);

create table if not exists repair_shops (
  id text primary key,
  company_id text not null references companies(id) on delete cascade,
  name text not null,
  city text not null default '',
  phone text not null default '',
  contact text not null default '',
  email text not null default '',
  specs text[] not null default '{}',
  rate numeric(10, 2),
  price_level text not null default 'mid' check (price_level in ('low', 'mid', 'high')),
  rating smallint not null default 0 check (rating between 0 and 5),
  note text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists repair_shops_company on repair_shops(company_id);

create table if not exists shop_requests (
  id text primary key,
  company_id text not null references companies(id) on delete cascade,
  report_id text not null references reports(id) on delete cascade,
  shop_id text references repair_shops(id) on delete set null,
  shop jsonb not null default '{}'::jsonb,
  token_hash text not null unique,
  created_by text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  quote jsonb
);
create unique index if not exists shop_requests_report_shop on shop_requests(report_id, shop_id) where shop_id is not null;
create index if not exists shop_requests_report on shop_requests(report_id);

alter table clients add column if not exists portal_token text;
alter table clients add column if not exists portal_views integer not null default 0;
alter table clients add column if not exists portal_viewed_at timestamptz;
alter table clients add column if not exists portal_reports boolean not null default true;
alter table clients add column if not exists portal_telegram_id text;
create unique index if not exists clients_portal_token on clients(portal_token) where portal_token is not null;

create table if not exists portal_offers (
  report_id text primary key references reports(id) on delete cascade,
  client_id text not null references clients(id) on delete cascade,
  bid_usd integer not null default 0,
  decision text,
  decided_bid integer,
  decided_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists portal_offers_client on portal_offers(client_id);

create table if not exists client_journey (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  company_id text not null references companies(id) on delete cascade,
  step text not null,
  at date not null,
  note text not null default '',
  photo text,
  user_id text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists client_journey_step on client_journey(client_id, step);

create table if not exists portal_telegram_links (
  code text primary key,
  client_id text not null references clients(id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table companies add column if not exists subscription jsonb not null default '{"mode":"contract"}'::jsonb;

create sequence if not exists billing_invoice_seq;

create table if not exists billing_orders (
  id text primary key,
  company_id text references companies(id) on delete set null,
  user_id text references users(id) on delete set null,
  kind text not null check (kind in ('plan', 'pack', 'guest')),
  item jsonb not null default '{}'::jsonb,
  title text not null default '',
  amount numeric(12, 2) not null,
  currency text not null,
  provider text not null check (provider in ('wayforpay', 'liqpay', 'stripe', 'invoice')),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled')),
  number text unique,
  buyer jsonb not null default '{}'::jsonb,
  provider_ref text not null default '',
  error text not null default '',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  paid_by text not null default ''
);
create index if not exists billing_orders_company on billing_orders(company_id, created_at desc);
create index if not exists billing_orders_status on billing_orders(status, created_at desc);

create table if not exists analysis_credits (
  id bigserial primary key,
  company_id text not null references companies(id) on delete cascade,
  delta integer not null,
  reason text not null check (reason in ('pack', 'manual', 'usage', 'refund')),
  order_id text references billing_orders(id) on delete set null,
  note text not null default '',
  user_id text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists analysis_credits_company on analysis_credits(company_id, created_at desc);
create unique index if not exists analysis_credits_order on analysis_credits(order_id) where reason = 'pack';

create table if not exists analysis_usage (
  id bigserial primary key,
  company_id text not null references companies(id) on delete cascade,
  user_id text references users(id) on delete set null,
  report_id text,
  source text not null check (source in ('plan', 'pack')),
  created_at timestamptz not null default now()
);
create index if not exists analysis_usage_company on analysis_usage(company_id, created_at desc);

create table if not exists telegram_guests (
  telegram_id text primary key,
  username text not null default '',
  name text not null default '',
  lang text not null default 'uk',
  ref text not null default '',
  used integer not null default 0,
  awaiting text not null default '',
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);

create table if not exists guest_reports (
  id text primary key,
  telegram_id text not null references telegram_guests(telegram_id) on delete cascade,
  report_id text references reports(id) on delete set null,
  token text not null unique,
  query text not null default '',
  status text not null default 'pending' check (status in ('waiting', 'pending', 'running', 'done', 'failed')),
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  expires_at timestamptz
);
create index if not exists guest_reports_created on guest_reports(created_at desc);
create index if not exists guest_reports_guest on guest_reports(telegram_id, created_at desc);

create table if not exists leads (
  id bigserial primary key,
  source text not null default 'telegram',
  telegram_id text,
  username text not null default '',
  name text not null default '',
  contact text not null default '',
  ref text not null default '',
  kind text not null default 'demo' check (kind in ('demo', 'paid')),
  reports integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists leads_created on leads(created_at desc);
alter table leads add column if not exists company text not null default '';
alter table leads drop constraint if exists leads_kind_check;
alter table leads add constraint leads_kind_check check (kind in ('demo', 'paid', 'access'));

alter table billing_orders drop constraint if exists billing_orders_kind_check;
alter table billing_orders add constraint billing_orders_kind_check check (kind in ('plan', 'pack', 'guest', 'cars'));

create table if not exists partners (
  id text primary key,
  code text not null unique,
  name text not null,
  contact text not null default '',
  commission_pct numeric(5, 2) not null default 20,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table companies add column if not exists referral jsonb;

create table if not exists partner_commissions (
  order_id text primary key references billing_orders(id) on delete cascade,
  partner_id text not null references partners(id) on delete cascade,
  company_id text references companies(id) on delete set null,
  amount numeric(12, 2) not null,
  currency text not null,
  created_at timestamptz not null default now(),
  paid_out_at timestamptz
);
create index if not exists partner_commissions_partner on partner_commissions(partner_id, paid_out_at);

create table if not exists car_bills (
  id bigserial primary key,
  company_id text not null references companies(id) on delete cascade,
  month text not null,
  cars integer not null,
  unit numeric(12, 2) not null,
  amount numeric(12, 2) not null,
  currency text not null,
  items jsonb not null default '[]'::jsonb,
  due_at timestamptz not null,
  order_id text references billing_orders(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (company_id, month)
);

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon;
    revoke all on all sequences in schema public from anon;
    revoke all on all functions in schema public from anon;
    alter default privileges in schema public revoke all on tables from anon;
    alter default privileges in schema public revoke all on sequences from anon;
    alter default privileges in schema public revoke all on functions from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on all tables in schema public from authenticated;
    revoke all on all sequences in schema public from authenticated;
    revoke all on all functions in schema public from authenticated;
    alter default privileges in schema public revoke all on tables from authenticated;
    alter default privileges in schema public revoke all on sequences from authenticated;
    alter default privileges in schema public revoke all on functions from authenticated;
  end if;
end $$;
