-- Persist onboarding eligibility per account. Existing members are not enrolled.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS onboarding_path text
    CHECK (onboarding_path IS NULL OR onboarding_path IN ('explore', 'seller'));

CREATE OR REPLACE FUNCTION private.mark_new_user_onboarding_required()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.profiles
  SET onboarding_required = true,
      onboarding_completed_at = NULL,
      onboarding_path = NULL,
      city = '',
      state = NULL,
      location = '',
      updated_at = now()
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.mark_new_user_onboarding_required() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created_z_onboarding ON auth.users;
CREATE TRIGGER on_auth_user_created_z_onboarding
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION private.mark_new_user_onboarding_required();
