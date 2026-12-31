-- Replace the old regional placeholder name for existing accounts that never chose a display name.
UPDATE public.profiles
SET display_name = 'FAPRESKI member',
    updated_at = now()
WHERE display_name IS NULL
   OR btrim(display_name) = ''
   OR lower(btrim(display_name)) = 'calabar member';

-- Keep legacy auth metadata from reintroducing the old placeholder on session refresh.
UPDATE auth.users
SET raw_user_meta_data = jsonb_set(
  COALESCE(raw_user_meta_data, '{}'::jsonb),
  '{display_name}',
  '"FAPRESKI member"'::jsonb,
  true
)
WHERE lower(btrim(COALESCE(raw_user_meta_data->>'display_name', ''))) = 'calabar member';
