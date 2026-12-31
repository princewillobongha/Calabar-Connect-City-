import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, MessageCircle, Search, Share2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Member = { id:string; username?:string|null; display_name?:string|null; avatar_url?:string|null; is_verified?:boolean };
type Post = { id:string; text:string; author?:string; username?:string; avatar_url?:string|null; image_url?:string|null };

const displayName=(member:Member)=>member.display_name||member.username||'FAPRESKI member';
const initials=(member:Member)=>displayName(member).trim().slice(0,1).toUpperCase()||'F';
const PUBLIC_SHARE_ORIGIN='https://calabar-connect-city.vercel.app';
const postUrl=(id:string)=>PUBLIC_SHARE_ORIGIN+'/share/post/'+encodeURIComponent(id)+'?v=2';
const shuffleMembers=<T,>(items:T[]):T[]=>{const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;};

export default function PostShareSheet({post,userId,onClose,onNotice}:{post:Post;userId:string;onClose:()=>void;onNotice:(message:string)=>void}) {
  const [recent,setRecent]=useState<Member[]>([]);
  const [following,setFollowing]=useState<Member[]>([]);
  const [query,setQuery]=useState('');
  const [loading,setLoading]=useState(true);
  const [sending,setSending]=useState('');
  const [sent,setSent]=useState<string[]>([]);
  const searchRef=useRef<HTMLInputElement|null>(null);
  const url=useMemo(()=>postUrl(post.id),[post.id]);

  useEffect(()=>{const frame=window.requestAnimationFrame(()=>searchRef.current?.focus());return()=>window.cancelAnimationFrame(frame);},[]);

  useEffect(()=>{
    let live=true;
    const load=async()=>{
      setLoading(true);
      try{
        const [{data:rows,error:conversationError},{data:follows,error:followError}]=await Promise.all([
          supabase.from('conversations').select('id,user_a,user_b,created_at,status').or('user_a.eq.'+userId+',user_b.eq.'+userId).in('status',['accepted','pending']).order('created_at',{ascending:false}).limit(100),
          supabase.from('community_follows').select('followed_id').eq('follower_id',userId).limit(300)
        ]);
        if(conversationError)throw conversationError;
        if(followError)throw followError;
        const conversationIds=(rows||[]).map((row:any)=>row.id);
        let sentMessages:any[]=[];
        let states:any[]=[];
        if(conversationIds.length){
          const [messageResult,stateResult]=await Promise.all([
            supabase.from('messages').select('conversation_id,created_at').in('conversation_id',conversationIds).eq('sender_id',userId).order('created_at',{ascending:false}).limit(300),
            supabase.from('conversation_user_state').select('conversation_id,deleted_at').eq('user_id',userId).in('conversation_id',conversationIds)
          ]);
          if(messageResult.error)throw messageResult.error;
          if(stateResult.error)throw stateResult.error;
          sentMessages=messageResult.data||[];
          states=stateResult.data||[];
        }
        const hiddenIds=new Set((states||[]).filter((state:any)=>state.deleted_at).map((state:any)=>state.conversation_id));
        const latestSentAt=new Map<string,number>();
        for(const message of (sentMessages||[]) as any[])if(!hiddenIds.has(message.conversation_id)&&!latestSentAt.has(message.conversation_id))latestSentAt.set(message.conversation_id,Date.parse(message.created_at));
        const recentIds=[...(rows||[])].filter((row:any)=>latestSentAt.has(row.id)).sort((a:any,b:any)=>(latestSentAt.get(b.id)||0)-(latestSentAt.get(a.id)||0)).map((row:any)=>row.user_a===userId?row.user_b:row.user_a).filter((id:string)=>id&&id!==userId);
        const followingIds=[...new Set((follows||[]).map((row:any)=>row.followed_id).filter((id:string)=>id&&id!==userId))];
        const allIds=[...new Set([...recentIds,...followingIds])];
        if(!allIds.length){if(live){setRecent([]);setFollowing([]);}return;}
        const {data:profiles,error:profileError}=await supabase.from('profiles').select('id,username,display_name,avatar_url,is_verified').in('id',allIds);
        if(profileError)throw profileError;
        const map=new Map((profiles||[]).map((person:any)=>[person.id,person]));
        if(live){
          setRecent(shuffleMembers(recentIds.map(id=>map.get(id)).filter(Boolean) as Member[]));
          setFollowing(shuffleMembers(followingIds.map(id=>map.get(id)).filter(Boolean) as Member[]));
        }
      }catch(error:any){if(live)onNotice(error?.message||'Could not load your recent chats and followed members.');}
      finally{if(live)setLoading(false);}
    };
    void load();
    return()=>{live=false;};
  },[userId]);

  const filteredFollowing=useMemo(()=>{
    const term=query.trim().toLowerCase();
    return following.filter(person=>!term||(displayName(person)+' '+String(person.username||'')).toLowerCase().includes(term));
  },[following,query]);

  const sendTo=async(person:Member)=>{
    if(sending||sent.includes(person.id))return;
    setSending(person.id);
    try{
      const {data:conversationId,error:openError}=await supabase.rpc('open_or_restore_direct_conversation',{p_recipient_id:person.id});
      if(openError)throw openError;
      const {error:stateError}=await supabase.from('conversation_user_state').upsert({conversation_id:conversationId,user_id:userId,deleted_at:null},{onConflict:'conversation_id,user_id'});
      if(stateError)throw stateError;
      const message=url;
      const {error:messageError}=await supabase.from('messages').insert({conversation_id:conversationId,sender_id:userId,body:message});
      if(messageError)throw messageError;
      setSent(items=>[...items,person.id]);
      onNotice('Post shared with '+displayName(person)+'.');
    }catch(error:any){onNotice(error?.message||'Could not share this post in chat.');}
    finally{setSending('');}
  };

  const copyLink=async()=>{
    try{await navigator.clipboard.writeText(url);onNotice('FAPRESKI post link copied.');}
    catch{onNotice('Could not copy the link on this device.');}
  };
  const shareExternally=async()=>{
    try{
      // Share only the public production URL. Social apps fetch its Open Graph
      // metadata to build the rich card (author, username, avatar and post image).
      // Including the full post text in the native share payload can cause some
      // apps to treat it as a plain text message instead of previewing the URL.
      if(navigator.share)await navigator.share({url});
      else await copyLink();
    }catch(error:any){if(error?.name!=='AbortError')onNotice('Could not open the device share menu.');}
  };
  const personRow=(person:Member,kind:'recent'|'following')=><button type="button" className="fap-share-person" key={kind+'-'+person.id} onClick={()=>void sendTo(person)} disabled={!!sending||sent.includes(person.id)}>
    <span className="fap-share-avatar">{person.avatar_url?<img src={person.avatar_url} alt=""/>:initials(person)}</span>
    <span className="fap-share-person-copy"><b>{displayName(person)}</b><small>@{person.username||'member'}</small></span>
    <span className={'fap-share-send-state '+(sent.includes(person.id)?'sent':'')}>{sending===person.id?'Sending…':sent.includes(person.id)?<><Check size={17}/> Sent</>:<MessageCircle size={18}/>}</span>
  </button>;

  return <div className="fap-share-backdrop" role="presentation" onClick={onClose}>
    <section className="fap-share-sheet" role="dialog" aria-modal="true" aria-label="Share post" onClick={event=>event.stopPropagation()}>
      <div className="fap-share-grabber"/>
      <header className="fap-share-header"><button type="button" onClick={onClose} aria-label="Back"><ArrowLeft size={21}/></button><div><b>Share post</b><small>Send this post to someone on FAPRESKI</small></div></header>
      <label className="fap-share-search"><Search size={19}/><input ref={searchRef} value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search people you follow"/></label>
      <div className="fap-share-list">
        {loading?<div className="fap-share-empty">Loading your recent chats…</div>:<>
          {!query.trim()&&<><div className="fap-share-section-title">Recently messaged</div>{recent.length?recent.slice(0,12).map(person=>personRow(person,'recent')):<div className="fap-share-empty">Your recent FAPRESKI chats will appear here.</div>}</>}
          <div className="fap-share-section-title">{query.trim()?'Following · Search results':'People you follow'}</div>
          {filteredFollowing.length?filteredFollowing.slice(0,80).map(person=>personRow(person,'following')):<div className="fap-share-empty">{query.trim()?'No followed members match that search.':'You are not following anyone yet.'}</div>}
        </>}
      </div>
      <footer className="fap-share-footer"><button type="button" onClick={()=>void shareExternally()}><Share2 size={23}/><span>Share via…</span></button><button type="button" onClick={()=>void copyLink()}><Copy size={23}/><span>Copy link</span></button></footer>
    </section>
  </div>;
}
