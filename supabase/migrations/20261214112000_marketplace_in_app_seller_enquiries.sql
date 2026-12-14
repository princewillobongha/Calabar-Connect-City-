-- Product-aware in-app seller enquiries and seller notifications.
alter table public.messages
  add column if not exists listing_id uuid references public.listings(id) on delete set null;

-- Retire the older generic direct-message trigger to avoid duplicate notifications.
drop trigger if exists on_direct_message_notification on public.messages;

create or replace function public.notify_direct_message_recipient()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  recipient uuid;
  preview text;
  product_title text;
begin
  if new.conversation_id is null then return new; end if;

  select case when c.user_a = new.sender_id then c.user_b else c.user_a end
    into recipient
  from public.conversations c
  where c.id = new.conversation_id;

  if new.listing_id is not null then
    select l.title into product_title
    from public.listings l
    where l.id = new.listing_id;
  end if;

  if recipient is not null then
    preview := case
      when product_title is not null then 'Product enquiry: ' || left(product_title, 100) || ' — ' || left(coalesce(new.body, 'The buyer is interested in this product.'), 100)
      when coalesce(new.body, '') <> '' then left(new.body, 140)
      when new.image_url is not null then 'Sent you a photo'
      else 'Sent you a message'
    end;

    insert into public.notifications(user_id, actor_id, kind, title, body, target_url)
    values (
      recipient,
      new.sender_id,
      'direct_message',
      case when product_title is not null then 'New product enquiry' else 'New message' end,
      preview,
      'chat://' || new.conversation_id::text
    );
  end if;

  return new;
end;
$$;

revoke all on function public.notify_direct_message_recipient() from public, anon;
grant execute on function public.notify_direct_message_recipient() to authenticated;

drop trigger if exists notify_direct_message_recipient on public.messages;
create trigger notify_direct_message_recipient
after insert on public.messages
for each row execute function public.notify_direct_message_recipient();
