-- PR #42: link marketplace enquiries to their direct conversation and
-- create one enquiry record per buyer/listing from the first listing message.
-- Preserve all existing enquiry rows; no historical records are deleted.

alter table public.vendor_enquiries
  add column if not exists conversation_id uuid references public.conversations(id) on delete set null;

-- Legacy rows already contain repeated buyer/listing contacts and must remain intact.
-- Scope uniqueness to conversation-linked enquiries created by this workflow; old
-- unlinked history is preserved and grouped in the dashboard rather than deleted.
create unique index if not exists vendor_enquiries_customer_listing_conversation_unique
  on public.vendor_enquiries(customer_id, listing_id)
  where listing_id is not null and conversation_id is not null;

-- Two existing AFTER INSERT triggers both incremented listings.order_count.
-- Keep the newer timestamp-aware trigger and remove the duplicate legacy increment.
drop trigger if exists increment_listing_enquiries on public.vendor_enquiries;

create or replace function public.sync_vendor_enquiry_from_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_vendor_id uuid;
  v_owner_id uuid;
  v_buyer_id uuid;
  v_listing_title text;
  v_existing_enquiry_id uuid;
begin
  if new.conversation_id is null then
    return new;
  end if;

  -- A vendor's reply updates the existing enquiry; it never creates a new one.
  update public.vendor_enquiries e
  set status = 'responded'
  from public.vendors v
  where e.conversation_id = new.conversation_id
    and v.id = e.vendor_id
    and v.owner_id = new.sender_id
    and e.status = 'new';

  if new.listing_id is null then
    return new;
  end if;

  select l.vendor_id, v.owner_id, l.title
    into v_vendor_id, v_owner_id, v_listing_title
  from public.listings l
  join public.vendors v on v.id = l.vendor_id
  join public.profiles seller_profile on seller_profile.id = v.owner_id
    and seller_profile.is_verified = true
    and (seller_profile.verified_until is null or seller_profile.verified_until > now())
  where l.id = new.listing_id
    and l.is_available = true
    and l.sale_status = 'available';

  if v_vendor_id is null or v_owner_id is null or v_owner_id = new.sender_id then
    return new;
  end if;

  -- Only a conversation participant can be the buyer; the vendor owner must
  -- be the other participant. This excludes unrelated DMs and support threads.
  if not exists (
    select 1 from public.conversations c
    where c.id = new.conversation_id
      and (
        (c.user_a = new.sender_id and c.user_b = v_owner_id)
        or (c.user_b = new.sender_id and c.user_a = v_owner_id)
      )
  ) then
    return new;
  end if;

  v_buyer_id := new.sender_id;

  -- Reuse a pre-existing legacy enquiry for this buyer/listing rather than
  -- creating a second row when that older enquiry has no conversation link.
  update public.vendor_enquiries e
  set conversation_id = new.conversation_id,
      message = coalesce(nullif(trim(e.message), ''), nullif(trim(new.body), ''),
        'Buyer contacted you about: ' || coalesce(v_listing_title, 'your listing'))
  where e.id = (
    select legacy.id
    from public.vendor_enquiries legacy
    where legacy.customer_id = v_buyer_id
      and legacy.listing_id = new.listing_id
      and legacy.conversation_id is null
    order by legacy.created_at desc
    limit 1
  )
  returning e.id into v_existing_enquiry_id;

  if v_existing_enquiry_id is not null then
    return new;
  end if;

  insert into public.vendor_enquiries
    (vendor_id, customer_id, listing_id, conversation_id, message, status)
  values
    (v_vendor_id, v_buyer_id, new.listing_id, new.conversation_id,
     coalesce(nullif(trim(new.body), ''), 'Buyer contacted you about: ' || coalesce(v_listing_title, 'your listing')),
     'new')
  on conflict (customer_id, listing_id) where listing_id is not null and conversation_id is not null
  do update set
    conversation_id = coalesce(public.vendor_enquiries.conversation_id, excluded.conversation_id);

  return new;
end;
$$;

revoke all on function public.sync_vendor_enquiry_from_message() from public, anon, authenticated;

drop trigger if exists create_vendor_enquiry_from_listing_message on public.messages;
drop trigger if exists sync_vendor_enquiry_from_message on public.messages;
create trigger sync_vendor_enquiry_from_message
after insert on public.messages
for each row
when (new.conversation_id is not null)
execute function public.sync_vendor_enquiry_from_message();

create index if not exists vendor_enquiries_conversation_idx
  on public.vendor_enquiries(conversation_id)
  where conversation_id is not null;


-- Replace two legacy seller-notification triggers with one notification that
-- opens the actual conversation. This prevents duplicate alerts and dead WhatsApp links.
drop trigger if exists notify_listing_enquiry_after_insert on public.vendor_enquiries;
drop trigger if exists vendor_enquiry_notify_seller on public.vendor_enquiries;
drop trigger if exists notify_vendor_enquiry_once on public.vendor_enquiries;

