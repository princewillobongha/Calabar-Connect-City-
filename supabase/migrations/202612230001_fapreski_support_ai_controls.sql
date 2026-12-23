-- FAPRESKI AI support controls: explicit AI state, human assignment and audit trail.
alter table public.admin_support_conversations
  add column if not exists ai_mode text not null default 'active'
    check (ai_mode in ('active', 'paused', 'human_takeover')),
  add column if not exists assigned_agent_id uuid references auth.users(id) on delete set null,
  add column if not exists ai_mode_updated_at timestamptz not null default now();

create table if not exists public.support_control_events (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.admin_support_conversations(conversation_id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('ai_paused', 'ai_resumed', 'human_takeover_started', 'returned_to_ai')),
  previous_mode text not null check (previous_mode in ('active', 'paused', 'human_takeover')),
  new_mode text not null check (new_mode in ('active', 'paused', 'human_takeover')),
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists support_control_events_conversation_created_idx
  on public.support_control_events (conversation_id, created_at desc);

alter table public.support_control_events enable row level security;
revoke all on public.support_control_events from anon, authenticated;
grant select on public.support_control_events to authenticated;

drop policy if exists "Only admin can read support control events" on public.support_control_events;
create policy "Only admin can read support control events"
  on public.support_control_events for select to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'princewillobongha@gmail.com');

create or replace function public.admin_set_support_ai_mode(
  p_conversation_id uuid,
  p_mode text,
  p_reason text default null
) returns public.admin_support_conversations
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.admin_support_conversations;
  v_previous text;
  v_action text;
begin
  if v_actor is null or lower(coalesce(auth.jwt() ->> 'email', '')) <> 'princewillobongha@gmail.com' then
    raise exception 'Admin access required.';
  end if;
  if p_mode not in ('active', 'paused', 'human_takeover') then
    raise exception 'Invalid support AI mode.';
  end if;

  select * into v_row
  from public.admin_support_conversations
  where conversation_id = p_conversation_id
  for update;

  if not found then
    raise exception 'Support conversation not found.';
  end if;

  v_previous := coalesce(v_row.ai_mode, 'active');
  if v_previous = p_mode then
    return v_row;
  end if;

  v_action := case
    when v_previous = 'human_takeover' and p_mode = 'active' then 'returned_to_ai'
    when v_previous = 'active' and p_mode = 'paused' then 'ai_paused'
    when v_previous = 'paused' and p_mode = 'active' then 'ai_resumed'
    when p_mode = 'human_takeover' then 'human_takeover_started'
    else 'ai_paused'
  end;

  update public.admin_support_conversations
  set ai_mode = p_mode,
      assigned_agent_id = case when p_mode = 'human_takeover' then v_actor else null end,
      ai_mode_updated_at = now()
  where conversation_id = p_conversation_id
  returning * into v_row;

  insert into public.support_control_events
    (conversation_id, actor_id, action, previous_mode, new_mode, reason)
  values
    (p_conversation_id, v_actor, v_action, v_previous, p_mode, nullif(left(trim(coalesce(p_reason, '')), 500), ''));

  return v_row;
end;
$$;

revoke all on function public.admin_set_support_ai_mode(uuid, text, text) from public, anon;
grant execute on function public.admin_set_support_ai_mode(uuid, text, text) to authenticated;

-- Create or recover the one official support thread for each signed-in member.
-- The support identity remains the existing admin-managed FAPRESKI Support account;
-- the AI itself will run only in a server-side function, never as a browser credential.
create or replace function public.ensure_fapreski_support_conversation()
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_member_id uuid := auth.uid();
  v_admin_id uuid;
  v_user_a uuid;
  v_user_b uuid;
  v_conversation_id uuid;
begin
  if v_member_id is null then
    raise exception 'Sign in to open FAPRESKI Support.';
  end if;

  select id into v_admin_id
  from auth.users
  where lower(email) = 'princewillobongha@gmail.com'
  limit 1;

  if v_admin_id is null then
    raise exception 'FAPRESKI Support is temporarily unavailable.';
  end if;
  if v_member_id = v_admin_id then
    raise exception 'The support inbox is not available from the support administrator account.';
  end if;

  v_user_a := least(v_member_id, v_admin_id);
  v_user_b := greatest(v_member_id, v_admin_id);

  insert into public.conversations (user_a, user_b, requested_by, status)
  values (v_user_a, v_user_b, v_admin_id, 'accepted')
  on conflict (user_a, user_b) do nothing;

  select id into v_conversation_id
  from public.conversations
  where user_a = v_user_a and user_b = v_user_b;

  update public.conversations
  set status = 'accepted'
  where id = v_conversation_id and status <> 'accepted';

  insert into public.admin_support_conversations (conversation_id, admin_id, member_id)
  values (v_conversation_id, v_admin_id, v_member_id)
  on conflict (conversation_id) do nothing;

  -- If the member previously deleted the official support thread, reopen it as a fresh conversation.
  -- Preserve an intentional prior clear unless the thread was explicitly deleted.
  insert into public.conversation_user_state (user_id, conversation_id, cleared_at, deleted_at)
  values (v_member_id, v_conversation_id, now(), null)
  on conflict (user_id, conversation_id) do update
    set cleared_at = case
          when public.conversation_user_state.deleted_at is not null then now()
          else public.conversation_user_state.cleared_at
        end,
        deleted_at = null,
        updated_at = now();

  return v_conversation_id;
end;
$$;

revoke all on function public.ensure_fapreski_support_conversation() from public, anon;
grant execute on function public.ensure_fapreski_support_conversation() to authenticated;

-- Record each inbound member message once and atomically gate AI replies against takeover.
create table if not exists public.support_ai_replies (
  inbound_message_id uuid primary key references public.messages(id) on delete cascade,
  ai_message_id uuid not null unique references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.admin_support_conversations(conversation_id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.support_ai_replies enable row level security;
revoke all on public.support_ai_replies from anon, authenticated;
grant select, insert, update, delete on public.support_ai_replies to service_role;

create or replace function public.insert_fapreski_ai_reply(
  p_conversation_id uuid,
  p_member_id uuid,
  p_inbound_message_id uuid,
  p_body text
) returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_support public.admin_support_conversations;
  v_inbound public.messages;
  v_ai_message_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Service role required.';
  end if;
  if p_body is null or length(trim(p_body)) < 1 or length(p_body) > 4000 then
    raise exception 'AI reply must contain between 1 and 4000 characters.';
  end if;

  select * into v_support
  from public.admin_support_conversations
  where conversation_id = p_conversation_id and member_id = p_member_id
  for update;

  if not found or v_support.ai_mode <> 'active' then
    return null;
  end if;

  if exists (select 1 from public.support_ai_replies where inbound_message_id = p_inbound_message_id) then
    return null;
  end if;

  select * into v_inbound
  from public.messages
  where id = p_inbound_message_id
    and conversation_id = p_conversation_id
    and sender_id = p_member_id;

  if not found then
    raise exception 'Member message not found in this support conversation.';
  end if;

  insert into public.messages (conversation_id, sender_id, body)
  values (p_conversation_id, v_support.admin_id, trim(p_body))
  returning id into v_ai_message_id;

  insert into public.support_ai_replies (inbound_message_id, ai_message_id, conversation_id)
  values (p_inbound_message_id, v_ai_message_id, p_conversation_id);

  return v_ai_message_id;
end;
$$;

revoke all on function public.insert_fapreski_ai_reply(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.insert_fapreski_ai_reply(uuid, uuid, uuid, text) to service_role;
