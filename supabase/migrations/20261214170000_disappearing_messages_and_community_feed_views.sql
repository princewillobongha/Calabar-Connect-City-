-- Per-conversation disappearing messages and community feed view history.
alter table public.conversations
  add column if not exists disappearing_seconds integer not null default 0
  check (disappearing_seconds in (0, 86400, 604800, 7776000));

alter table public.messages
  add column if not exists expires_at timestamptz;

create index if not exists messages_expires_at_idx
  on public.messages (expires_at)
  where expires_at is not null;

create or replace function public.apply_message_expiry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  duration_seconds integer;
begin
  if new.conversation_id is not null then
    select disappearing_seconds into duration_seconds
    from public.conversations where id = new.conversation_id;
    if coalesce(duration_seconds, 0) > 0 then
      new.expires_at := new.created_at + make_interval(secs => duration_seconds);
    else
      new.expires_at := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists messages_apply_expiry on public.messages;
create trigger messages_apply_expiry
before insert on public.messages
for each row execute function public.apply_message_expiry();

create or replace function public.set_conversation_disappearing(
  p_conversation_id uuid,
  p_duration_seconds integer
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  changed_at timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_duration_seconds not in (0, 86400, 604800, 7776000) then
    raise exception 'Unsupported disappearing-message duration';
  end if;
  update public.conversations
     set disappearing_seconds = p_duration_seconds
   where id = p_conversation_id
     and (user_a = auth.uid() or user_b = auth.uid())
     and status = 'accepted';
  if not found then
    raise exception 'Conversation not found or not available';
  end if;
  return changed_at;
end;
$$;

revoke all on function public.set_conversation_disappearing(uuid, integer) from public;
grant execute on function public.set_conversation_disappearing(uuid, integer) to authenticated;

create table if not exists public.community_post_views (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists community_post_views_user_viewed_idx
  on public.community_post_views(user_id, viewed_at desc);
alter table public.community_post_views enable row level security;
drop policy if exists "Users manage their own community post views" on public.community_post_views;
create policy "Users manage their own community post views"
  on public.community_post_views for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create or replace function public.purge_expired_direct_messages()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed_count integer;
begin
  delete from public.messages
   where expires_at is not null and expires_at <= now();
  get diagnostics removed_count = row_count;
  return removed_count;
end;
$$;

revoke all on function public.purge_expired_direct_messages() from public, anon, authenticated;

-- Install a daily cleanup job when pg_cron is available in this Supabase project.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    if not exists (select 1 from cron.job where jobname = 'purge-expired-direct-messages') then
      perform cron.schedule(
        'purge-expired-direct-messages',
        '* * * * *',
        'select public.purge_expired_direct_messages();'
      );
    end if;
  end if;
exception when others then
  raise notice 'pg_cron cleanup was not scheduled: %', sqlerrm;
end;
$$;