create or replace function public.notify_vendor_enquiry_once()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner_id uuid;
  v_listing_title text;
  v_buyer_name text;
begin
  select v.owner_id, l.title
    into v_owner_id, v_listing_title
  from public.vendors v
  left join public.listings l on l.id = new.listing_id
  where v.id = new.vendor_id;

  if v_owner_id is null or v_owner_id = new.customer_id then
    return new;
  end if;

  select coalesce(nullif(trim(p.display_name), ''), nullif(trim(p.username), ''), 'A FAPRESKI member')
    into v_buyer_name
  from public.profiles p
  where p.id = new.customer_id;

  insert into public.notifications(user_id, actor_id, kind, title, body, target_url)
  values (
    v_owner_id,
    new.customer_id,
    'listing_enquiry',
    'New marketplace enquiry',
    coalesce(v_buyer_name, 'A FAPRESKI member') || ' is interested in ' || coalesce(v_listing_title, 'your listing') || '. Open the conversation to reply.',
    case when new.conversation_id is not null
      then 'chat://' || new.conversation_id::text
      else 'listing://' || coalesce(new.listing_id::text, '')
    end
  );

  return new;
end;
$$;

revoke all on function public.notify_vendor_enquiry_once() from public, anon, authenticated;
create trigger notify_vendor_enquiry_once
after insert on public.vendor_enquiries
for each row execute function public.notify_vendor_enquiry_once();


-- PR #42 follow-up: centralize direct-chat creation and deleted-chat restoration.
-- SECURITY DEFINER is used only after explicit caller, recipient, privacy and block checks.
create or replace function public.open_or_restore_direct_conversation(p_recipient_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_requester_id uuid := auth.uid();
  v_user_a uuid;
  v_user_b uuid;
  v_conversation_id uuid;
  v_status text;
  v_privacy text;
  v_recipient_follows boolean := false;
begin
  if v_requester_id is null then
    raise exception 'Sign in to start a conversation.';
  end if;
  if p_recipient_id is null or p_recipient_id = v_requester_id then
    raise exception 'Choose another member.';
  end if;
  if not exists (select 1 from auth.users where id = p_recipient_id) then
    raise exception 'Member account not found.';
  end if;
  if public.is_direct_message_blocked(v_requester_id, p_recipient_id) then
    raise exception 'This conversation is unavailable because one account has blocked the other.';
  end if;

  v_user_a := least(v_requester_id, p_recipient_id);
  v_user_b := greatest(v_requester_id, p_recipient_id);

  select c.id, c.status
    into v_conversation_id, v_status
  from public.conversations c
  where c.user_a = v_user_a and c.user_b = v_user_b;

  if v_conversation_id is not null then
    if v_status = 'declined' then
      raise exception 'This message request was declined. The other member must start a new chat.';
    end if;
    if v_status not in ('pending', 'accepted') then
      raise exception 'This conversation is no longer available.';
    end if;

    insert into public.conversation_user_state
      (user_id, conversation_id, cleared_at, deleted_at, updated_at)
    values (v_requester_id, v_conversation_id, now(), null, now())
    on conflict (user_id, conversation_id) do update
      set cleared_at = case
            when public.conversation_user_state.deleted_at is not null then now()
            else public.conversation_user_state.cleared_at
          end,
          deleted_at = null,
          updated_at = now();

    return v_conversation_id;
  end if;

  select coalesce(p.message_privacy, 'everyone')
    into v_privacy
  from public.profiles p
  where p.id = p_recipient_id;

  if v_privacy is null or v_privacy = 'nobody' then
    raise exception 'This member is not accepting new conversations.';
  end if;

  select exists (
    select 1 from public.community_follows f
    where f.follower_id = p_recipient_id
      and f.followed_id = v_requester_id
  ) into v_recipient_follows;

  if v_privacy = 'following' and not v_recipient_follows then
    raise exception 'This member only accepts requests from people they follow.';
  end if;

  insert into public.conversations (user_a, user_b, requested_by, status)
  values (
    v_user_a, v_user_b, v_requester_id,
    case when v_recipient_follows then 'accepted' else 'pending' end
  )
  on conflict (user_a, user_b) do nothing
  returning id into v_conversation_id;

  if v_conversation_id is null then
    select c.id, c.status into v_conversation_id, v_status
    from public.conversations c
    where c.user_a = v_user_a and c.user_b = v_user_b;
    if v_status = 'declined' then
      raise exception 'This message request was declined. The other member must start a new chat.';
    end if;
    if v_status not in ('pending', 'accepted') then
      raise exception 'This conversation is no longer available.';
    end if;
  end if;

  insert into public.conversation_user_state
    (user_id, conversation_id, cleared_at, deleted_at, updated_at)
  values (v_requester_id, v_conversation_id, now(), null, now())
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

revoke all on function public.open_or_restore_direct_conversation(uuid) from public, anon;
grant execute on function public.open_or_restore_direct_conversation(uuid) to authenticated;
