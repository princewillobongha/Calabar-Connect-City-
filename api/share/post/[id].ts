declare const process: { env: Record<string, string | undefined> };

type Row = { id:string; text?:string|null; image_url?:string|null; author_id?:string|null };
const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]||char));

export default async function handler(req:any,res:any){
  const id=String(req.query?.id||'').trim();
  if(!id){res.status(400).send('Missing post id');return;}

  // Always emit one stable production origin. Preview/deployment hostnames can
  // otherwise leak into WhatsApp metadata and create multiple cached cards.
  const base='https://calabar-connect-city.vercel.app';
  const supabaseUrl=process.env.VITE_SUPABASE_URL||'https://moejannssmjupdvkcofw.supabase.co';
  const publishableKey=process.env.VITE_SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||'sb_publishable_60YiAMNciYl-5UjEj0YFA_LajRkki3';
  const headers={apikey:publishableKey,Accept:'application/json'};

  try{
    const postUrl=new URL(supabaseUrl+'/rest/v1/community_posts');
    postUrl.search=new URLSearchParams({id:'eq.'+id,select:'id,text,image_url,author_id',limit:'1'}).toString();
    const postResponse=await fetch(postUrl.toString(),{headers});
    if(!postResponse.ok) throw new Error('Post lookup failed ('+postResponse.status+').');
    const rows:Row[]=await postResponse.json();
    const post=rows?.[0];
    if(!post){res.status(404).send('This FAPRESKI post is unavailable.');return;}

    let profile:any=null;
    if(post.author_id){
      const profileUrl=new URL(supabaseUrl+'/rest/v1/profiles');
      profileUrl.search=new URLSearchParams({id:'eq.'+post.author_id,select:'display_name,username,avatar_url',limit:'1'}).toString();
      const profileResponse=await fetch(profileUrl.toString(),{headers});
      if(!profileResponse.ok) throw new Error('Author profile lookup failed ('+profileResponse.status+').');
      const profiles=await profileResponse.json();
      profile=profiles?.[0]||null;
    }

    const author=String(profile?.display_name||profile?.username||'FAPRESKI member');
    const username=profile?.username?'@'+profile.username:'';
    const postText=String(post.text||'See this community post on FAPRESKI').replace(/\\s+/g,' ').trim();
    const description=(username+' '+postText).trim().slice(0,260);
    const image=base+'/api/share/post-image/'+encodeURIComponent(id)+'?v=2';
    const title=(author+(username?' ('+username+')':'')+' on FAPRESKI').slice(0,180);
    const shareUrl=base+'/share/post/'+encodeURIComponent(id)+'?v=2';
    const target=base+'/?post='+encodeURIComponent(id);
    const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index,follow,max-image-preview:large"><title>'+escapeHtml(title)+'</title><meta name="description" content="'+escapeHtml(description)+'"><link rel="canonical" href="'+escapeHtml(shareUrl)+'"><meta property="og:type" content="article"><meta property="og:site_name" content="FAPRESKI"><meta property="og:locale" content="en_NG"><meta property="og:title" content="'+escapeHtml(title)+'"><meta property="og:description" content="'+escapeHtml(description)+'"><meta property="og:url" content="'+escapeHtml(shareUrl)+'"><meta property="og:image" content="'+escapeHtml(image)+'"><meta property="og:image:secure_url" content="'+escapeHtml(image)+'"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="'+escapeHtml(author+(username?' '+username:'')+' — FAPRESKI post image')+'"><meta property="article:author" content="'+escapeHtml(author)+'"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+escapeHtml(title)+'"><meta name="twitter:description" content="'+escapeHtml(description)+'"><meta name="twitter:image" content="'+escapeHtml(image)+'"><meta http-equiv="refresh" content="0;url='+escapeHtml(target)+'"></head><body><p>Opening this post on <a href="'+escapeHtml(target)+'">FAPRESKI</a>…</p><script>window.location.replace('+JSON.stringify(target)+')</script></body></html>';
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Cache-Control','public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.status(200).send(html);
  }catch(error:any){
    res.setHeader('Cache-Control','no-store');
    res.status(502).send('FAPRESKI could not prepare this post preview. '+String(error?.message||'Please try again.'));
  }
}
