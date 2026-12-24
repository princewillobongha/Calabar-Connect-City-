-- Allow the listing foreign-key cleanup to null messages.listing_id
-- without treating it as a recipient read-receipt update.
create or replace function public.guard_direct_message_read_receipt()
returns trigger
language plpgsql
set search_path = public
as $function$
begin
  if new.id is not distinct from old.id
     and new.conversation_id is not distinct from old.conversation_id
     and new.group_id is not distinct from old.group_id
     and new.sender_id is not distinct from old.sender_id
     and new.body is not distinct from old.body
     and new.image_url is not distinct from old.image_url
     and new.created_at is not distinct from old.created_at
     and new.read_at is not distinct from old.read_at
     and old.listing_id is not null
     and new.listing_id is null then
    return new;
  end if;

  if auth.uid() is null or auth.uid() = old.sender_id
     or new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.group_id is distinct from old.group_id
     or new.sender_id is distinct from old.sender_id
     or new.body is distinct from old.body
     or new.image_url is distinct from old.image_url
     or new.listing_id is distinct from old.listing_id
     or new.created_at is distinct from old.created_at
     or old.read_at is not null
     or new.read_at is null then
    raise exception 'Only the recipient may mark an unread direct message as read';
  end if;
  return new;
end;
$function$;
