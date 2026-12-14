-- Direct messages: privacy/request lifecycle, secure RLS, private media and notification trigger.
alter table public.profiles add column if not exists message_privacy text not null default 'everyone';
alter table public.profiles drop constraint if exists profiles_message_privacy_check;
alter table public.profiles add constraint profiles_message_privacy_check check(message_privacy in ('everyone','following','nobody'));

alter table public.conversations add column if not exists status text not null default 'accepted';
alter table public.conversations add column if not exists requested_by uuid references public.profiles(id) on delete set null;
alter table public.conversations drop constraint if exists conversations_status_check;
alter table public.conversations add constraint conversations_status_check check(status in ('pending','accepted','declined'));
alter table public.conversations drop constraint if exists conversations_distinct_members_check;
alter table public.conversations add constraint conversations_distinct_members_check check(user_a <> user_b);
alter table public.conversations drop constraint if exists conversations_canonical_pair_check;
alter table public.conversations add constraint conversations_canonical_pair_check check(user_a < user_b);
create unique index if not exists conversations_user_pair_unique on public.conversations(user_a,user_b);

create or replace function public.is_direct_message_blocked(member_one uuid, member_two uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.user_blocks b where (b.blocker_id=member_one and b.blocked_id=member_two) or (b.blocker_id=member_two and b.blocked_id=member_one)); $$;
revoke all on function public.is_direct_message_blocked(uuid,uuid) from public;
grant execute on function public.is_direct_message_blocked(uuid,uuid) to authenticated;

