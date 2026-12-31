import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type PreviewData = {
  text: string;
  author: string;
  username: string;
  avatar: string | null;
  postImage: string | null;
};

export default function PostLinkPreview({ url, postId }: { url: string; postId: string }) {
  const [data, setData] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  // Inside FAPRESKI, open the SPA's direct-post route in the same tab. The
  // share URL remains the external URL used by WhatsApp and other platforms.
  const inAppPostUrl = '/?post=' + encodeURIComponent(postId);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const { data: post, error } = await supabase
          .from('community_posts')
          .select('id,text,image_url,author_id')
          .eq('id', postId)
          .maybeSingle();
        if (error) throw error;
        let profile: any = null;
        if (post?.author_id) {
          const result = await supabase
            .from('profiles')
            .select('username,display_name,avatar_url')
            .eq('id', post.author_id)
            .maybeSingle();
          if (result.error) throw result.error;
          profile = result.data;
        }
        if (live) setData(post ? {
          text: String(post.text || 'View this community post on FAPRESKI'),
          author: String(profile?.display_name || profile?.username || 'FAPRESKI member'),
          username: String(profile?.username || 'member'),
          avatar: profile?.avatar_url || null,
          postImage: post.image_url || null,
        } : null);
      } catch {
        if (live) setData(null);
      } finally {
        if (live) setLoading(false);
      }
    };
    void load();
    return () => { live = false; };
  }, [postId]);

  return (
    <a className="chat-post-link-preview" href={inAppPostUrl} aria-label="Open this post directly in FAPRESKI">
      {loading ? <span className="chat-post-link-loading">Loading FAPRESKI post…</span> : data ? <>
        <span className="chat-post-link-author">
          <span className="chat-post-link-avatar">{data.avatar ? <img src={data.avatar} alt="" /> : data.author.slice(0, 1).toUpperCase()}</span>
          <span className="chat-post-link-author-copy"><b>{data.author}</b><small>@{data.username} · FAPRESKI</small></span>
          <span className="chat-post-link-brand">F</span>
        </span>
        <span className="chat-post-link-text">{data.text}</span>
        {data.postImage && <img className="chat-post-link-image" src={data.postImage} alt="Shared post" />}
        <span className="chat-post-link-domain">FAPRESKI · Open post</span>
      </> : <span className="chat-post-link-fallback"><b>FAPRESKI post</b><small>Tap to open the shared post</small>{url}</span>}
    </a>
  );
}
