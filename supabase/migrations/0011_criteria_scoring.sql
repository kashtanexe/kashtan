-- 0011 answers and scores per criterion. Replaces the fixed four-question brief and its 4 x 25 scorecard.
-- Written before the first live deployment: there is no customer data to convert.

alter table public.exec_priorities rename to criteria_sets;
alter table public.criteria_sets rename column criteria_source to source;
alter table public.criteria_sets
  drop column quarter,
  drop column priorities,
  drop column narrative,
  drop column budget_min_eur,
  drop column budget_max_eur,
  drop column required_compliance;
alter policy priorities_owner on public.criteria_sets rename to criteria_owner;

alter table public.pitches add column locale text not null default 'en' check (locale in ('en','fr'));

alter table public.pitch_answers
  drop column acv_band,
  drop column timeline,
  drop column compliance,
  drop constraint pitch_answers_one_liner_check,
  add constraint pitch_answers_one_liner_check check (char_length(one_liner) <= 200),
  add column price_eur int   not null check (price_eur >= 0),
  add column answers   jsonb not null default '[]'::jsonb check (jsonb_typeof(answers) = 'array'),
  add column follow_up jsonb;

alter table public.pitch_scores
  drop column hard_gates,
  drop column sub_scores,
  drop column pros,
  drop column cons,
  drop column rationale,
  drop column injection_suspected,
  add column verdicts       jsonb not null default '[]'::jsonb check (jsonb_typeof(verdicts) = 'array'),
  add column filter_reasons jsonb not null default '[]'::jsonb check (jsonb_typeof(filter_reasons) = 'array');
alter table public.pitch_scores rename column priorities_version to criteria_version;

alter table public.exec_profiles alter column threshold set default 70;
