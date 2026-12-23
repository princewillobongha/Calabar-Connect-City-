-- Notify the customer in their support chat when a human agent takes over.
-- The notice is inserted in the same transaction as the AI mode change, so it
-- cannot be duplicated by retries or left out after a successful takeover.

CREATE OR REPLACE FUNCTION public.admin_set_support_ai_mode(
  p_conversation_id uuid,
  p_mode text,
  p_reason text DEFAULT NULL::text
)
RETURNS public.admin_support_conversations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.admin_support_conversations;
  v_previous text;
  v_action text;
BEGIN
  IF v_actor IS NULL OR lower(coalesce(auth.jwt() ->> 'email', '')) <> 'princewillobongha@gmail.com' THEN
    RAISE EXCEPTION 'Admin access required.';
  END IF;

  IF p_mode NOT IN ('active', 'paused', 'human_takeover') THEN
    RAISE EXCEPTION 'Invalid support AI mode.';
  END IF;

  SELECT * INTO v_row
  FROM public.admin_support_conversations
  WHERE conversation_id = p_conversation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Support conversation not found.';
  END IF;

  v_previous := coalesce(v_row.ai_mode, 'active');
  IF v_previous = p_mode THEN
    RETURN v_row;
  END IF;

  v_action := CASE
    WHEN v_previous = 'human_takeover' AND p_mode = 'active' THEN 'returned_to_ai'
    WHEN v_previous = 'active' AND p_mode = 'paused' THEN 'ai_paused'
    WHEN v_previous = 'paused' AND p_mode = 'active' THEN 'ai_resumed'
    WHEN p_mode = 'human_takeover' THEN 'human_takeover_started'
    ELSE 'ai_paused'
  END;

  UPDATE public.admin_support_conversations
  SET ai_mode = p_mode,
      assigned_agent_id = CASE WHEN p_mode = 'human_takeover' THEN v_actor ELSE NULL END,
      ai_mode_updated_at = now()
  WHERE conversation_id = p_conversation_id
  RETURNING * INTO v_row;

  INSERT INTO public.support_control_events
    (conversation_id, actor_id, action, previous_mode, new_mode, reason)
  VALUES
    (p_conversation_id, v_actor, v_action, v_previous, p_mode, nullif(left(trim(coalesce(p_reason, '')), 500), ''));

  -- Only a genuine transition into human takeover creates a customer notice.
  -- Repeated requests while already in takeover return above without another message.
  IF p_mode = 'human_takeover' THEN
    INSERT INTO public.messages (conversation_id, sender_id, body)
    VALUES (
      p_conversation_id,
      v_actor,
      'A human support agent has joined this conversation. You are now being assisted by the FAPRESKI Support team.'
    );
  END IF;

  RETURN v_row;
END;
$function$;
