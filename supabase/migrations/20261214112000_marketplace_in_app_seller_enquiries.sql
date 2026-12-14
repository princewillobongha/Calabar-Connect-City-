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
revoke execute on function public.notify_direct_message_recipient() from authenticated;

drop trigger if exists notify_direct_message_recipient on public.messages;
create trigger notify_direct_message_recipient
after insert on public.messages
for each row execute function public.notify_direct_message_recipient();


-- A product reference can only be attached when the conversation partner owns
-- that currently available listing. Group messages cannot carry listing context.
drop policy if exists "members send allowed messages" on public.messages;
create policy "members send allowed messages" on public.messages
for insert to authenticated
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
              and not exists (
                select 1 from public.messages m
                where m.conversation_id = c.id and m.sender_id = auth.uid()
              )
            )
          )
          and (
            messages.listing_id is null
            or exists (
              select 1
              from public.listings l
              join public.vendors v on v.id = l.vendor_id
              where l.id = messages.listing_id
                and v.owner_id = case when auth.uid() = c.user_a then c.user_b else c.user_a end
                and l.is_available = true
                and l.sale_status = 'available'
            )
          )
      )
    )
    or (
      group_id is not null
      and conversation_id is null
      and listing_id is null
      and exists (
        select 1 from public.group_members gm
        where gm.group_id = messages.group_id
          and gm.user_id = auth.uid()
          and gm.status = 'active'
      )
    )
  )
);
