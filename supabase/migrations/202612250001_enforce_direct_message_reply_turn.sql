-- Enforce one unanswered direct message per regular member.
-- Admin accounts may send consecutive messages; all conversation, privacy,
-- pending-request and block checks remain in force.
create or replace function public.can_send_direct_message_with_turn(
  p_conversation_id uuid,
  p_sender_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.conversations c
    where c.id = p_conversation_id
      and (c.user_a = p_sender_id or c.user_b = p_sender_id)
      and c.status in ('pending', 'accepted')
      and not public.is_direct_message_blocked(c.user_a, c.user_b)
      and (
        (
          lower(coalesce(auth.jwt() ->> 'email', '')) = 'princewillobongha@gmail.com'
          and c.status = 'accepted'
        )
        or (
          c.status = 'pending'
          and c.requested_by = p_sender_id
          and not exists (
            select 1 from public.messages m
            where m.conversation_id = c.id
              and m.sender_id = p_sender_id
          )
        )
        or (
          c.status = 'accepted'
          and not exists (
            select 1
            from public.messages latest
            where latest.conversation_id = c.id
              and latest.created_at = (
                select max(m.created_at)
                from public.messages m
                where m.conversation_id = c.id
              )
              and latest.sender_id = p_sender_id
          )
        )
      )
  );
$$;

revoke all on function public.can_send_direct_message_with_turn(uuid, uuid) from public, anon;
grant execute on function public.can_send_direct_message_with_turn(uuid, uuid) to authenticated;

drop policy if exists "members send allowed messages" on public.messages;
create policy "members send allowed messages"
on public.messages
for insert
to authenticated
with check (
  sender_id = auth.uid()
  and (
    (
      conversation_id is not null
      and group_id is null
      and public.can_send_direct_message_with_turn(conversation_id, auth.uid())
    )
    or
    (
      group_id is not null
      and conversation_id is null
      and public.is_active_group_member_for_user(group_id, auth.uid())
    )
  )
);
