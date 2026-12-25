-- 0012 mailbox connection, teams, subscriptions, activity log, rate limits, and read-only
-- access for signed-in users (every write goes through the server).

-- Subscriptions ---------------------------------------------------------------
alter table public.organizations
  add column stripe_customer_id     text unique,
  add column stripe_subscription_id text,
  add column subscription_status    text not null default 'none',
  add column current_period_end     timestamptz,
  add column cancel_at_period_end   boolean not null default false;

-- Teams -----------------------------------------------------------------------
alter table public.exec_profiles add column role text not null default 'admin' check (role in ('admin','member'));

create table public.team_invites (
  id          text primary key,
  org_id      text not null references public.organizations(id) on delete cascade,
  email       text not null,
  role        text not null default 'member' check (role in ('admin','member')),
  invited_by  text references public.exec_profiles(id) on delete set null,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now(),
  unique (org_id, email)
);
create index team_invites_email_idx on public.team_invites(lower(email));

-- Mailbox connection -----------------------------------------------------------
alter table public.pitches drop constraint pitches_source_check;
alter table public.pitches add constraint pitches_source_check check (source in ('alias','forward','link','mailbox'));
alter table public.inbound_emails drop constraint inbound_emails_route_type_check;
alter table public.inbound_emails add constraint inbound_emails_route_type_check
  check (route_type in ('exec_forward','direct_to_alias','vendor_reply','mailbox','unknown'));

create table public.mailbox_connections (
  id               text primary key,
  exec_id          text not null unique references public.exec_profiles(id) on delete cascade,
  provider         text not null check (provider in ('outlook','gmail','demo')),
  email            text not null,
  refresh_token    text not null,               -- AES-256-GCM, never in clear
  status           text not null default 'active' check (status in ('active','needs_reconnect')),
  mode             text not null default 'auto' check (mode in ('auto','ask_first')),
  folder_id        text,
  last_sync_at     timestamptz,
  recent_ids       text[] not null default '{}',
  known_contacts   text[] not null default '{}', -- keyed hashes of people already written to
  known_until      timestamptz,
  lookback         jsonb not null,
  locked_until     timestamptz,
  created_at       timestamptz not null default now()
);

create table public.mailbox_finds (
  id            text primary key,
  exec_id       text not null references public.exec_profiles(id) on delete cascade,
  origin        text not null check (origin in ('lookback','new')),
  message_id    text not null,
  sender_email  text not null,
  sender_name   text not null default '',
  company_name  text not null default '',
  subject       text not null default '',
  snippet       text not null default '',
  received_at   timestamptz not null,
  email_count   int  not null default 1,
  matched       text[] not null default '{}',
  criteria_total int not null default 0,
  status        text not null default 'new' check (status in ('new','asked','ignored')),
  pitch_id      text references public.pitches(id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (exec_id, sender_email)
);
create index mailbox_finds_exec_idx on public.mailbox_finds(exec_id, status);

-- Activity log -----------------------------------------------------------------
create table public.audit_log (
  id          text primary key,
  org_id      text not null references public.organizations(id) on delete cascade,
  exec_id     text references public.exec_profiles(id) on delete set null,
  actor       text not null default '',
  action      text not null,
  detail      text not null default '',
  created_at  timestamptz not null default now()
);
create index audit_log_org_idx on public.audit_log(org_id, created_at desc);

-- Rate limits ------------------------------------------------------------------
create table public.rate_limits (
  key         text primary key,
  hits        int not null,
  resets_at   timestamptz not null
);

create or replace function public.hit_rate_limit(p_key text, p_window_seconds int) returns int
language sql security definer set search_path = public as $$
  insert into public.rate_limits as r (key, hits, resets_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    hits      = case when r.resets_at <= now() then 1 else r.hits + 1 end,
    resets_at = case when r.resets_at <= now() then excluded.resets_at else r.resets_at end
  returning hits
$$;
revoke all on function public.hit_rate_limit(text, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int) to service_role;

-- Clean-up ---------------------------------------------------------------------
create or replace function public.purge_old_data() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.pitches set original_snippet = '' where created_at < now() - interval '90 days' and original_snippet <> '';
  delete from public.outbox_emails   where created_at  < now() - interval '90 days';
  delete from public.email_events    where created_at  < now() - interval '90 days';
  delete from public.mailbox_finds   where received_at < now() - interval '180 days' or (status <> 'new' and created_at < now() - interval '90 days');
  update public.mailbox_finds set snippet = '' where created_at < now() - interval '90 days' and snippet <> '';
  delete from public.inbound_emails i where i.received_at < now() - interval '1 year'
    and not exists (select 1 from public.pitches p where p.inbound_email_id = i.id);
  delete from public.audit_log       where created_at  < now() - interval '1 year';
  delete from public.team_invites    where expires_at  < now() - interval '30 days';
  delete from public.rate_limits     where resets_at   < now();
  delete from public.vendor_contacts c where c.created_at < now() - interval '90 days'
    and not exists (select 1 from public.pitches p where p.contact_id = c.id);
end $$;
revoke all on function public.purge_old_data() from public, anon, authenticated;
grant execute on function public.purge_old_data() to service_role;

-- Security ---------------------------------------------------------------------
alter table public.team_invites        enable row level security;
alter table public.mailbox_connections enable row level security;
alter table public.mailbox_finds       enable row level security;
alter table public.audit_log           enable row level security;
alter table public.rate_limits         enable row level security;
-- No policy on these five tables: only the server reads and writes them.

-- "for all" let a signed-in person rewrite their own org_id and read another company.
drop policy profiles_self   on public.profiles;
drop policy exec_owner      on public.exec_profiles;
drop policy addresses_owner on public.exec_addresses;
drop policy aliases_owner   on public.intake_aliases;
drop policy criteria_owner  on public.criteria_sets;
drop policy pitches_owner   on public.pitches;
drop policy decisions_owner on public.decisions;
create policy profiles_self   on public.profiles       for select to authenticated using (id = auth.uid());
create policy exec_owner      on public.exec_profiles  for select to authenticated using (user_id = auth.uid());
create policy addresses_owner on public.exec_addresses for select to authenticated using (exec_id in (select public.current_exec_ids()));
create policy criteria_owner  on public.criteria_sets  for select to authenticated using (exec_id in (select public.current_exec_ids()));
create policy pitches_owner   on public.pitches        for select to authenticated using (exec_id in (select public.current_exec_ids()));
create policy decisions_owner on public.decisions      for select to authenticated using (exec_id in (select public.current_exec_ids()));
revoke insert, update, delete on all tables in schema public from anon, authenticated;
