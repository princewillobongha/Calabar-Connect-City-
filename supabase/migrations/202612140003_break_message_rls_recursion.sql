-- Break cross-table RLS evaluation cycles for messages by moving membership checks
-- into narrowly scoped SECURITY DEFINER helpers with row_security disabled.
create or replace function public.can_access_direct_conversation(p_conversation_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path=public set row_security=off as $$
  select exists (
    select 1 from public.conversations c
    where c.id=p_conversation_id
      and (c.user_a=p_user_id or c.user_b=p_user_id)
      and not public.is_direct_message_blocked(c.user_a,c.user_b)
  );
$$;

create or replace function public.can_send_direct_message(p_conversation_id uuid, p_sender_id uuid)
returns boolean language sql stable security definer set search_path=public set row_security=off as $$
  select exists (
    select 1 from public.conversations c
    where c.id=p_conversation_id
      and (c.user_a=p_sender_id or c.user_b=p_sender_id)
      and c.status in ('pending','accepted')
      and not public.is_direct_message_blocked(c.user_a,c.user_b)
      and (
        c.status='accepted'
        or (
          c.status='pending'
          and c.requested_by=p_sender_id
          and not exists (
            select 1 from public.messages m
            where m.conversation_id=c.id and m.sender_id=p_sender_id
          )
        )
      )
  );
$$;

create or replace function public.is_active_group_member_for_user(p_group_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path=public set row_security=off as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id=p_group_id and gm.user_id=p_user_id and gm.status='active'
  );
$$;

revoke all on function public.can_access_direct_conversation(uuid,uuid) from public;
revoke all on function public.can_send_direct_message(uuid,uuid) from public;
revoke all on function public.is_active_group_member_for_user(uuid,uuid) from public;
grant execute on function public.can_access_direct_conversation(uuid,uuid) to authenticated;
grant execute on function public.can_send_direct_message(uuid,uuid) to authenticated;
grant execute on function public.is_active_group_member_for_user(uuid,uuid) to authenticated;

drop policy if exists "conversation members read messages" on public.messages;
drop policy if exists "members send allowed messages" on public.messages;
drop policy if exists "participants mark messages read" on public.messages;

create policy "conversation members read messages" on public.messages for select to authenticated
using (
  (conversation_id is not null and public.can_access_direct_conversation(conversation_id,auth.uid()))
  or (group_id is not null and public.is_active_group_member_for_user(group_id,auth.uid()))
);

create policy "members send allowed messages" on public.messages for insert to authenticated
with check (
  sender_id=auth.uid() and (
    (conversation_id is not null and group_id is null and public.can_send_direct_message(conversation_id,auth.uid()))
    or (group_id is not null and conversation_id is null and public.is_active_group_member_for_user(group_id,auth.uid()))
  )
);

create policy "participants mark messages read" on public.messages for update to authenticated
using (
  sender_id<>auth.uid()
  and conversation_id is not null
  and public.can_access_direct_conversation(conversation_id,auth.uid())
)
with check (
  sender_id<>auth.uid()
  and read_at is not null
  and conversation_id is not null
  and public.can_access_direct_conversation(conversation_id,auth.uid())
);
