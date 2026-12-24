-- PR #45: legal acceptance, vendor welcome badge, and official support welcomes.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS vendor_welcome_granted_at timestamptz;

CREATE TABLE IF NOT EXISTS public.legal_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version text NOT NULL,
  privacy_version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'signup',
  UNIQUE (user_id, terms_version, privacy_version)
);
ALTER TABLE public.legal_acceptances ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members can view their legal acceptances" ON public.legal_acceptances;
CREATE POLICY "Members can view their legal acceptances"
  ON public.legal_acceptances FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Members can record their legal acceptance" ON public.legal_acceptances;
CREATE POLICY "Members can record their legal acceptance"
  ON public.legal_acceptances FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION private.send_fapreski_support_welcome(p_member_id uuid, p_body text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, private, pg_temp
AS $$
DECLARE
  v_admin_id uuid;
  v_user_a uuid;
  v_user_b uuid;
  v_conversation_id uuid;
  v_message_id uuid;
BEGIN
  SELECT id INTO v_admin_id FROM auth.users
  WHERE lower(email) = 'princewillobongha@gmail.com' LIMIT 1;
  IF v_admin_id IS NULL OR p_member_id IS NULL OR p_member_id = v_admin_id THEN
    RETURN NULL;
  END IF;

  v_user_a := least(p_member_id, v_admin_id);
  v_user_b := greatest(p_member_id, v_admin_id);
  INSERT INTO public.conversations (user_a, user_b, requested_by, status)
  VALUES (v_user_a, v_user_b, v_admin_id, 'accepted')
  ON CONFLICT (user_a, user_b) DO NOTHING;
  SELECT id INTO v_conversation_id FROM public.conversations
  WHERE user_a = v_user_a AND user_b = v_user_b;
  UPDATE public.conversations SET status = 'accepted'
  WHERE id = v_conversation_id AND status <> 'accepted';

  INSERT INTO public.admin_support_conversations (conversation_id, admin_id, member_id)
  VALUES (v_conversation_id, v_admin_id, p_member_id)
  ON CONFLICT (conversation_id) DO NOTHING;

  INSERT INTO public.conversation_user_state (user_id, conversation_id, cleared_at, deleted_at)
  VALUES (p_member_id, v_conversation_id, NULL, NULL)
  ON CONFLICT (user_id, conversation_id) DO UPDATE
    SET deleted_at = NULL, updated_at = now();

  INSERT INTO public.messages (conversation_id, sender_id, body)
  VALUES (v_conversation_id, v_admin_id, p_body)
  RETURNING id INTO v_message_id;
  RETURN v_message_id;
END;
$$;
REVOKE ALL ON FUNCTION private.send_fapreski_support_welcome(uuid,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.handle_new_user_fapreski_welcome()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, private, pg_temp
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_terms text;
  v_privacy text;
  v_role text;
  v_name text;
BEGIN
  v_terms := NULLIF(NEW.raw_user_meta_data->>'terms_version','');
  v_privacy := NULLIF(NEW.raw_user_meta_data->>'privacy_version','');
  IF COALESCE(NEW.raw_user_meta_data->>'legal_accepted','false') <> 'true'
     OR v_terms IS NULL OR v_privacy IS NULL THEN
    RAISE EXCEPTION 'You must accept the current Terms & Conditions and Privacy Policy to create an account.';
  END IF;

  INSERT INTO public.legal_acceptances(user_id,terms_version,privacy_version,source)
  VALUES (NEW.id,v_terms,v_privacy,'signup')
  ON CONFLICT (user_id,terms_version,privacy_version) DO NOTHING;

  SELECT * INTO v_profile FROM public.profiles WHERE id = NEW.id;
  v_name := COALESCE(NULLIF(v_profile.display_name,''), NULLIF(v_profile.username,''), split_part(NEW.email,'@',1), 'there');
  v_role := COALESCE(NEW.raw_user_meta_data->>'member_kind','member');

  PERFORM private.send_fapreski_support_welcome(
    NEW.id,
    'Hello ' || v_name || '! Welcome to FAPRESKI. I am your personal AI assistant from FAPRESKI SUPPORT. I can help you explore the marketplace, set up your profile, understand vendor onboarding and KYC, manage listings and enquiries, and find your way around the community. ' ||
    CASE WHEN v_role = 'vendor'
      THEN 'I see you are joining as a vendor. Once your KYC is approved, you will receive your FAPRESKI verification badge for 21 days. '
      ELSE 'If you decide to become a vendor later, I can guide you through the steps. '
    END ||
    'I hope you enjoy your experience on FAPRESKI. How can I help you today?'
  );
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.handle_new_user_fapreski_welcome() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_created_fapreski_welcome ON auth.users;
CREATE TRIGGER on_auth_user_created_fapreski_welcome
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION private.handle_new_user_fapreski_welcome();

CREATE OR REPLACE FUNCTION private.handle_vendor_kyc_approval_welcome()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, private, pg_temp
AS $$
DECLARE
  v_name text;
  v_admin_id uuid;
BEGIN
  IF NEW.status = 'approved'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'approved') THEN
    UPDATE public.profiles
      SET is_verified = true,
          verified_days = CASE
            WHEN is_verified AND (verified_until IS NULL OR verified_until > now()) THEN verified_days
            ELSE 21
          END,
          verified_until = CASE
            WHEN is_verified AND (verified_until IS NULL OR verified_until > now()) THEN verified_until
            ELSE now() + interval '21 days'
          END,
          vendor_welcome_granted_at = now(),
          updated_at = now()
      WHERE id = NEW.user_id
        AND vendor_welcome_granted_at IS NULL;

    IF FOUND THEN
      SELECT COALESCE(NULLIF(display_name,''),NULLIF(username,''),'there')
        INTO v_name FROM public.profiles WHERE id = NEW.user_id;
      SELECT id INTO v_admin_id FROM auth.users WHERE lower(email) = 'princewillobongha@gmail.com' LIMIT 1;
      INSERT INTO public.notifications (user_id, actor_id, kind, title, body, target_url)
      VALUES (
        NEW.user_id,
        v_admin_id,
        'kyc_approved',
        'FAPRESKI SUPPORT',
        'Congratulations! Your vendor KYC has been approved. Your FAPRESKI verification badge is now active for 21 days. You can now publish marketplace listings and manage your business from your Vendor Dashboard.',
        'kyc://status'
      );
      PERFORM private.send_fapreski_support_welcome(
        NEW.user_id,
        'Congratulations ' || COALESCE(v_name,'there') || '! Your vendor KYC has been approved. Welcome to the FAPRESKI vendor community. Your FAPRESKI verification badge is active. Your FAPRESKI verification badge will remain active for 21 days. You can now set up your vendor profile, publish eligible listings, and manage customer enquiries from your Vendor Dashboard. We are excited to have your business on FAPRESKI!'
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.handle_vendor_kyc_approval_welcome() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_kyc_approved_vendor_welcome ON public.kyc_submissions;
CREATE TRIGGER on_kyc_approved_vendor_welcome
AFTER INSERT OR UPDATE OF status ON public.kyc_submissions
FOR EACH ROW EXECUTE FUNCTION private.handle_vendor_kyc_approval_welcome();
