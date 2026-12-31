declare const process: { env: Record<string, string | undefined> };
import { createElement as h } from 'react';
import { ImageResponse } from '@vercel/og';

export const config = { runtime: 'edge' };

type PostRow = { id:string; text?:string|null; image_url?:string|null; author_id?:string|null };
type ProfileRow = { username?:string|null; display_name?:string|null; avatar_url?:string|null };

export default async function handler(request: Request) {
  const requestUrl = new URL(request.url);
  const id = decodeURIComponent(requestUrl.pathname.split('/').pop() || '');
  const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://moejannssmjupdvkcofw.supabase.co';
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_60YiAMNciYl-5UjEj0YFA_LajRkki3';

  let post:PostRow|null = null;
  let profile:ProfileRow|null = null;
  try {
    const headers = { apikey: publishableKey, Authorization: 'Bearer ' + publishableKey, Accept: 'application/json' };
    const postResponse = await fetch(supabaseUrl + '/rest/v1/community_posts?id=eq.' + encodeURIComponent(id) + '&select=id,text,image_url,author_id&limit=1', { headers });
    if (postResponse.ok) {
      const rows = await postResponse.json();
      post = rows?.[0] || null;
    }
    if (post?.author_id) {
      const profileResponse = await fetch(supabaseUrl + '/rest/v1/profiles?id=eq.' + encodeURIComponent(post.author_id) + '&select=display_name,username,avatar_url&limit=1', { headers });
      if (profileResponse.ok) {
        const rows = await profileResponse.json();
        profile = rows?.[0] || null;
      }
    }
  } catch {}

  const author = String(profile?.display_name || profile?.username || 'FAPRESKI member');
  const username = profile?.username ? '@' + profile.username : '@member';
  const postText = String(post?.text || 'See this community post on FAPRESKI').slice(0, 230);
  const toAbsolute = (value?:string|null) => {
    if (!value) return '';
    try { return new URL(value, supabaseUrl).toString(); } catch { return ''; }
  };
  const avatar = toAbsolute(profile?.avatar_url);
  const postImage = toAbsolute(post?.image_url);
  const initials = author.trim().slice(0, 1).toUpperCase() || 'F';

  const avatarNode = avatar
    ? h('img', { src: avatar, width: 104, height: 104, style: { width: 104, height: 104, borderRadius: 52, objectFit: 'cover', border: '5px solid #4b9a62' } })
    : h('div', { style: { width: 104, height: 104, borderRadius: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#d8eadb', color: '#245d36', fontSize: 46, fontWeight: 800 } }, initials);

  const identity = h('div', { style: { display: 'flex', alignItems: 'center', gap: 20, marginTop: 54 } }, [
    avatarNode,
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: 9, minWidth: 0 } }, [
      h('div', { style: { color: '#f5fff6', fontSize: 34, fontWeight: 800, lineHeight: 1.1 } }, author),
      h('div', { style: { color: '#9ed5a9', fontSize: 23 } }, username)
    ])
  ]);

  const photoPanel = postImage
    ? h('img', { src: postImage, width: 520, height: 530, style: { width: 520, height: 530, objectFit: 'cover', borderRadius: 28, border: '1px solid #3a5540' } })
    : h('div', { style: { width: 520, height: 530, borderRadius: 28, background: 'linear-gradient(145deg,#244b30,#0e1710)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a7d9b0', fontSize: 38, fontWeight: 800 } }, 'FAPRESKI COMMUNITY');

  const graphic = h('div', { style: { width: '100%', height: '100%', display: 'flex', alignItems: 'center', gap: 48, padding: 48, background: '#0b130d', fontFamily: 'Arial, sans-serif' } }, [
    h('div', { style: { width: 520, height: 530, display: 'flex', flexDirection: 'column', justifyContent: 'center' } }, [
      h('div', { style: { color: '#8fd19c', fontSize: 25, fontWeight: 900, letterSpacing: 5 } }, 'FAPRESKI'),
      identity,
      h('div', { style: { marginTop: 38, color: '#eef6ef', fontSize: 25, lineHeight: 1.45, whiteSpace: 'pre-wrap', overflow: 'hidden' } }, postText),
      h('div', { style: { marginTop: 34, color: '#9bad9e', fontSize: 18 } }, 'Discover the conversation on FAPRESKI')
    ]),
    photoPanel
  ]);

  return new ImageResponse(graphic, {
    width: 1200,
    height: 630,
    headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' }
  });
}