drop policy if exists "users create conversations" on public.conversations;
drop policy if exists "participants see conversations" on public.conversations;
drop policy if exists "requesters create permitted conversations" on public.conversations;
drop policy if exists "recipients respond to pending requests" on public.conversations;
create policy "participants see conversations" on public.conversations for select to authenticated
using((auth.uid()=user_a or auth.uid()=user_b) and not public.is_direct_message_blocked(user_a,user_b));
create policy "requesters create permitted conversations" on public.conversations for insert to authenticated
with check(requested_by=auth.uid() and (auth.uid()=user_a or auth.uid()=user_b) and status in ('pending','accepted')
and not public.is_direct_message_blocked(user_a,user_b)
and ((status='accepted' and exists(select 1 from public.community_follows f where f.follower_id=case when auth.uid()=user_a then user_b else user_a end and f.followed_id=auth.uid()))
or (status='pending' and exists(select 1 from public.profiles p where p.id=case when auth.uid()=user_a then user_b else user_a end
and (p.message_privacy='everyone' or (p.message_privacy='following' and exists(select 1 from public.community_follows f where f.follower_id=p.id and f.followed_id=auth.uid()))))));
create policy "recipients respond to pending requests" on public.conversations for update to authenticated
using(status='pending' and requested_by<>auth.uid() and (auth.uid()=user_a or auth.uid()=user_b))
with check(status in ('accepted','declined') and requested_by<>auth.uid() and (auth.uid()=user_a or auth.uid()=user_b));

drop policy if exists "participants see direct messages" on public.messages;
drop policy if exists "participants send messages" on public.messages;
drop policy if exists "conversation members read messages" on public.messages;
drop policy if exists "members send allowed messages" on public.messages;
create policy "conversation members read messages" on public.messages for select to authenticated
using((conversation_id is not null and exists(select 1 from public.conversations c where c.id=messages.conversation_id and (auth.uid()=c.user_a or auth.uid()=c.user_b) and not public.is_direct_message_blocked(c.user_a,c.user_b)))
or (group_id is not null and exists(select 1 from public.group_members gm where gm.group_id=messages.group_id and gm.user_id=auth.uid() and gm.status='active')));
create policy "members send allowed messages" on public.messages for insert to authenticated
with check(sender_id=auth.uid() and ((conversation_id is not null and group_id is null and exists(select 1 from public.conversations c where c.id=messages.conversation_id and (auth.uid()=c.user_a or auth.uid()=c.user_b) and c.status in ('pending','accepted') and not public.is_direct_message_blocked(c.user_a,c.user_b) and (c.status='accepted' or (c.status='pending' and c.requested_by=auth.uid() and not exists(select 1 from public.messages m where m.conversation_id=c.id and m.sender_id=auth.uid())))))
or (group_id is not null and conversation_id is null and exists(select 1 from public.group_members gm where gm.group_id=messages.group_id and gm.user_id=auth.uid() and gm.status='active')));

drop policy if exists "participants mark messages read" on public.messages;
create policy "participants mark messages read" on public.messages for update to authenticated
using(sender_id<>auth.uid() and conversation_id is not null and exists(select 1 from public.conversations c where c.id=messages.conversation_id and (auth.uid()=c.user_a or auth.uid()=c.user_b)))
with check(sender_id<>auth.uid() and read_at is not null and conversation_id is not null and exists(select 1 from public.conversations c where c.id=messages.conversation_id and (auth.uid()=c.user_a or auth.uid()=c.user_b)));
create or replace function public.guard_direct_message_read_receipt() returns trigger language plpgsql security invoker set search_path=public as $$
begin
if auth.uid() is null or auth.uid()=old.sender_id or new.id is distinct from old.id or new.conversation_id is distinct from old.conversation_id or new.group_id is distinct from old.group_id or new.sender_id is distinct from old.sender_id or new.body is distinct from old.body or new.image_url is distinct from old.image_url or new.listing_id is distinct from old.listing_id or new.created_at is distinct from old.created_at or old.read_at is not null or new.read_at is null then raise exception 'Only recipient may mark an unread direct message read'; end if; return new; end; $$;
drop trigger if exists guard_direct_message_read_receipt on public.messages;
create trigger guard_direct_message_read_receipt before update on public.messages for each row execute function public.guard_direct_message_read_receipt();

create or replace function public.notify_direct_message_recipient() returns trigger language plpgsql security definer set search_path=public as $$
declare recipient uuid; preview text;
begin
if new.conversation_id is null then return new; end if;
select case when c.user_a=new.sender_id then c.user_b else c.user_a end into recipient from public.conversations c where c.id=new.conversation_id;
if recipient is not null then preview:=case when coalesce(new.body,'')<>'' then left(new.body,140) when new.image_url is not null then 'Sent you a photo' else 'Sent you a message' end;
insert into public.notifications(user_id,actor_id,kind,title,body,target_url) values(recipient,new.sender_id,'direct_message','New message',preview,'chat://'||new.conversation_id::text); end if;
return new; end; $$;
drop trigger if exists notify_direct_message_recipient on public.messages;
create trigger notify_direct_message_recipient after insert on public.messages for each row execute function public.notify_direct_message_recipient();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('direct-messages','direct-messages',false,8388608,array['image/jpeg','image/png','image/webp','image/gif']) on conflict(id) do update set public=false,file_size_limit=8388608,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "direct message members read media" on storage.objects;
drop policy if exists "direct message members upload media" on storage.objects;
drop policy if exists "direct message owners delete media" on storage.objects;
create policy "direct message members read media" on storage.objects for select to authenticated using(bucket_id='direct-messages' and exists(select 1 from public.conversations c where c.id::text=(storage.foldername(name))[1] and (auth.uid()=c.user_a or auth.uid()=c.user_b) and not public.is_direct_message_blocked(c.user_a,c.user_b)));
create policy "direct message members upload media" on storage.objects for insert to authenticated with check(bucket_id='direct-messages' and (storage.foldername(name))[2]=auth.uid()::text and exists(select 1 from public.conversations c where c.id::text=(storage.foldername(name))[1] and (auth.uid()=c.user_a or auth.uid()=c.user_b) and c.status in ('pending','accepted') and not public.is_direct_message_blocked(c.user_a,c.user_b)));
create policy "direct message owners delete media" on storage.objects for delete to authenticated using(bucket_id='direct-messages' and (storage.foldername(name))[2]=auth.uid()::text);
