-- 0009 criteria (Must / Nice / Ignore) stored with each priorities version, and exec language.
alter table public.exec_priorities
  add column criteria        jsonb not null default '[]'::jsonb check (jsonb_typeof(criteria) = 'array'),
  add column criteria_source text  not null default 'manual' check (criteria_source in ('manual','template','sentence','document'));

alter table public.exec_profiles
  add column locale text not null default 'en' check (locale in ('en','fr'));

-- Paid review is opt-in for new accounts. Existing rows keep their setting.
alter table public.exec_profiles alter column fast_track_enabled set default false;
