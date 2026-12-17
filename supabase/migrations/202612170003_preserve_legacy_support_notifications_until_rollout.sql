-- Preserve the current production admin-support notification path until the preview UI is promoted.
-- The new preview Support Inbox writes to conversations/messages and does not use this legacy table.
drop trigger if exists notify_admin_support_message on public.admin_support_messages;
create trigger notify_admin_support_message
after insert on public.admin_support_messages
for each row execute function public.notify_admin_support_message();