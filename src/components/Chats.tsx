import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, BadgeCheck, Check, CheckCheck, ImagePlus, MessageCircle, MoreHorizontal, Plus, Search, Send, Settings, ShieldAlert, ShieldCheck, UserRound, UsersRound, ChevronRight, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { api } from '../lib/supabase';
import { useConfirmDialog } from './ConfirmDialog';
import PostLinkPreview from './PostLinkPreview';

type Member = { id: string; username?: string | null; display_name?: string | null; avatar_url?: string | null; is_verified?: boolean; verified_until?: string | null; presence?: string; presence_visible?: boolean; message_privacy?: 'everyone' | 'following' | 'nobody'; support_verified?: boolean };
type ChatMessage = { id: string; conversation_id: string; sender_id: string; body?: string | null; image_url?: string | null; image_display_url?: string | null; read_at?: string | null; created_at: string; expires_at?: string | null; sender?: Member; listing_id?: string | null; message_type?: 'text' | 'shared_post' };
type ProductEnquiry = { id: string; title: string; price: string; image?: string; vendor_owner_id?: string; vendor?: string; sale_status?: string };
type ChatProduct = ProductEnquiry & { description?: string; location?: string; contextType?: 'job'|'opportunity' };
type Conversation = { id: string; user_a: string; user_b: string; status: 'pending' | 'accepted' | 'declined'; requested_by?: string | null; created_at: string; disappearing_seconds?: number; other?: Member; preview?: ChatMessage; unread?: number; is_support_conversation?: boolean; ai_mode?: 'active'|'paused'|'human_takeover'; assigned_agent_id?: string | null };

