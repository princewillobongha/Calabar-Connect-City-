-- Fix mention notifications for both community_posts and community_group_posts.
-- community_posts has no group_id column, so only read NEW.group_id for group-post triggers.
create or replace function public.notify_tagged_community_members()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_actor text;
  v_target uuid;
  v_target_url text;
  v_content_label text;
begin
  select coalesce(display_name, username, 'A member')
    into v_actor
    from public.profiles
   where id = new.author_id;

  if tg_table_name = 'community_group_posts' then
    v_target_url := 'group-post://' || new.group_id::text || '/' || new.id::text;
    v_content_label := 'group post.';
  else
    v_target_url := 'post://' || new.id::text;
    v_content_label := 'community post.';
  end if;

  foreach v_target in array coalesce(new.mentioned_user_ids, '{}'::uuid[]) loop
    if v_target <> new.author_id
       and exists (select 1 from public.profiles where id = v_target) then
      insert into public.notifications
        (user_id, actor_id, kind, title, body, target_url)
      values
        (v_target, new.author_id, 'mention', 'You were mentioned',
         coalesce(v_actor, 'A member') || ' mentioned you in a ' || v_content_label,
         v_target_url);
    end if;
  end loop;

  return new;
end;
$function$;
