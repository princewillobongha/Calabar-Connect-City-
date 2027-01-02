-- Shared posts are a separate chat event, not a normal message turn.
-- Preserve the existing direct-message privacy, participant and block checks.
alter table public.messages
  add column if not exists message_type text not null default 'text';

alter table public.messages
  drop constraint if exists messages_message_type_check;
alter table public.messages
  add constraint messages_message_type_check
  check (message_type in ('text', 'shared_post'));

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
      and p_sender_id = auth.uid()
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
              and coalesce(m.message_type, 'text') <> 'shared_post'
          )
        )
        or (
          c.status = 'accepted'
          and (
            select m.sender_id
            from public.messages m
            where m.conversation_id = c.id
              and coalesce(m.message_type, 'text') <> 'shared_post'
            order by m.created_at desc, m.id desc
            limit 1
          ) is distinct from p_sender_id
        )
      )
  );
$$;

revoke all on function public.can_send_direct_message_with_turn(uuid, uuid) from public, anon;
grant execute on function public.can_send_direct_message_with_turn(uuid, uuid) to authenticated;

-- This RPC is the only path for shared-post inserts. It does not weaken the
-- ordinary messages INSERT policy and independently checks the conversation.
create or replace function public.send_shared_post_message(
  p_conversation_id uuid,
  p_post_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_sender_id uuid := auth.uid();
  v_user_a uuid;
  v_user_b uuid;
  v_status text;
  v_requested_by uuid;
  v_message_id uuid;
  v_post_url text;
begin
  if v_sender_id is null then
    raise exception 'You must be signed in to share a post';
  end if;

  select c.user_a, c.user_b, c.status, c.requested_by
    into v_user_a, v_user_b, v_status, v_requested_by
  from public.conversations c
  where c.id = p_conversation_id;

  if not found then
    raise exception 'Conversation not found';
  end if;

  if v_sender_id not in (v_user_a, v_user_b) then
    raise exception 'You are not a member of this conversation';
  end if;

  if v_status not in ('pending', 'accepted') then
    raise exception 'This conversation is not available for sharing';
  end if;

  if v_status = 'pending' and v_requested_by is distinct from v_sender_id then
    raise exception 'The recipient must accept the message request before you can share here';
  end if;

  if public.is_direct_message_blocked(v_user_a, v_user_b) then
    raise exception 'Sharing is unavailable in this conversation';
  end if;

  if p_post_id is null or not exists (
    select 1 from public.community_posts p where p.id = p_post_id
  ) then
    raise exception 'This post is no longer available';
  end if;

  v_post_url := 'https://calabar-connect-city-omega.vercel.app/share/post/'
    || p_post_id::text || '?v=3';

  insert into public.messages (
    conversation_id, group_id, sender_id, body, message_type
  ) values (
    p_conversation_id, null, v_sender_id, v_post_url, 'shared_post'
  )
  returning id into v_message_id;

  return v_message_id;
end;
$$;

revoke all on function public.send_shared_post_message(uuid, uuid) from public, anon;
grant execute on function public.send_shared_post_message(uuid, uuid) to authenticated;

-- Keep the shared-post event visible in notifications without counting its
-- URL as an ordinary chat message preview.
create or replace function public.notify_direct_message_recipient()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
  preview text;
begin
  if new.conversation_id is null then
    return new;
  end if;

  select case when c.user_a = new.sender_id then c.user_b else c.user_a end
    into recipient
  from public.conversations c
  where c.id = new.conversation_id;

  if recipient is not null then
    preview := case
      when new.message_type = 'shared_post' then 'Shared a post'
      when coalesce(new.body, '') <> '' then left(new.body, 140)
      when new.image_url is not null then 'Sent you a photo'
      else 'Sent you a message'
    end;

    insert into public.notifications(user_id, actor_id, kind, title, body, target_url)
    values (recipient, new.sender_id, 'direct_message', 'New message', preview,
      'chat://' || new.conversation_id::text);
  end if;

  return new;
end;
$$;

-- A recipient may update read_at only; message kind is immutable as well.
create or replace function public.guard_direct_message_read_receipt()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null
    or auth.uid() = old.sender_id
    or new.id is distinct from old.id
    or new.conversation_id is distinct from old.conversation_id
    or new.group_id is distinct from old.group_id
    or new.sender_id is distinct from old.sender_id
    or new.body is distinct from old.body
    or new.image_url is distinct from old.image_url
    or new.listing_id is distinct from old.listing_id
    or new.message_type is distinct from old.message_type
    or new.created_at is distinct from old.created_at
    or old.read_at is not null
    or new.read_at is null
  then
    raise exception 'Only recipient may mark an unread direct message read';
  end if;
  return new;
end;
$$;
