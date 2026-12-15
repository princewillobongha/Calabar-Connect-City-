create table if not exists public.user_cart_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id uuid not null,
  listing_snapshot jsonb not null check (jsonb_typeof(listing_snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

alter table public.user_cart_items enable row level security;

grant select, insert, update, delete on public.user_cart_items to authenticated;

drop policy if exists "Users can view their own cart items" on public.user_cart_items;
create policy "Users can view their own cart items"
  on public.user_cart_items for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can add items to their own cart" on public.user_cart_items;
create policy "Users can add items to their own cart"
  on public.user_cart_items for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own cart items" on public.user_cart_items;
create policy "Users can update their own cart items"
  on public.user_cart_items for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can remove items from their own cart" on public.user_cart_items;
create policy "Users can remove items from their own cart"
  on public.user_cart_items for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists user_cart_items_user_created_idx
  on public.user_cart_items (user_id, created_at desc);