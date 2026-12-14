-- Hardening: recipient-only accept/decline and strict nobody privacy.
create or replace function public.guard_direct_conversation_update()
returns trigger language plpgsql security invoker set search_path=public as $$
begin
 if auth.uid() is null or new.id is distinct from old.id
    or new.user_a is distinct from old.user_a or new.user_b is distinct from old.user_b
    or new.requested_by is distinct from old.requested_by
    or new.created_at is distinct from old.created_at
    or old.status <> 'pending' or new.status not in ('accepted','declined')
    or auth.uid() = old.requested_by then
   raise exception 'Only the recipient may accept or decline a pending request';
 end if;
 return new;
end;
$$;
drop trigger if exists guard_direct_conversation_update on public.conversations;
create trigger guard_direct_conversation_update before update on public.conversations for each row execute function public.guard_direct_conversation_update();

drop policy if exists "requesters create permitted conversations" on public.conversations;
create policy "requesters create permitted conversations" on public.conversations for insert to authenticated
with check (
 requested_by=auth.uid() and (auth.uid()=user_a or auth.uid()=user_b)
 and status in ('pending','accepted') and not public.is_direct_message_blocked(user_a,user_b)
 and ((status='accepted' and exists(select 1 from public.profiles p
  where p.id=case when auth.uid()=user_a then user_b else user_a end
   and p.message_privacy in ('everyone','following')
   and exists(select 1 from public.community_follows f where f.follower_id=p.id and f.followed_id=auth.uid())))
 or (status='pending' and exists(select 1 from public.profiles p
  where p.id=case when auth.uid()=user_a then user_b else user_a end
   and (p.message_privacy='everyone' or (p.message_privacy='following'
    and exists(select 1 from public.community_follows f where f.follower_id=p.id and f.followed_id=auth.uid())))))
);
