-- 0010 a new enum value must be committed before it can be used, so it has its own migration.
alter type public.pitch_status add value if not exists 'needs_info' after 'scoring';
