-- Indexes for fast inbox previews, opening a conversation, and unread-message lookups.
create index if not exists messages_conversation_created_at_idx
  on public.messages (conversation_id, created_at desc)
  where conversation_id is not null;

create index if not exists messages_unread_conversation_created_at_idx
  on public.messages (conversation_id, created_at desc)
  where conversation_id is not null and read_at is null;
