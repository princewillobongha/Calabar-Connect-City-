-- Restrict trigger-only SECURITY DEFINER functions and notify only an author's followers.
revoke all on function public.apply_message_expiry() from public, anon, authenticated;
revoke all on function public.restore_deleted_conversation_for_recipient() from public, anon, authenticated;

revoke all on function public.set_conversation_disappearing(uuid, integer) from public, anon, authenticated;
grant execute on function public.set_conversation_disappearing(uuid, integer) to authenticated;

revoke all on function public.clear_direct_conversation(uuid) from public, anon, authenticated;
grant execute on function public.clear_direct_conversation(uuid) to authenticated;

revoke all on function public.delete_direct_conversation(uuid) from public, anon, authenticated;
grant execute on function public.delete_direct_conversation(uuid) to authenticated;

revoke all on function public.purge_expired_direct_messages() from public, anon, authenticated;

create or replace function public.notify_new_community_post()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_name text;
begin
  if new.category = 'Repost' then
    return new;
  end if;

  select coalesce(display_name, username, 'A member')
    into v_name
    from public.profiles
   where id = new.author_id;

  insert into public.notifications (user_id, actor_id, kind, title, body, target_url)
  select f.follower_id,
         new.author_id,
         'community_post',
         'New community post',
         coalesce(v_name, 'A member') || ' shared a new community post.',
         'post://' || new.id::text
    from public.community_follows f
   where f.followed_id = new.author_id
     and f.follower_id <> new.author_id;

  return new;
end;
$$;
