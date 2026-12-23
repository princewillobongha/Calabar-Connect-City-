-- PR #42: link marketplace enquiries to their direct conversation and
-- create one enquiry record per buyer/listing from the first listing message.
-- Preserve all existing enquiry rows; no historical records are deleted.

alter table public.vendor_enquiries
  add column if not exists conversation_id uuid references public.conversations(id) on delete set null;

-- Existing production data was checked for duplicate (customer, listing) pairs
-- before adding this unique key. Null listing_id remains available for general enquiries.
create unique index if not exists vendor_enquiries_customer_listing_unique
  on public.vendor_enquiries(customer_id, listing_id)
  where listing_id is not null;

-- Two existing AFTER INSERT triggers both incremented listings.order_count.
-- Keep the newer timestamp-aware trigger and remove the duplicate legacy increment.
drop trigger if exists increment_listing_enquiries on public.vendor_enquiries;

create or replace function public.create_vendor_enquiry_from_listing_message()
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
begin
  if new.conversation_id is null or new.listing_id is null then
    return new;
  end if;

  select l.vendor_id, v.owner_id, l.title
    into v_vendor_id, v_owner_id, v_listing_title
  from public.listings l
  join public.vendors v on v.id = l.vendor_id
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

  insert into public.vendor_enquiries
    (vendor_id, customer_id, listing_id, conversation_id, message, status)
  values
    (v_vendor_id, v_buyer_id, new.listing_id, new.conversation_id,
     coalesce(nullif(trim(new.body), ''), 'Buyer contacted you about: ' || coalesce(v_listing_title, 'your listing')),
     'new')
  on conflict (customer_id, listing_id) where listing_id is not null
  do update set
    conversation_id = coalesce(public.vendor_enquiries.conversation_id, excluded.conversation_id);

  return new;
end;
$$;

revoke all on function public.create_vendor_enquiry_from_listing_message() from public, anon, authenticated;

drop trigger if exists create_vendor_enquiry_from_listing_message on public.messages;
create trigger create_vendor_enquiry_from_listing_message
after insert on public.messages
for each row
when (new.conversation_id is not null and new.listing_id is not null)
execute function public.create_vendor_enquiry_from_listing_message();

create index if not exists vendor_enquiries_conversation_idx
  on public.vendor_enquiries(conversation_id)
  where conversation_id is not null;
