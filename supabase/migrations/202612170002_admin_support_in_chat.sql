-- Official Calabar Connect City Support conversations inside the normal Chats inbox.
create table if not exists public.admin_support_conversations (
  conversation_id uuid primary key references public.conversations(id) on delete cascade,
  admin_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint admin_support_conversations_distinct_members check (admin_id <> member_id),
  constraint admin_support_conversations_unique_pair unique (admin_id, member_id)
);

alter table public.admin_support_conversations enable row level security;
revoke all on public.admin_support_conversations from public, anon;
grant select on public.admin_support_conversations to authenticated;
drop policy if exists "Support conversation participants can see support mapping" on public.admin_support_conversations;
create policy "Support conversation participants can see support mapping"
  on public.admin_support_conversations for select to authenticated
  using (auth.uid() = admin_id or auth.uid() = member_id);

create or replace function public.admin_open_support_conversation(p_member_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid;
  v_user_a uuid;
  v_user_b uuid;
  v_conversation_id uuid;
  v_status text;
  v_requested_by uuid;
begin
  v_admin_id := (select auth.uid());
  if v_admin_id is null or lower(coalesce((select auth.jwt() ->> 'email'), '')) <> 'princewillobongha@gmail.com' then
    raise exception 'Admin access required.';
  end if;
  if p_member_id is null or p_member_id = v_admin_id then
    raise exception 'Choose another member.';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_member_id) then
    raise exception 'Member account not found.';
  end if;
  if public.is_direct_message_blocked(v_admin_id, p_member_id) then
    raise exception 'This conversation is unavailable because one account has blocked the other.';
  end if;

  v_user_a := least(v_admin_id, p_member_id);
  v_user_b := greatest(v_admin_id, p_member_id);

  insert into public.conversations (user_a, user_b, requested_by, status)
  values (v_user_a, v_user_b, v_admin_id, 'accepted')
  on conflict (user_a, user_b) do nothing;

  select c.id, c.status, c.requested_by
    into v_conversation_id, v_status, v_requested_by
    from public.conversations c
   where c.user_a = v_user_a and c.user_b = v_user_b;

  if v_status = 'declined' then
    raise exception 'This member declined the existing conversation.';
  end if;
  if v_status = 'pending' and v_requested_by <> v_admin_id then
    update public.conversations set status = 'accepted' where id = v_conversation_id;
  end if;

  insert into public.admin_support_conversations (conversation_id, admin_id, member_id)
  values (v_conversation_id, v_admin_id, p_member_id)
  on conflict (conversation_id) do update
    set admin_id = excluded.admin_id, member_id = excluded.member_id;

  return v_conversation_id;
end;
$$;

revoke all on function public.admin_open_support_conversation(uuid) from public, anon;
grant execute on function public.admin_open_support_conversation(uuid) to authenticated;

drop policy if exists "Admin can send consecutive official support messages" on public.messages;
create policy "Admin can send consecutive official support messages"
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and conversation_id is not null
    and group_id is null
    and exists (
      select 1
        from public.admin_support_conversations s
       where s.conversation_id = messages.conversation_id
         and s.admin_id = (select auth.uid())
    )
    and not exists (
      select 1 from public.conversations c
       where c.id = messages.conversation_id
         and public.is_direct_message_blocked(c.user_a, c.user_b)
    )
  );

-- Official support messages are delivered in Chats. Do not create a duplicate Notifications item.
drop trigger if exists notify_admin_support_message on public.admin_support_messages;
