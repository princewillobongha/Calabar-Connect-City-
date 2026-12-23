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
    when v_previous = 'active' and p_mode = 'paused' then 'ai_paused'
    when v_previous in ('paused', 'human_takeover') and p_mode = 'active' then 'ai_resumed'
    when p_mode = 'human_takeover' then 'human_takeover_started'
    when v_previous = 'human_takeover' and p_mode = 'active' then 'returned_to_ai'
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