const displayName = (member?: Member | null) => member?.display_name || member?.username || 'Calabar member';
const initials = (member?: Member | null) => displayName(member).trim().slice(0, 1).toUpperCase() || 'M';
const formatTime = (value?: string) => value ? new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
const formatDay = (value?: string) => value ? new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '';
const isAdminVerified = (member?: Member | null) => !!member?.is_verified && !!member?.verified_until && new Date(member.verified_until).getTime() > Date.now();
const renderMessageBody = (value:string) => String(value||'').split(/(https?:\/\/[^\s]+)/g).map((part,index)=>{
  if (!/^https?:\/\//i.test(part)) return part;
  const postMatch = part.match(/\/share\/post\/([^/?#]+)/i);
  if (postMatch) {
    let postId = postMatch[1];
    try { postId = decodeURIComponent(postId); } catch {}
    return <PostLinkPreview key={index} url={part} postId={postId}/>;
  }
  return <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="chat-message-link">{part}</a>;
});

export default function Chats({ userId, onNotice, onSignIn, onOpenProfile, productEnquiry, onProductEnquiryHandled, onUnreadChats, onExit, isAdmin = false, openConversationId, onConversationOpened }: { userId?: string; isAdmin?: boolean; onExit?: () => void; onNotice: (message: string) => void; onSignIn: () => void; onOpenProfile: (id: string) => void; productEnquiry?: ChatProduct | null; onProductEnquiryHandled?: () => void; onUnreadChats?: (count: number) => void; openConversationId?: string; onConversationOpened?: () => void }) {
  const { confirm: confirmAction, dialog: confirmDialog } = useConfirmDialog();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lastMessageSenderId, setLastMessageSenderId] = useState<string | null>(null);
  const [activeProductContext, setActiveProductContext] = useState<ChatProduct | null>(null);
  const [pendingProductMessage, setPendingProductMessage] = useState(false);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [olderMessagesLoading, setOlderMessagesLoading] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [search, setSearch] = useState('');
  const [composeSearch, setComposeSearch] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [people, setPeople] = useState<Member[]>([]);
  const [followedMembers, setFollowedMembers] = useState<Member[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [tab, setTab] = useState<'inbox' | 'requests'>('inbox');
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [privacy, setPrivacy] = useState<'everyone' | 'following' | 'nobody'>('everyone');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [actionOpen, setActionOpen] = useState(false);
  const [blockedMembers, setBlockedMembers] = useState<Member[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const messagesViewportRef = useRef<HTMLDivElement | null>(null);
  const oldestMessageCursorRef = useRef<string | null>(null);
  const loadingOlderRef = useRef(false);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const settingsSheetRef = useRef<HTMLDivElement | null>(null);
  const inboxLoadedRef = useRef(false);
  const selectedConversationRef = useRef<Conversation | null>(null);
  const conversationsRef = useRef<Conversation[]>([]);
  const clearedAtByConversationRef = useRef<Map<string, string | null>>(new Map());
  useEffect(() => { selectedConversationRef.current = selected; }, [selected]);
  useEffect(() => { conversationsRef.current = conversations; }, [conversations]);
  const chatViewportRef = useRef<HTMLElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const lastListScroll = useRef(0);
  const [composeVisible, setComposeVisible] = useState(true);
  useLayoutEffect(() => {
    if (selected) return;
    const list = chatViewportRef.current?.querySelector('.chat-list') as HTMLElement | null;
    const scrollTop = list?.scrollTop ?? lastListScroll.current;
    setComposeVisible(scrollTop < 12);
  }, [selected?.id]);
  useEffect(() => {
    if (!selected) return;
    const root = chatViewportRef.current;
    const viewport = window.visualViewport;
    if (!root || !viewport) return;
    const adminWorkspace = root.closest('.admin-dashboard-modal.admin-workspace-open') as HTMLElement | null;
    const syncViewport = () => {
      const height = viewport.height + 'px';
      const offset = viewport.offsetTop + 'px';
      root.style.setProperty('--chat-visual-height', height);
      root.style.setProperty('--chat-visual-offset', offset);
      adminWorkspace?.style.setProperty('--chat-visual-height', height);
      adminWorkspace?.style.setProperty('--chat-visual-offset', offset);
    };
    syncViewport();
    viewport.addEventListener('resize', syncViewport);
    viewport.addEventListener('scroll', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      viewport.removeEventListener('resize', syncViewport);
      viewport.removeEventListener('scroll', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      root.style.removeProperty('--chat-visual-height');
      root.style.removeProperty('--chat-visual-offset');
      adminWorkspace?.style.removeProperty('--chat-visual-height');
      adminWorkspace?.style.removeProperty('--chat-visual-offset');
    };
  }, [selected?.id]);

  const handleListScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const next = event.currentTarget.scrollTop;
    if (next < 12 || next < lastListScroll.current - 3) setComposeVisible(true);
    else if (next > lastListScroll.current + 3) setComposeVisible(false);
    lastListScroll.current = next;
  };

  useEffect(() => {
    if (!productEnquiry || !userId) return;
    let cancelled = false;
    const openProductConversation = async () => {
      if (productEnquiry.sale_status === 'sold') { onNotice('This item has been marked SOLD by the seller.'); onProductEnquiryHandled?.(); return; }
      const sellerId = productEnquiry.vendor_owner_id;
      if (!sellerId || sellerId === userId) { onNotice('You cannot contact yourself about your own listing.'); onProductEnquiryHandled?.(); return; }
      try {
        const { data: seller, error: sellerError } = await supabase.from('profiles')
          .select('id,username,display_name,avatar_url,is_verified,verified_until,presence,presence_visible')
          .eq('id', sellerId).single();
        if (sellerError) throw sellerError;
        // Use the guarded database RPC for both creating and restoring a seller chat.
        // This keeps privacy, block and participant checks in one authoritative path.
        const { data: conversationId, error: openError } = await supabase.rpc('open_or_restore_direct_conversation', { p_recipient_id: sellerId });
        if (openError) throw openError;
        const { data: conversation, error: conversationError } = await supabase.from('conversations').select('*').eq('id', conversationId).single();
        if (conversationError) throw conversationError;
        if (cancelled) return;
        setActiveProductContext(productEnquiry);
        setPendingProductMessage(true);
        setTab('inbox');
        setSearch('');
        setDraft(productEnquiry.contextType ? ('Hi ' + displayName(seller) + ', I found your ' + productEnquiry.contextType + ' "' + productEnquiry.title + '" on Fapreski. I’m interested and would appreciate more information about the application and next steps. Thank you.') : ('Hi ' + displayName(seller) + ', I found your listing "' + productEnquiry.title + '" on Fapreski (' + productEnquiry.price + '). I’m interested. Is it still available? Please share the next steps. Thank you.'));
        setComposeOpen(false);
        // Refresh the inbox before selecting this conversation. Otherwise a stale
        // selection from a previously deleted chat can clear the seller chat.
        await loadInbox();
        if (cancelled) return;
        setSelected({ ...conversation, other: seller } as Conversation);
        onProductEnquiryHandled?.();
      } catch (error: any) {
        if (!cancelled) onNotice(error?.message || 'Could not open the seller conversation.');
        onProductEnquiryHandled?.();
      }
    };
    void openProductConversation();
    return () => { cancelled = true; };
  }, [productEnquiry?.id, userId]);

  const loadInbox = useCallback(async () => {
    if (!userId) { setConversations([]); setLoading(false); return; }
    if (!inboxLoadedRef.current) setLoading(true);
    try {
      if (!isAdmin) {
        // The official support row is rendered independently below. If the
        // additive support migration is not deployed yet, keep the member's
        // ordinary inbox usable instead of failing the entire inbox load.
        await supabase.rpc('ensure_fapreski_support_conversation');
      }
      const supportQuery = supabase.from('admin_support_conversations').select('conversation_id,admin_id,member_id,ai_mode,assigned_agent_id').eq(isAdmin ? 'admin_id' : 'member_id', userId);
      const [{ data: rows, error }, { data: ownProfile, error: profileError }, { data: userStates, error: stateError }, { data: supportRows, error: supportError }] = await Promise.all([
        supabase.from('conversations').select('*').or('user_a.eq.' + userId + ',user_b.eq.' + userId).in('status', ['accepted', 'pending']).order('created_at', { ascending: false }).limit(150),
        supabase.from('profiles').select('message_privacy').eq('id', userId).maybeSingle(),
        supabase.from('conversation_user_state').select('conversation_id,cleared_at,deleted_at').eq('user_id', userId),
        supportQuery,
      ]);
      if (error) throw error;
      if (profileError) throw profileError;
      if (stateError) throw stateError;
      if (supportError) throw supportError;
      setPrivacy(ownProfile?.message_privacy || 'everyone');
      const allConversationRows = (rows || []) as any[];
      if (!allConversationRows.length) { setConversations([]); setSelected(null); return; }
      const stateMap = new Map((userStates || []).map((state:any) => [state.conversation_id, state]));
      clearedAtByConversationRef.current = new Map((userStates || []).map((state:any) => [state.conversation_id, state.cleared_at || null]));
      const conversationRows = allConversationRows.filter(row => !stateMap.get(row.id)?.deleted_at);
      if (!conversationRows.length) { setConversations([]); setSelected(null); return; }
      const otherIds = [...new Set(conversationRows.map(row => row.user_a === userId ? row.user_b : row.user_a))];
      const ids = conversationRows.map(row => row.id);
      const [{ data: members, error: memberError }, messageBatches] = await Promise.all([
        supabase.from('profiles').select('id,username,display_name,avatar_url,is_verified,verified_until,presence,presence_visible').in('id', otherIds),
        Promise.all(ids.map(async conversationId => {
          const { data, error } = await supabase.from('messages')
            .select('id,conversation_id,sender_id,body,image_url,read_at,created_at,expires_at,message_type')
            .eq('conversation_id', conversationId)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .limit(300);
          if (error) throw error;
          return data || [];
        })),
      ]);
      if (memberError) throw memberError;
      // Fetch each conversation independently. A single global 300-row limit can
      // omit the reply that should clear a pending badge in a busy inbox.
      const recent = messageBatches.flat();
      const memberMap = new Map((members || []).map((member: any) => [member.id, member]));
      const supportMap = new Map((supportRows || []).map((row:any) => [row.conversation_id, row]));
      const previewMap = new Map<string, ChatMessage>();
      for (const message of (recent || []) as ChatMessage[]) {
        const state:any = stateMap.get(message.conversation_id);
        if ((!state?.cleared_at || new Date(message.created_at) > new Date(state.cleared_at)) && !previewMap.has(message.conversation_id)) previewMap.set(message.conversation_id, message);
      }
      // Badges represent incoming messages that have not been opened/read yet.
      // Opening a conversation clears its badge; the user does not need to reply.
      const unreadMap = new Map<string, number>();
      for (const message of (recent || []) as ChatMessage[]) {
        if (message.sender_id === userId || message.read_at) continue;
        const state:any = stateMap.get(message.conversation_id);
        if (state?.cleared_at && message.created_at <= state.cleared_at) continue;
        unreadMap.set(message.conversation_id, (unreadMap.get(message.conversation_id) || 0) + 1);
      }
      const next = conversationRows.map(row => {
        const otherId = row.user_a === userId ? row.user_b : row.user_a;
        const support:any = supportMap.get(row.id);
        const original:any = memberMap.get(otherId);
        const isSupport = !!support;
        const other = support && support.admin_id === otherId
          ? { ...original, id: otherId, display_name: 'FAPRESKI SUPPORT', username: 'fapreski_support', is_verified: true, verified_until: '2999-12-31T23:59:59.000Z', support_verified: true }
          : original;
        return { ...row, other, is_support_conversation: isSupport, ai_mode: support?.ai_mode || 'active', assigned_agent_id: support?.assigned_agent_id || null, preview: previewMap.get(row.id), unread: unreadMap.get(row.id) || 0 };
      }) as Conversation[];
      next.sort((a, b) => Number(!!b.is_support_conversation) - Number(!!a.is_support_conversation) || Date.parse(b.preview?.created_at || b.created_at) - Date.parse(a.preview?.created_at || a.created_at));
      setConversations(next);
      const activeId = selectedConversationRef.current?.id;
      if (activeId) {
        const refreshed = next.find(item => item.id === activeId);
        if (refreshed) setSelected(refreshed);
        else setSelected(null);
      }
    } catch (error: any) {
      onNotice(error?.message || 'Could not load your chats. Please try again.');
    } finally {
      inboxLoadedRef.current = true;
      setLoading(false);
    }
  }, [userId, onNotice, isAdmin]);

  useEffect(() => {
    if (!openConversationId || !conversations.length) return;
    const conversation = conversations.find(item => item.id === openConversationId);
    if (!conversation) return;
    setTab('inbox');
    setSelected(conversation);
    onConversationOpened?.();
  }, [openConversationId, conversations, onConversationOpened]);

  const loadMessages = useCallback(async (conversationId: string) => {
    setMessagesLoading(true);
    setMessages([]);
    try {
      // Reuse cleared_at fetched with the inbox instead of waiting for another request.
      const clearedAt = clearedAtByConversationRef.current.get(conversationId);
      let messageQuery = supabase.from('messages').select('id,conversation_id,sender_id,body,image_url,read_at,created_at,expires_at,message_type').eq('conversation_id', conversationId);
      if (clearedAt) messageQuery = messageQuery.gt('created_at', clearedAt);
      let latestMessageQuery = supabase.from('messages').select('sender_id').eq('conversation_id', conversationId);
      if (clearedAt) latestMessageQuery = latestMessageQuery.gt('created_at', clearedAt);
      const [{ data, error }, { data: latestMessageRow, error: latestMessageError }] = await Promise.all([
        messageQuery.order('created_at', { ascending: false }).limit(60),
        latestMessageQuery.order('created_at', { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (error) throw error;
      if (latestMessageError) throw latestMessageError;
      setLastMessageSenderId(latestMessageRow?.sender_id || null);
      const pageRows = (data || []) as ChatMessage[];
      const rows = pageRows.slice().reverse();
      oldestMessageCursorRef.current = rows[0]?.created_at || null;
      setHasMoreMessages(pageRows.length === 60);

      // Show text immediately; private image signing continues in the background.
      setMessages(rows.map(row => ({ ...row, image_display_url: row.image_url || undefined })));
      setMessagesLoading(false);
      // Opening the conversation marks incoming messages as read immediately.
      // No reply is required to clear the inbox and navigation badges.
      if (!isAdmin) {
        const readAt = new Date().toISOString();
        const { error: readError } = await supabase.from('messages')
          .update({ read_at: readAt })
          .eq('conversation_id', conversationId)
          .neq('sender_id', userId)
          .is('read_at', null);
        if (readError) throw readError;
        setMessages(previous => previous.map(message =>
          message.sender_id !== userId && !message.read_at ? { ...message, read_at: readAt } : message
        ));
        setConversations(previous => previous.map(item =>
          item.id === conversationId ? { ...item, unread: 0 } : item
        ));
      }
      requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' }));

      const privateImages = rows.filter(row => row.image_url && !/^https?:\/\//i.test(row.image_url));
      if (privateImages.length) {
        void Promise.all(privateImages.map(async row => {
          const { data: signed } = await supabase.storage.from('direct-messages').createSignedUrl(row.image_url!, 3600);
          return { id: row.id, url: signed?.signedUrl };
        })).then(signedRows => {
          if (selectedConversationRef.current?.id !== conversationId) return;
          const signedMap = new Map(signedRows.map(item => [item.id, item.url]));
          setMessages(previous => previous.map(message => signedMap.has(message.id)
            ? { ...message, image_display_url: signedMap.get(message.id) }
            : message));
        });
      }
    } catch (error: any) {
      onNotice(error?.message || 'Could not load this conversation.');
    } finally {
      setMessagesLoading(false);
    }
  }, [userId, onNotice, isAdmin]);useEffect(() => {
    void loadInbox();
    const refreshInbox = () => { if (document.visibilityState === 'visible') void loadInbox(); };
    window.addEventListener('focus', refreshInbox);
    document.addEventListener('visibilitychange', refreshInbox);
    const channel = supabase.channel('direct-chat-live-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload: any) => {
        const conversationId = payload.new?.conversation_id || payload.old?.conversation_id;
        const activeId = selectedConversationRef.current?.id;
        if (payload.eventType === 'INSERT') {
          const incoming = payload.new as ChatMessage;
          const isIncoming = incoming.sender_id !== userId;
          const isOpen = activeId === conversationId;
          setConversations(previous => {
            const next = previous.map(item => item.id === conversationId ? { ...item, preview: incoming } : item);
            return next.sort((a, b) => Number(!!b.is_support_conversation) - Number(!!a.is_support_conversation) || Date.parse(b.preview?.created_at || b.created_at) - Date.parse(a.preview?.created_at || a.created_at));
          });
          // Recompute from the authoritative ordered message history instead of
          // incrementing/decrementing optimistically; events can arrive out of order.
          void loadInbox();
          if (isIncoming && isOpen) {
            const sender = selectedConversationRef.current?.other;
            const imageUrl = incoming.image_url || undefined;
            const hydrate = async () => {
              let image_display_url = imageUrl;
              if (imageUrl && !/^https?:\/\//i.test(imageUrl)) {
                const { data: signed } = await supabase.storage.from('direct-messages').createSignedUrl(imageUrl, 3600);
                image_display_url = signed?.signedUrl;
              }
              setMessages(previous => previous.some(message => message.id === incoming.id) ? previous : [...previous, { ...incoming, sender: sender || undefined, image_display_url }]);
              if (!isAdmin) {
                const readAt = new Date().toISOString();
                const { error: readError } = await supabase.from('messages').update({ read_at: readAt }).eq('id', incoming.id).is('read_at', null);
                if (!readError) {
                  setConversations(previous => previous.map(item => item.id === conversationId ? { ...item, unread: 0 } : item));
                  setMessages(previous => previous.map(message => message.id === incoming.id ? { ...message, read_at: readAt } : message));
                  void loadInbox();
                }
              }
              window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 20);
            };
            void hydrate();
          }
        } else if (payload.eventType === 'UPDATE' && activeId === conversationId) {
          setMessages(previous => previous.map(message => message.id === payload.new.id ? { ...message, ...payload.new } : message));
        } else if (payload.eventType === 'DELETE') {
          if (activeId === conversationId) setMessages(previous => previous.filter(message => message.id !== payload.old.id));
          if (conversationsRef.current.some(item => item.id === conversationId && item.preview?.id === payload.old.id)) void loadInbox();
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => { void loadInbox(); })
      .subscribe();
    return () => {
      window.removeEventListener('focus', refreshInbox);
      document.removeEventListener('visibilitychange', refreshInbox);
      void supabase.removeChannel(channel);
    };
  }, [userId, loadInbox, onNotice]);

  const loadOlderMessages = useCallback(async () => {
    const conversationId = selectedConversationRef.current?.id;
    const cursor = oldestMessageCursorRef.current;
    if (!conversationId || !cursor || !hasMoreMessages || loadingOlderRef.current) return;
    loadingOlderRef.current = true;
    setOlderMessagesLoading(true);
    const viewport = messagesViewportRef.current;
    const oldHeight = viewport?.scrollHeight || 0;
    const oldTop = viewport?.scrollTop || 0;
    try {
      let query = supabase.from('messages').select('id,conversation_id,sender_id,body,image_url,read_at,created_at,expires_at,message_type')
        .eq('conversation_id', conversationId).lt('created_at', cursor);
      const { data: state } = await supabase.from('conversation_user_state').select('cleared_at').eq('user_id', userId).eq('conversation_id', conversationId).maybeSingle();
      if (state?.cleared_at) query = query.gt('created_at', state.cleared_at);
      const { data, error } = await query.order('created_at', { ascending: false }).limit(60);
      if (error) throw error;
      const pageRows = (data || []) as ChatMessage[];
      if (!pageRows.length) { setHasMoreMessages(false); return; }
      const rows = pageRows.slice().reverse();
      const senderIds = [...new Set(rows.map(row => row.sender_id))];
      let senderRows: Member[] = [];
      if (senderIds.length) {
        const { data, error: senderError } = await supabase.from('profiles')
          .select('id,username,display_name,avatar_url,is_verified,verified_until')
          .in('id', senderIds);
        if (senderError) throw senderError;
        senderRows = (data || []) as Member[];
      }
      const senderMap = new Map<string, Member>(senderRows.map(member => [member.id, member]));
      const hydrated = await Promise.all(rows.map(async row => {
        let image_display_url = row.image_url || undefined;
        if (row.image_url && !/^https?:\/\//i.test(row.image_url)) {
          const { data: signed, error: signedError } = await supabase.storage.from('direct-messages').createSignedUrl(row.image_url, 3600);
          image_display_url = signedError ? undefined : signed?.signedUrl;
        }
        return { ...row, sender: senderMap.get(row.sender_id), image_display_url };
      }));
      oldestMessageCursorRef.current = rows[0]?.created_at || cursor;
      setHasMoreMessages(pageRows.length === 60);
      setMessages(previous => [...hydrated, ...previous.filter(message => !hydrated.some(older => older.id === message.id))]);
      requestAnimationFrame(() => {
        if (viewport) viewport.scrollTop = viewport.scrollHeight - oldHeight + oldTop;
      });
    } catch (error: any) {
      onNotice(error?.message || 'Could not load older messages.');
    } finally {
      loadingOlderRef.current = false;
      setOlderMessagesLoading(false);
    }
  }, [userId, hasMoreMessages, onNotice]);

  useEffect(() => {
    setActionOpen(false);
    setHasMoreMessages(false);
    oldestMessageCursorRef.current = null;
    if (selected?.id) void loadMessages(selected.id);
    else { setMessages([]); setLastMessageSenderId(null); }
  }, [selected?.id, loadMessages]);

  useEffect(() => {
    if (!actionOpen && !settingsOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (actionOpen && !actionMenuRef.current?.contains(target)) setActionOpen(false);
      if (settingsOpen && !settingsSheetRef.current?.contains(target) && !target?.closest('.chat-settings-icon')) setSettingsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setActionOpen(false); setSettingsOpen(false); }
    };
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [actionOpen, settingsOpen]);

  useEffect(() => {
    if (!userId) { setFollowedMembers([]); return; }
    let live = true;
    const loadFollowed = async () => {
      try {
        if (isAdmin) {
          const all: Member[] = [];
          for (let from = 0; from < 50000; from += 1000) {
            const { data, error } = await supabase.from('profiles')
              .select('id,username,display_name,avatar_url,is_verified,verified_until,presence,presence_visible')
              .neq('id', userId).order('display_name').range(from, from + 999);
            if (error) throw error;
            all.push(...((data || []) as Member[]));
            if (!data || data.length < 1000) break;
          }
          if (live) setFollowedMembers(all);
          return;
        }
        const { data: follows, error } = await supabase.from('community_follows').select('followed_id').eq('follower_id', userId).limit(200);
        if (error) throw error;
        const ids = [...new Set((follows || []).map((row: any) => row.followed_id).filter((id: string) => id !== userId))];
        if (!ids.length) { if (live) setFollowedMembers([]); return; }
        const { data, error: memberError } = await supabase.from('profiles').select('id,username,display_name,avatar_url,is_verified,verified_until,presence,presence_visible').in('id', ids).order('display_name').limit(150);
        if (memberError) throw memberError;
        if (live) setFollowedMembers((data || []) as Member[]);
      } catch (error: any) { if (live) onNotice(error?.message || (isAdmin ? 'Could not load registered members.' : 'Could not load the people you follow.')); }
    };
    void loadFollowed();
    const channel = supabase.channel('chat-following-' + userId).on('postgres_changes', { event: '*', schema: 'public', table: 'community_follows', filter: 'follower_id=eq.' + userId }, () => { void loadFollowed(); }).subscribe();
    return () => { live = false; void supabase.removeChannel(channel); };
  }, [userId, onNotice, isAdmin]);

  useEffect(() => { onUnreadChats?.(conversations.filter(item => (item.unread || 0) > 0).length); }, [conversations, onUnreadChats]);

  const inboundRequests = useMemo(() => conversations.filter(item => item.status === 'pending' && item.requested_by !== userId), [conversations, userId]);
  const inbox = useMemo(() => conversations.filter(item => item.status === 'accepted' || (item.status === 'pending' && item.requested_by === userId)), [conversations, userId]);
  const visibleConversations = (tab === 'requests' ? inboundRequests : inbox).filter(item => {
    const term = search.trim().toLowerCase();
    return !term || displayName(item.other).toLowerCase().includes(term) || String(item.other?.username || '').toLowerCase().includes(term) || String(item.preview?.body || '').toLowerCase().includes(term);
  });
  const filteredConversations = visibleConversations;
  const waitingForReply = !!lastMessageSenderId && lastMessageSenderId === userId;

  const loadFollowing = async (term = '') => {
    if (!userId) return;
    setPeopleLoading(true);
    try {
      if (!term.trim()) {
        const { data: follows, error } = await supabase.from('community_follows').select('followed_id').eq('follower_id', userId).limit(200);
        if (error) throw error;
        const ids = [...new Set((follows || []).map((row: any) => row.followed_id).filter((id: string) => id !== userId))];
        if (!ids.length) { setPeople([]); return; }
        const { data, error: peopleError } = await supabase.from('profiles').select('id,username,display_name,avatar_url,is_verified,verified_until,presence,presence_visible').in('id', ids).order('display_name').limit(100);
        if (peopleError) throw peopleError;
        setPeople((data || []) as Member[]);
      } else {
        const needle = term.trim().replace(/[%,()]/g, ' ').slice(0, 60);
        const { data, error } = await supabase.from('profiles').select('id,username,display_name,avatar_url,is_verified,verified_until,presence,presence_visible').neq('id', userId).or('display_name.ilike.%' + needle + '%,username.ilike.%' + needle + '%').order('display_name').limit(50);
        if (error) throw error;
        setPeople((data || []) as Member[]);
      }
    } catch (error: any) {
      onNotice(error?.message || 'Could not find members to message.');
    } finally {
      setPeopleLoading(false);
    }
  };

  useEffect(() => {
    if (composeOpen) void loadFollowing(composeSearch);
  }, [composeOpen, composeSearch, userId]);

  const startConversation = async (member: Member) => {
    if (!userId || busy) return;
    setBusy(true);
    try {
      if (isAdmin) {
        const { data: conversationId, error: openError } = await supabase.rpc('admin_open_support_conversation', { p_member_id: member.id });
        if (openError) throw openError;
        const { data: conversation, error: conversationError } = await supabase.from('conversations').select('*').eq('id', conversationId).single();
        if (conversationError) throw conversationError;
        await loadInbox();
        setSelected({ ...conversation, other: member } as Conversation);
        setComposeOpen(false);
        setTab('inbox');
        return;
      }
      // One guarded RPC handles new chats and restoring a deleted inbox entry.
      // It enforces recipient privacy and blocks before writing the conversation.
      const { data: conversationId, error: openError } = await supabase.rpc('open_or_restore_direct_conversation', {
        p_recipient_id: member.id,
      });
      if (openError) throw openError;
      const { data: conversation, error: conversationError } = await supabase.from('conversations').select('*').eq('id', conversationId).single();
      if (conversationError) throw conversationError;
      setSelected({ ...conversation, other: member });
      setComposeOpen(false);
      setTab('inbox');
      await loadInbox();
      if (conversation.status === 'pending') onNotice('Message request created. Send your first message to introduce yourself.');
    } catch (error: any) {
      onNotice(error?.message || 'Could not start this conversation.');
    } finally {
      setBusy(false);
    }
  };

  const setSupportAiMode = async (mode: 'active'|'paused'|'human_takeover') => {
    if (!isAdmin || !selected?.is_support_conversation || busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('admin_set_support_ai_mode', { p_conversation_id: selected.id, p_mode: mode, p_reason: mode === 'human_takeover' ? 'Human agent took over from the Admin Dashboard.' : null });
      if (error) throw error;
      setSelected(previous => previous ? { ...previous, ai_mode: data?.ai_mode || mode, assigned_agent_id: data?.assigned_agent_id || null } : previous);
      setConversations(previous => previous.map(item => item.id === selected.id ? { ...item, ai_mode: data?.ai_mode || mode, assigned_agent_id: data?.assigned_agent_id || null } : item));
      // The database writes the user-facing takeover notice in the same transaction
      // as the mode change. Refresh this chat so the admin sees that notice immediately.
      if (mode === 'human_takeover' && selected.ai_mode !== 'human_takeover') {
        await loadMessages(selected.id);
      }
      onNotice(mode === 'human_takeover' ? 'Human takeover is active. The user has been notified in the chat.' : mode === 'paused' ? 'AI replies paused for this conversation.' : 'AI support resumed for this conversation.');
    } catch (error: any) { onNotice(error?.message || 'Could not update AI support controls.'); }
    finally { setBusy(false); }
  };
  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected || !userId || busy) return;
    const body = draft.trim();
    if (!body && !attachment) return;
    if (body.length > 4000) { onNotice('Messages must be 4,000 characters or fewer.'); return; }
    setBusy(true);
    try {
      let imagePath: string | null = null;
      if (attachment) {
        if (!attachment.type.startsWith('image/') || attachment.size > 8 * 1024 * 1024) throw new Error('Choose an image smaller than 8 MB.');
        const ext = (attachment.name.split('.').pop() || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase();
        imagePath = selected.id + '/' + userId + '/' + crypto.randomUUID() + '.' + ext;
        const { error: uploadError } = await supabase.storage.from('direct-messages').upload(imagePath, attachment, { upsert: false, contentType: attachment.type });
        if (uploadError) throw uploadError;
      }
      // Restore this user's inbox entry if the conversation had previously been hidden/deleted.
      // Keep cleared_at intact so an intentional history clear is still respected.
      const { error: inboxStateError } = await supabase.from('conversation_user_state').upsert(
        { conversation_id: selected.id, user_id: userId, deleted_at: null },
        { onConflict: 'conversation_id,user_id' }
      );
      if (inboxStateError) throw inboxStateError;
      const { data: sent, error } = await supabase.from('messages').insert({
        conversation_id: selected.id, sender_id: userId, body: body || null, image_url: imagePath, listing_id: pendingProductMessage && !activeProductContext?.contextType && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(activeProductContext?.id || '') ? activeProductContext!.id : null,
      }).select('*').single();
      if (error) {
        if (imagePath) await supabase.storage.from('direct-messages').remove([imagePath]);
        throw error;
      }
      // A database trigger creates the recipient notification atomically and securely.
      const image_display_url = imagePath ? (await supabase.storage.from('direct-messages').createSignedUrl(imagePath, 3600)).data?.signedUrl : undefined;
      setMessages(previous => [...previous, { ...sent, sender: { id: userId }, image_display_url } as ChatMessage]);
      if (selected.is_support_conversation && !isAdmin && body) {
        void supabase.functions.invoke('fapreski-support-ai', {
          body: { conversation_id: selected.id, message_id: sent.id },
        }).then(({ error: aiError }) => {
          if (aiError) onNotice('Your message was sent. FAPRESKI AI Support is temporarily unavailable; a human support agent can still help.');
        });
      }
      setLastMessageSenderId(userId);
      // Sending a reply resolves all earlier incoming messages in this conversation.
      // Pending counts are based on message order, not read_at or whether the chat was opened.
      // Ensure a newly-created product enquiry conversation is inserted into the inbox
      // even when it was not present in the previous conversation list yet.
      setConversations(previous => {
        const refreshed = { ...selected, preview: sent as ChatMessage, unread: 0 };
        return [refreshed, ...previous.filter(item => item.id !== selected.id)];
      });
      setSelected(previous => previous?.id === selected.id ? { ...previous, preview: sent as ChatMessage, unread: 0 } : previous);
      setDraft('');
      setPendingProductMessage(false);
      setAttachment(null);
      if (fileRef.current) fileRef.current.value = '';
      void loadInbox();
      window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 40);
    } catch (error: any) {
      onNotice(error?.message || 'Could not send your message.');
    } finally {
      setBusy(false);
    }
  };

  const respondToRequest = async (accept: boolean) => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('conversations').update({ status: accept ? 'accepted' : 'declined' }).eq('id', selected.id);
      if (error) throw error;
      if (accept) {
        onNotice('Message request accepted.');
        setSelected(current => current ? { ...current, status: 'accepted' } : current);
      } else {
        onNotice('Message request declined.');
        setSelected(null);
      }
      await loadInbox();
    } catch (error: any) {
      onNotice(error?.message || 'Could not update this message request.');
    } finally {
      setBusy(false);
    }
  };

  const clearConversation = async () => {
    if (!selected || busy) return;
    if (!(await confirmAction({title:'Clear conversation?',message:'This clears the messages from your inbox only. The other person will keep their copy.',confirmLabel:'Clear'}))) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('clear_direct_conversation', { p_conversation_id: selected.id });
      if (error) throw error;
      setMessages([]);
      setActionOpen(false);
      await loadInbox();
      onNotice('Conversation cleared on your account.');
    } catch (error: any) {
      onNotice(error?.message || 'Could not clear this conversation.');
    } finally { setBusy(false); }
  };

  const deleteConversation = async () => {
    if (!selected || busy) return;
    if (!(await confirmAction({title:'Delete conversation?',message:'This removes the conversation from your inbox. The other person keeps their copy, and it may return if they message you again.'}))) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('delete_direct_conversation', { p_conversation_id: selected.id });
      if (error) throw error;
      setSelected(null);
      setMessages([]);
      setActionOpen(false);
      await loadInbox();
      onNotice('Conversation deleted from your inbox.');
    } catch (error: any) {
      onNotice(error?.message || 'Could not delete this conversation.');
    } finally { setBusy(false); }
  };

  const updateDisappearing = async (duration: number) => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('set_conversation_disappearing', {
        p_conversation_id: selected.id,
        p_duration_seconds: duration,
      });
      if (error) throw error;
      setSelected(previous => previous ? { ...previous, disappearing_seconds: duration } : previous);
      setConversations(previous => previous.map(item => item.id === selected.id ? { ...item, disappearing_seconds: duration } : item));
      setActionOpen(false);
      const label = duration === 0 ? 'Off' : duration === 86400 ? '24 hours' : duration === 604800 ? '7 days' : '90 days';
      onNotice('Disappearing messages changed to ' + label + '. New messages in this chat will follow this timer.');
    } catch (error: any) {
      onNotice(error?.message || 'Could not update disappearing messages.');
    } finally {
      setBusy(false);
    }
  };

  const blockMember = async () => {
    if (!selected || !userId || busy) return;
    if (!(await confirmAction({title:'Block member?',message:displayName(selected.other) + ' will no longer be able to message you.',confirmLabel:'Block'}))) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('user_blocks').insert({ blocker_id: userId, blocked_id: selected.other?.id });
      if (error && error.code !== '23505') throw error;
      setSelected(null);
      setActionOpen(false);
      await loadInbox();
      onNotice('Member blocked. Existing messages have been retained.');
    } catch (error: any) {
      onNotice(error?.message || 'Could not block this member.');
    } finally {
      setBusy(false);
    }
  };

  const reportMember = async () => {
    if (!selected?.other?.id || busy) return;
    const reason = window.prompt('Briefly tell us why you are reporting this member:');
    if (!reason?.trim()) return;
    setBusy(true);
    try {
      await api.post('/api/reports', { target_type: 'user', target_id: selected.other.id, reason: reason.trim(), details: 'Reported from direct messages.' });
      setActionOpen(false);
      onNotice('Report submitted to the Fapreski safety team.');
    } catch (error: any) {
      onNotice(error?.message || 'Could not submit your report.');
    } finally {
      setBusy(false);
    }
  };


  const loadBlockedMembers = async () => {
    if (!userId) return;
    setBlockedLoading(true);
    try {
      const { data: blocks, error } = await supabase.from('user_blocks').select('blocked_id').eq('blocker_id', userId);
      if (error) throw error;
      const ids = [...new Set((blocks || []).map((row: any) => row.blocked_id).filter(Boolean))];
      if (!ids.length) { setBlockedMembers([]); return; }
      const { data, error: peopleError } = await supabase.from('profiles').select('id,username,display_name,avatar_url,is_verified,verified_until').in('id', ids);
      if (peopleError) throw peopleError;
      setBlockedMembers((data || []) as Member[]);
    } catch (error: any) {
      onNotice(error?.message || 'Could not load blocked members.');
    } finally {
      setBlockedLoading(false);
    }
  };

  const unblockMember = async (member: Member) => {
    if (!userId || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('user_blocks').delete().eq('blocker_id', userId).eq('blocked_id', member.id);
      if (error) throw error;
      setBlockedMembers(current => current.filter(item => item.id !== member.id));
      onNotice(displayName(member) + ' has been unblocked.');
      await loadInbox();
    } catch (error: any) {
      onNotice(error?.message || 'Could not unblock this member.');
    } finally {
      setBusy(false);
    }
  };

  const enableNotifications = async () => {
    if (!('Notification' in window)) { onNotice('This browser does not support desktop notifications.'); return; }
    const permission = await Notification.requestPermission();
    onNotice(permission === 'granted' ? 'Message notifications are enabled on this device.' : 'Notifications are blocked. Allow them in your browser site settings.');
  };

  const markAllRead = async () => {
    if (!userId || busy) return;
    // Admin inbox is a moderation/support view, not the recipient's personal inbox.
    if (isAdmin) {
      onNotice('Admin view cannot mark members’ direct messages as read.');
      return;
    }
    const conversationIds = conversations.map(item => item.id);
    if (!conversationIds.length) { onNotice('There are no conversations to mark as read.'); return; }
    setBusy(true);
    try {
      const readAt = new Date().toISOString();
      const batches: string[][] = [];
      for (let i = 0; i < conversationIds.length; i += 20) batches.push(conversationIds.slice(i, i + 20));
      const results = await Promise.all(batches.map(ids =>
        supabase.from('messages').update({ read_at: readAt }).in('conversation_id', ids).neq('sender_id', userId).is('read_at', null).select('id')
      ));
      const failed = results.find(result => result.error);
      if (failed?.error) throw failed.error;
      setConversations(previous => previous.map(item => ({ ...item, unread: 0 })));
      setMessages(previous => previous.map(message => message.sender_id !== userId && !message.read_at ? { ...message, read_at: readAt } : message));
      onNotice('All messages marked as read.');
    } catch (error: any) {
      onNotice(error?.message || 'Could not mark messages as read.');
    } finally {
      setBusy(false);
    }
  };

  const updatePrivacy = async (value: 'everyone' | 'following' | 'nobody') => {
    if (!userId) return;
    setPrivacy(value);
    try {
      const { error } = await supabase.from('profiles').update({ message_privacy: value }).eq('id', userId);
      if (error) throw error;
      onNotice('Your message privacy setting has been updated.');
    } catch (error: any) {
      onNotice(error?.message || 'Could not update message privacy.');
    }
  };

  if (!userId) return <section className="chats-page"><div className="chats-signin"><MessageCircle size={34}/><h1>Your messages</h1><p>Sign in to chat privately with people in your Fapreski network.</p><button className="primary-btn" onClick={onSignIn}>Sign in to continue</button></div></section>;

  return (
    <section ref={chatViewportRef} className={"chats-page chats-x-layout" + (isAdmin ? " admin-chats-workspace" : "")}>
      {confirmDialog}
      <header className="chats-x-header">
        <label className="chat-search chat-header-search"><Search size={17}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search"/></label>
        {isAdmin ? <button type="button" className="chat-settings-icon admin-inbox-exit" onClick={() => {setSettingsOpen(false);setSelected(null);onExit?.();}} aria-label="Exit admin chats" title="Back to admin dashboard"><X size={25}/></button> : <button type="button" className="chat-settings-icon" onClick={() => {setSettingsOpen(true);void loadBlockedMembers();}} aria-label="Chat settings" title="Chat settings"><Settings size={21}/></button>}
      </header>
      {settingsOpen && <div ref={settingsSheetRef} className="chat-settings-fullscreen" role="dialog" aria-modal="true" aria-label="Chat settings">
        <header className="chat-settings-fullscreen-head"><div><small>CHATS</small><h1>Message settings</h1></div><button type="button" onClick={() => setSettingsOpen(false)} aria-label="Close settings" title="Close settings"><X size={23}/></button></header>
        <div className="chat-settings-fullscreen-content">
          <section className="chat-privacy-panel"><div><b>Who can start a conversation?</b><p>People you don't follow may appear as message requests.</p></div><select value={privacy} onChange={event => void updatePrivacy(event.target.value as any)}><option value="everyone">Everyone (requests allowed)</option><option value="following">People I follow only</option><option value="nobody">Nobody new</option></select></section>
          <section className="chat-settings-actions"><b>Notifications</b><p>Get a browser alert when a new message arrives while this site is open.</p><button onClick={() => void enableNotifications()}>Enable notifications</button><button onClick={() => void markAllRead()} disabled={busy}>Mark all messages as read</button></section>
          <section className="chat-blocked-list"><b>Blocked accounts</b>{blockedLoading ? <p>Loading blocked accounts…</p> : blockedMembers.length ? blockedMembers.map(member => <div key={member.id}><span className="chat-avatar">{member.avatar_url?<img src={member.avatar_url} alt=""/>:initials(member)}</span><span><strong>{displayName(member)}</strong><small>{member.username?"@"+member.username:"Member"}</small></span><button disabled={busy} onClick={() => void unblockMember(member)}>Unblock</button></div>) : <p>You haven't blocked anyone.</p>}</section>
        </div>
      </div>}
      <div className={'chats-layout ' + (selected ? 'conversation-open' : '')}>
        <div className="chats-inbox">
          <div className="chat-list" onScroll={handleListScroll}>
            {!loading && !isAdmin && tab === 'inbox' && !filteredConversations.some(item => item.is_support_conversation) && (
              <button type="button" className="chat-list-item fapreski-support-pinned" onClick={async () => {
                try {
                  const { data: supportConversationId, error: ensureError } = await supabase.rpc('ensure_fapreski_support_conversation');
                  if (ensureError) throw ensureError;
                  if (!supportConversationId) throw new Error('FAPRESKI Support could not be opened. Please try again.');
                  const { data: conversation, error: conversationError } = await supabase.from('conversations').select('*').eq('id', supportConversationId).single();
                  if (conversationError) throw conversationError;
                  const supportAdminId = conversation.user_a === userId ? conversation.user_b : conversation.user_a;
                  const { data: supportProfile, error: supportProfileError } = await supabase.from('profiles').select('id,username,display_name,avatar_url').eq('id', supportAdminId).single();
                  if (supportProfileError) throw supportProfileError;
                  const supportMember = { ...supportProfile, display_name: 'FAPRESKI SUPPORT', username: 'fapreski_support', is_verified: true, verified_until: '2999-12-31T23:59:59.000Z', support_verified: true };
                  const supportChat = { ...conversation, other: supportMember, is_support_conversation: true, ai_mode: 'active' as const, assigned_agent_id: null };
                  setSelected(supportChat as Conversation);
                  await loadMessages(supportConversationId);
                  await loadInbox();
                } catch (error: any) {
                  const message = String(error?.message || '');
                  const migrationMissing = /ensure_fapreski_support_conversation|schema cache|function.*not found/i.test(message);
                  onNotice(migrationMissing
                    ? 'FAPRESKI Support is being set up. Please try again shortly.'
                    : (message || 'FAPRESKI Support is temporarily unavailable. Please try again.'));
                }
              }}>
                <span className="chat-avatar fapreski-support-avatar"><ShieldCheck size={22}/></span>
                <span className="chat-list-copy"><b><span className="chat-name-profile support-brand-name">FAPRESKI SUPPORT</span> <BadgeCheck size={14} className="support-verified-badge" aria-label="Verified account"/></b><small>Official FAPRESKI support · AI assistant</small></span>
                <span className="chat-list-meta"><small>Support</small></span>
              </button>
            )}
            {loading ? <div className="chat-empty">Loading your conversations…</div> : filteredConversations.length ? filteredConversations.map(item => (
              <div key={item.id} role="button" tabIndex={0} className={'chat-list-item ' + (selected?.id === item.id ? 'selected' : '')} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') setSelected(item); }} onClick={() => setSelected(item)}>
                <button type="button" className="chat-avatar chat-profile-open" onClick={event => { event.stopPropagation(); item.other?.id && onOpenProfile(item.other.id); }} aria-label={'Open ' + displayName(item.other) + ' profile'}>{item.other?.avatar_url ? <img src={item.other.avatar_url} alt=""/> : initials(item.other)}{item.other?.presence_visible && item.other.presence === 'online' && <i/>}</button>
                <span className="chat-list-copy"><b><span className={'chat-name-profile '+(item.other?.support_verified?'support-brand-name':'')}>{item.other?.support_verified ? <>FAPRESKI SUPPORT</> : displayName(item.other)}</span> {(item.other?.support_verified || isAdminVerified(item.other)) && <BadgeCheck size={14} className={item.other?.support_verified?'support-verified-badge':'verified-badge'} aria-label="Verified account"/>}</b><small>{item.preview?.body || (item.preview?.image_url ? 'Photo' : item.status === 'pending' ? 'Message request' : 'Start the conversation')}</small></span>
                <span className="chat-list-meta"><small>{formatDay(item.preview?.created_at || item.created_at)}</small>{!!item.unread && <i>{item.unread > 99 ? '99+' : item.unread}</i>}</span>
              </div>
            )) : (tab === 'requests' || isAdmin) ? <div className="chat-empty"><MessageCircle size={27}/><b>{tab === 'requests' ? 'No message requests' : 'No conversations yet'}</b><p>{tab === 'requests' ? 'Requests from people you do not follow will appear here.' : 'All registered Fapreski members appear here.'}</p></div> : null}
            {tab === 'inbox' && followedMembers.filter(member => member.username !== 'fapreski_support' && !conversations.some(item => item.other?.id === member.id) && (!search.trim() || (displayName(member) + ' ' + String(member.username || '')).toLowerCase().includes(search.trim().toLowerCase()))).map(member => (
              <button type="button" key={'followed-' + member.id} className="chat-list-item chat-followed-start" onClick={() => void startConversation(member)}>
                <span className="chat-avatar">{member.avatar_url ? <img src={member.avatar_url} alt=""/> : initials(member)}</span>
                <span className="chat-list-copy"><b>{displayName(member)}</b><small>{member.username ? '@' + member.username : (isAdmin ? 'Registered member' : 'Someone you follow')}</small><small className="chat-start-label">Start conversation</small></span>
                <span className="chat-list-meta"><Plus size={18}/></span>
              </button>
            ))}
          </div>
        </div>
        <div className="chat-conversation">
          {selected ? <>
            <div className="chat-conversation-head">
              {isAdmin ? <button className="chat-back admin-chat-exit" onClick={() => { setActionOpen(false); setSelected(null); }} aria-label="Back to inbox"><ArrowLeft size={20}/></button> : <button className="chat-back" onClick={() => { const list = chatViewportRef.current?.querySelector('.chat-list') as HTMLElement | null; setComposeVisible((list?.scrollTop ?? lastListScroll.current) < 12); setSelected(null); }} aria-label="Back to inbox"><ArrowLeft size={19}/></button>}
              <button type="button" className="chat-recipient-identity chat-recipient-profile-button" onClick={() => selected.other?.id && onOpenProfile(selected.other.id)} aria-label={"Open " + displayName(selected.other) + " profile"}><span className="chat-recipient-avatar">{selected.other?.avatar_url ? <img src={selected.other.avatar_url} alt="" /> : initials(selected.other)}</span><span className="chat-recipient-profile-copy"><b><span className={selected.other?.support_verified?'support-brand-name':''}>{selected.other?.support_verified ? <>FAPRESKI SUPPORT</> : displayName(selected.other)}</span> {(selected.other?.support_verified || isAdminVerified(selected.other)) && <BadgeCheck size={15} className={selected.other?.support_verified?'support-verified-badge':'verified-badge'} aria-label="Verified account"/>}</b><small>{selected.other?.support_verified ? 'AI assistant · Human support available' : selected.other?.presence_visible && selected.other.presence === 'online' ? 'Online' : selected.other?.username ? '@' + selected.other.username : 'Fapreski member'}</small></span></button>
              <div className="chat-more-wrap" ref={actionMenuRef}><button className="chat-back" onClick={() => setActionOpen(value => !value)} aria-label="Conversation actions"><MoreHorizontal size={20}/></button>{actionOpen && <div className="chat-action-menu"><label className="chat-disappearing-setting"><span>Disappearing messages</span><select disabled={busy} value={selected.disappearing_seconds || 0} onChange={event => void updateDisappearing(Number(event.target.value))}><option value={0}>Off</option><option value={86400}>24 hours</option><option value={604800}>7 days</option><option value={7776000}>90 days</option></select></label>{!selected.is_support_conversation && <><button onClick={() => void reportMember()}><ShieldAlert size={15}/> Report member</button><button onClick={() => void clearConversation()}>Clear conversation</button><button onClick={() => void blockMember()}><ShieldAlert size={15}/> Block messages</button><button className="chat-danger-action" onClick={() => void deleteConversation()}>Delete conversation</button></>}</div>}</div>
            </div>
            {isAdmin && selected.is_support_conversation && <div className="support-ai-controls">
              <div className="support-ai-status"><b>AI support: {selected.ai_mode === 'human_takeover' ? 'Human takeover' : selected.ai_mode === 'paused' ? 'Paused' : 'Active'}</b><small>{selected.ai_mode === 'human_takeover' ? 'AI is silent while a human agent handles this chat.' : selected.ai_mode === 'paused' ? 'Automated replies are paused.' : 'FAPRESKI AI can reply automatically.'}</small></div>
              <div className="support-ai-actions">
                {selected.ai_mode === 'human_takeover'
                  ? <button type="button" className="primary-btn" disabled={busy} onClick={() => void setSupportAiMode('active')}>Return to AI</button>
                  : <><button type="button" className="ghost-btn" disabled={busy} onClick={() => void setSupportAiMode(selected.ai_mode === 'paused' ? 'active' : 'paused')}>{selected.ai_mode === 'paused' ? 'Resume AI' : 'Pause AI'}</button><button type="button" className="primary-btn" disabled={busy} onClick={() => void setSupportAiMode('human_takeover')}>Take over</button></>}
              </div>
            </div>}
            {(selected.disappearing_seconds || 0) > 0 && <div className="chat-disappearing-banner">Disappearing messages are on. New messages disappear after {selected.disappearing_seconds === 86400 ? '24 hours' : selected.disappearing_seconds === 604800 ? '7 days' : '90 days'}.</div>}
             {activeProductContext && selected.other?.id === activeProductContext.vendor_owner_id && <div className="chat-product-context"><div className="chat-product-context-label">PRODUCT ENQUIRY</div><div className="chat-product-context-row">{activeProductContext.image && <img src={activeProductContext.image} alt={activeProductContext.title}/>}<div><b>{activeProductContext.title}</b><strong>{activeProductContext.price}</strong><small>Seller: {activeProductContext.vendor || displayName(selected.other)}</small></div></div><p>Your message is ready. Send it to ask the seller whether this product is available.</p></div>}
            {selected.status === 'pending' && selected.requested_by !== userId && <div className="chat-request-banner"><b>Message request</b><p>Accept this request to reply and continue the conversation.</p><div><button className="primary-btn" disabled={busy} onClick={() => void respondToRequest(true)}><Check size={15}/> Accept</button><button className="ghost-btn" disabled={busy} onClick={() => void respondToRequest(false)}>Decline</button></div></div>}
            {selected.status === 'pending' && selected.requested_by === userId && <div className="chat-request-note">Your message request is waiting for {displayName(selected.other)}. You can send one introductory message until it is accepted.</div>}
            <div className="chat-messages" ref={messagesViewportRef} onScroll={event => { if (event.currentTarget.scrollTop <= 48 && hasMoreMessages && !olderMessagesLoading) void loadOlderMessages(); }}>
              {olderMessagesLoading && <div className="chat-history-loading">Loading older messages…</div>}
              {messagesLoading ? <div className="chat-empty">Loading messages…</div> : messages.length ? messages.map(message => {
                const mine = message.sender_id === userId;
                return <div key={message.id} className={'chat-message-row ' + (mine ? 'mine' : '')}><div className="chat-message-bubble">{message.body && <p>{renderMessageBody(message.body)}</p>}{message.image_display_url && <img className="chat-message-image" src={message.image_display_url} alt="Shared image"/>}<small>{formatTime(message.created_at)} {mine && (message.read_at ? <CheckCheck size={13}/> : <Check size={13}/>)}</small></div></div>;
              }) : <div className="chat-empty"><MessageCircle size={28}/><b>Say hello</b><p>Your private conversation starts here.</p></div>}
              <div ref={bottomRef}/>
            </div>
            {(selected.status === 'accepted' || (selected.status === 'pending' && selected.requested_by === userId && messages.length === 0)) && (isAdmin || !waitingForReply) && !messagesLoading ? <form className="chat-composer" onSubmit={sendMessage}>
              {attachment && <div className="chat-attachment-preview"><span>{attachment.name}</span><button type="button" onClick={() => { setAttachment(null); if (fileRef.current) fileRef.current.value = ''; }}><X size={14}/></button></div>}
              <div className="chat-composer-shell">
                <button type="button" className="chat-attach" onClick={() => fileRef.current?.click()} aria-label="Attach image"><ImagePlus size={19}/></button>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={event => setAttachment(event.target.files?.[0] || null)}/>
                <textarea value={draft} onChange={event => setDraft(event.target.value)} placeholder="Write a message…" rows={1} maxLength={4000}/>
                <button type="submit" className="chat-send" disabled={busy || (!draft.trim() && !attachment)} aria-label="Send message"><Send size={18}/></button>
              </div>
            </form> : selected.status === 'pending' ? <div className="chat-request-note">{isAdmin ? 'Open the member chat to send a message.' : 'You can reply once this request has been accepted.'}</div> : !isAdmin && waitingForReply ? <div className="chat-request-note">Message sent. You can send another message when {displayName(selected.other)} replies.</div> : null}
          </> : <div className="chat-welcome"><MessageCircle size={38}/><h2>Your conversations, all in one place.</h2><p>Choose a chat or start a new conversation with someone you follow.</p><button className="primary-btn" onClick={() => setComposeOpen(true)}><Plus size={17}/> New message</button></div>}
        </div>
      </div>
      {!selected && <button className={"chat-floating-plus " + (composeVisible ? "is-visible" : "is-hidden")} onClick={() => setComposeOpen(true)} aria-label="Start a new message"><Plus size={25}/></button>}
      {composeOpen && <div className="chat-modal-backdrop chat-compose-screen" onClick={() => setComposeOpen(false)}><div className="chat-compose-modal chat-compose-fullscreen" onClick={event => event.stopPropagation()}>
        <div className="chat-compose-head chat-compose-x-head"><button type="button" className="chat-compose-cancel" onClick={() => setComposeOpen(false)}>Cancel</button><b>New message</b><span/></div>
        <label className="chat-search chat-compose-to"><b>To:</b><input value={composeSearch} onChange={event => setComposeSearch(event.target.value)} placeholder="Name, handle, or number"/></label>
        <div className="chat-compose-list"><button type="button" className="chat-create-group-row" onClick={() => onNotice("Group conversations are not yet supported in direct messages.")}><span><UsersRound size={22}/></span><b>Create a group</b><ChevronRight size={21}/></button>{peopleLoading ? <div className="chat-empty">Finding people…</div> : people.filter(member => member.username !== 'fapreski_support').length ? people.filter(member => member.username !== 'fapreski_support').map(member => <div key={member.id} className="chat-person-item" role="button" tabIndex={0} onKeyDown={event => { if(event.key === 'Enter' || event.key === ' ') void startConversation(member); }} onClick={() => void startConversation(member)}><button type="button" className="chat-avatar chat-profile-open" onClick={event => { event.stopPropagation(); onOpenProfile(member.id); }} aria-label={'Open ' + displayName(member) + ' profile'}>{member.avatar_url ? <img src={member.avatar_url} alt=""/> : initials(member)}</button><span><b className="chat-name-profile">{displayName(member)}</b><small>{member.username ? '@' + member.username : 'Fapreski member'}</small></span><Plus size={17}/></div>) : <div className="chat-empty"><UserRound size={26}/><b>No people found</b><p>Follow members or try another name.</p></div>}</div>
      </div></div>}
    </section>
  );
}
