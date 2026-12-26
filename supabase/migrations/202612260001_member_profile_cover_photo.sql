alter table public.profiles add column if not exists cover_url text;
comment on column public.profiles.cover_url is 'Public member profile cover photo URL.';
