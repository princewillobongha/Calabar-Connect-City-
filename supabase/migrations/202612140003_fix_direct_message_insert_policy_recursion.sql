-- Break RLS self-recursion: the pending-request first-message check must not
-- query public.messages under the caller's messages INSERT policy.
create or replace function public.direct_message_sender_has_sent(p_conversation_id uuid, p_sender_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.messages m
    where m.conversation_id = p_conversation_id
      and m.sender_id = p_sender_id
  );
$$;

revoke all on function public.direct_message_sender_has_sent(uuid, uuid) from public, anon;
grant execute on function public.direct_message_sender_has_sent(uuid, uuid) to authenticated;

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
      and exists (
        select 1
        from public.conversations c
        where c.id = messages.conversation_id
          and (auth.uid() = c.user_a or auth.uid() = c.user_b)
          and c.status in ('pending', 'accepted')
          and not public.is_direct_message_blocked(c.user_a, c.user_b)
          and (
            c.status = 'accepted'
            or (
              c.status = 'pending'
              and c.requested_by = auth.uid()
              and not public.direct_message_sender_has_sent(c.id, auth.uid())
            )
          )
      )
    )
    or
    (
      group_id is not null
      and conversation_id is null
      and exists (
        select 1
        from public.group_members gm
        where gm.group_id = messages.group_id
          and gm.user_id = auth.uid()
          and gm.status = 'active'
      )
    )
  )
);
